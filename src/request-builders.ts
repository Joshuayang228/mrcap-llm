import { appendApiPath } from './detection'
import type {
  ChatMessage,
  LLMConfig,
  ResponseFormat,
  ToolDefinition,
  ToolResult,
} from './types'

/**
 * 三协议纯请求构造器（OpenAI Compatible / Anthropic Messages / Google Gemini）。
 *
 * 背景：请求体组装若埋在网络闭包中，既难以单元测试也容易在 Vision 降级时出现参数漂移。
 * 设计意图：全部收口为可独立单测的纯函数，一次请求与去图降级只切换 `stripImages`。
 * 关键约束：返回的 `headers` 含传入凭据，只允许直接交给 `fetch`，禁止原样写入日志。
 */

function safeParseToolArgs(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>
      }
    } catch {
      return {}
    }
  }
  return {}
}

function parseDataUrl(url: string): { mimeType: string; data: string } | null {
  const match = /^data:([^;]+);base64,(.+)$/.exec(url)
  if (!match) return null
  return { mimeType: match[1], data: match[2] }
}

/** 将 ChatMessage[] 转为 OpenAI 兼容消息数组，作为三协议共享中间表示。 */
export function buildOpenAICompatibleMessages(
  messages: readonly ChatMessage[],
  opts?: { stripImages?: boolean; includeAnthropicThinking?: boolean },
): Record<string, unknown>[] {
  const result: Record<string, unknown>[] = []
  const stripImages = opts?.stripImages ?? false
  const includeAnthropicThinking = opts?.includeAnthropicThinking ?? false

  const pendingToolPreviewImages: Array<{ dataUrl: string; fileName?: string }> = []
  const flushToolPreviewImages = (): void => {
    if (pendingToolPreviewImages.length === 0) return
    const batch = pendingToolPreviewImages.splice(0, pendingToolPreviewImages.length)
    if (stripImages) return
    // 在连续 role=tool 批次结束后统一追加紧凑视觉消息，既兼容 OpenAI 要求又不破坏 assistant→tool 邻接协议。
    const labels = batch.map((img) => img.fileName || 'generated.png').join('、')
    const contentParts: Record<string, unknown>[] = [
      { type: 'text', text: `[工具生成图片预览: ${labels}]` },
    ]
    for (const img of batch) {
      contentParts.push({
        type: 'image_url',
        image_url: { url: img.dataUrl, detail: 'auto' },
      })
    }
    result.push({ role: 'user', content: contentParts })
  }

  for (const msg of messages) {
    if (msg.role !== 'tool') {
      flushToolPreviewImages()
    }
    if (msg.role === 'user' || msg.role === 'system') {
      if (msg.images && msg.images.length > 0) {
        if (stripImages) {
          const placeholders = msg.images
            .map((img) => `[图片: ${img.fileName || '附件'}（当前模型不支持视觉识别，无法直接查看图片内容）]`)
            .join(' ')
          const text = [msg.content, placeholders].filter(Boolean).join('\n')
          result.push({ role: msg.role, content: text })
        } else {
          const contentParts: Record<string, unknown>[] = []
          if (msg.content) contentParts.push({ type: 'text', text: msg.content })
          for (const img of msg.images) {
            contentParts.push({
              type: 'image_url',
              image_url: { url: img.dataUrl, detail: 'auto' },
            })
          }
          result.push({ role: msg.role, content: contentParts })
        }
      } else {
        result.push({ role: msg.role, content: msg.content })
      }
    } else if (msg.role === 'assistant') {
      if (!msg.content && (!msg.toolCalls || msg.toolCalls.length === 0)) continue
      const apiMsg: Record<string, unknown> = { role: 'assistant' }
      if (msg.content) apiMsg.content = msg.content
      if (msg.toolCalls && msg.toolCalls.length > 0) {
        if (msg.reasoning) apiMsg.reasoning_content = msg.reasoning
        if (includeAnthropicThinking && msg.thinkingBlocks && msg.thinkingBlocks.length > 0) {
          apiMsg._thinkingBlocks = msg.thinkingBlocks
        }
        apiMsg.tool_calls = msg.toolCalls.map((tc) => ({
          id: tc.id,
          type: 'function',
          function: { name: tc.name, arguments: tc.arguments || '{}' },
        }))
      }
      result.push(apiMsg)
    } else if (msg.role === 'tool') {
      result.push({
        role: 'tool',
        tool_call_id: msg.toolCallId,
        ...(msg.name ? { name: msg.name } : {}),
        content: msg.content,
      })
      if (msg.images && msg.images.length > 0) {
        for (const img of msg.images) {
          pendingToolPreviewImages.push({ dataUrl: img.dataUrl, fileName: img.fileName })
        }
      }
    }
  }
  flushToolPreviewImages()
  return result
}

export function appendExamplesToDescription(tool: ToolDefinition): string {
  if (!tool.inputExamples || tool.inputExamples.length === 0) return tool.description
  const examples = tool.inputExamples
    .map((example, index) => `示例 ${index + 1}：${JSON.stringify(example)}`)
    .join('\n')
  return `${tool.description}\n\n输入示例：\n${examples}`
}

export function toOpenAITool(tool: ToolDefinition): Record<string, unknown> {
  return {
    type: 'function',
    function: {
      name: tool.name,
      description: appendExamplesToDescription(tool),
      parameters: tool.parameters,
    },
  }
}

export function buildToolResultMessages(results: readonly ToolResult[]): ChatMessage[] {
  return results.map((r) => ({
    role: 'tool',
    toolCallId: r.callId,
    content: r.content,
  }))
}

export interface BuiltProviderRequest {
  url: string
  headers: Record<string, string>
  body: Record<string, unknown>
}

export function buildOpenAIRequest(input: {
  config: LLMConfig
  messages: readonly ChatMessage[]
  tools?: readonly ToolDefinition[]
  responseFormat?: ResponseFormat
  stripImages?: boolean
  stream?: boolean
  /** 默认 true；遇到不兼容 stream_options 的中转站时降级为 false */
  includeStreamOptions?: boolean
}): BuiltProviderRequest {
  const { config, messages, tools, responseFormat, stream = true, includeStreamOptions = true } = input
  const body: Record<string, unknown> = {
    model: config.model,
    messages: buildOpenAICompatibleMessages(messages, { stripImages: input.stripImages }),
    stream,
    ...(stream && includeStreamOptions ? { stream_options: { include_usage: true } } : {}),
  }
  if (config.temperature !== undefined) body.temperature = config.temperature
  if (config.topP !== undefined) body.top_p = config.topP
  if (config.maxTokens !== undefined) body.max_tokens = config.maxTokens
  if (config.thinking) body.thinking = config.thinking
  if (responseFormat && responseFormat.type !== 'text') body.response_format = responseFormat
  if (tools && tools.length > 0) body.tools = tools.map(toOpenAITool)

  return {
    url: appendApiPath(config.baseUrl, 'chat/completions'),
    headers: {
      'Content-Type': 'application/json',
      ...(config.apiKey.trim() ? { Authorization: `Bearer ${config.apiKey}` } : {}),
    },
    body,
  }
}

function convertContentForAnthropic(content: unknown): unknown {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return content ?? ''
  return content.map((part) => {
    if (!part || typeof part !== 'object') return part
    const p = part as Record<string, unknown>
    if (p.type === 'text') {
      return { type: 'text', text: String(p.text ?? '') }
    }
    if (p.type === 'image_url') {
      const imgUrl = (p.image_url as Record<string, unknown> | undefined)?.url
      if (typeof imgUrl === 'string') {
        const parsed = parseDataUrl(imgUrl)
        if (parsed) {
          return {
            type: 'image',
            source: { type: 'base64', media_type: parsed.mimeType, data: parsed.data },
          }
        }
        return {
          type: 'image',
          source: { type: 'url', url: imgUrl },
        }
      }
    }
    return p
  })
}

function toAnthropicBlocks(content: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(content)) return content as Array<Record<string, unknown>>
  if (typeof content === 'string' && content) return [{ type: 'text', text: content }]
  return []
}

function pushAnthropicMessage(
  apiMessages: Array<Record<string, unknown>>,
  role: 'user' | 'assistant',
  content: unknown,
): void {
  const last = apiMessages[apiMessages.length - 1]
  if (last && last.role === role) {
    last.content = [...toAnthropicBlocks(last.content), ...toAnthropicBlocks(content)]
    return
  }
  apiMessages.push({ role, content })
}

export function buildAnthropicRequest(input: {
  config: LLMConfig
  messages: readonly ChatMessage[]
  tools?: readonly ToolDefinition[]
  enablePromptCache?: boolean
  stripImages?: boolean
  stream?: boolean
}): BuiltProviderRequest {
  const { config, tools, enablePromptCache = false, stripImages = false, stream = true } = input
  const intermediate = buildOpenAICompatibleMessages(input.messages, {
    stripImages,
    includeAnthropicThinking: true,
  })
  const openaiTools = tools ? tools.map(toOpenAITool) : undefined

  const systemMessages = intermediate.filter((m) => m.role === 'system')
  const nonSystemMessages = intermediate.filter((m) => m.role !== 'system')
  const apiMessages: Array<Record<string, unknown>> = []

  for (const m of nonSystemMessages) {
    if (m.role === 'assistant' && m.tool_calls) {
      const toolUse = (m.tool_calls as Array<Record<string, unknown>>).map((tc) => {
        const fn = tc.function as Record<string, string> | undefined
        return {
          type: 'tool_use',
          id: tc.id,
          name: fn?.name,
          input: safeParseToolArgs(fn?.arguments),
        }
      })
      const content: unknown[] = []
      if (Array.isArray(m._thinkingBlocks)) {
        for (const tb of m._thinkingBlocks as Array<Record<string, unknown>>) {
          if (tb?.type === 'thinking' && typeof tb.thinking === 'string' && typeof tb.signature === 'string' && tb.signature) {
            content.push({ type: 'thinking', thinking: tb.thinking, signature: tb.signature })
          } else if (tb?.type === 'redacted_thinking' && typeof tb.data === 'string' && tb.data) {
            content.push({ type: 'redacted_thinking', data: tb.data })
          }
        }
      }
      if (typeof m.content === 'string' && m.content) {
        content.push({ type: 'text', text: m.content })
      } else if (Array.isArray(m.content)) {
        const converted = convertContentForAnthropic(m.content)
        if (Array.isArray(converted)) content.push(...converted)
      }
      content.push(...toolUse)
      pushAnthropicMessage(apiMessages, 'assistant', content)
      continue
    }

    if (m.role === 'tool') {
      const toolResultBlock = {
        type: 'tool_result',
        tool_use_id: m.tool_call_id,
        content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content ?? ''),
      }
      pushAnthropicMessage(apiMessages, 'user', [toolResultBlock])
      continue
    }

    const role = m.role === 'assistant' ? 'assistant' : 'user'
    const converted = convertContentForAnthropic(m.content)
    if (role === 'assistant' && (converted === '' || (Array.isArray(converted) && converted.length === 0))) {
      continue
    }
    pushAnthropicMessage(apiMessages, role, converted)
  }

  if (apiMessages.length > 0 && apiMessages[0].role === 'assistant') {
    apiMessages.unshift({ role: 'user', content: '.' })
  }

  // Anthropic 经典 3 断点缓存：tools 末尾 + system 末尾 + 倒数第 2 条历史消息末尾
  if (enablePromptCache && apiMessages.length >= 2) {
    const targetMsg = apiMessages[apiMessages.length - 2]
    if (typeof targetMsg.content === 'string') {
      targetMsg.content = [{ type: 'text', text: targetMsg.content, cache_control: { type: 'ephemeral' } }]
    } else if (Array.isArray(targetMsg.content) && targetMsg.content.length > 0) {
      const blocks = targetMsg.content.map((block) =>
        block && typeof block === 'object' ? { ...(block as Record<string, unknown>) } : block,
      )
      const lastBlock = blocks[blocks.length - 1]
      if (lastBlock && typeof lastBlock === 'object') {
        (lastBlock as Record<string, unknown>).cache_control = { type: 'ephemeral' }
      }
      targetMsg.content = blocks
    }
  }

  const body: Record<string, unknown> = {
    model: config.model,
    messages: apiMessages,
    max_tokens: config.maxTokens || 4096,
    stream,
  }

  if (systemMessages.length > 0) {
    const systemText = systemMessages.map((m) => m.content).join('\n\n')
    body.system = enablePromptCache
      ? [{ type: 'text', text: systemText, cache_control: { type: 'ephemeral' } }]
      : systemText
  }
  if (config.temperature !== undefined) body.temperature = config.temperature
  if (config.topP !== undefined) body.top_p = config.topP
  if (config.thinking?.type === 'enabled') {
    body.thinking = {
      type: 'enabled',
      ...(config.thinking.budget_tokens ? { budget_tokens: config.thinking.budget_tokens } : {}),
    }
  }

  if (openaiTools && openaiTools.length > 0) {
    const mapped = openaiTools.map((t) => {
      const fn = t.function as Record<string, unknown>
      return {
        name: fn.name,
        description: fn.description,
        input_schema: fn.parameters,
      }
    })
    if (enablePromptCache && mapped.length > 0) {
      (mapped[mapped.length - 1] as Record<string, unknown>).cache_control = { type: 'ephemeral' }
    }
    body.tools = mapped
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-api-key': config.apiKey,
    'anthropic-version': '2023-06-01',
  }
  if (enablePromptCache) {
    headers['anthropic-beta'] = 'prompt-caching-2024-07-31'
  }

  return {
    url: appendApiPath(config.baseUrl, 'v1/messages', config.exactBaseUrl),
    headers,
    body,
  }
}

function convertContentToGeminiParts(content: unknown): Array<Record<string, unknown>> {
  if (typeof content === 'string') {
    return content ? [{ text: content }] : []
  }
  if (!Array.isArray(content)) return []
  const parts: Array<Record<string, unknown>> = []
  for (const part of content) {
    if (!part || typeof part !== 'object') continue
    const p = part as Record<string, unknown>
    if (p.type === 'text' && typeof p.text === 'string') {
      parts.push({ text: p.text })
    } else if (p.type === 'image_url') {
      const imgUrl = (p.image_url as Record<string, unknown> | undefined)?.url
      if (typeof imgUrl === 'string') {
        const parsed = parseDataUrl(imgUrl)
        if (parsed) {
          parts.push({ inlineData: { mimeType: parsed.mimeType, data: parsed.data } })
        }
      }
    }
  }
  return parts
}

export function buildGeminiRequest(input: {
  config: LLMConfig
  messages: readonly ChatMessage[]
  tools?: readonly ToolDefinition[]
  responseFormat?: ResponseFormat
  stripImages?: boolean
  stream?: boolean
}): BuiltProviderRequest {
  const { config, tools, responseFormat, stripImages = false, stream = true } = input
  const intermediate = buildOpenAICompatibleMessages(input.messages, { stripImages })
  const openaiTools = tools ? tools.map(toOpenAITool) : undefined

  const systemInstruction = intermediate
    .filter((m) => m.role === 'system')
    .map((m) => String(m.content ?? ''))
    .filter(Boolean)
    .join('\n\n')

  const toolCallNameById = new Map<string, string>()
  const contents: Array<{ role: string; parts: Array<Record<string, unknown>> }> = []
  const pushGeminiContent = (role: 'user' | 'model', parts: Array<Record<string, unknown>>) => {
    const safeParts = parts.length > 0 ? parts : [{ text: '' }]
    const last = contents[contents.length - 1]
    if (last && last.role === role) {
      last.parts.push(...safeParts)
    } else {
      contents.push({ role, parts: safeParts })
    }
  }

  for (const m of intermediate) {
    if (m.role === 'system') continue

    if (m.role === 'assistant') {
      const parts = convertContentToGeminiParts(m.content)
      if (Array.isArray(m.tool_calls)) {
        for (const tc of m.tool_calls as Array<Record<string, unknown>>) {
          const fn = tc.function as Record<string, unknown> | undefined
          const name = typeof fn?.name === 'string' ? fn.name : ''
          if (tc.id && name) toolCallNameById.set(String(tc.id), name)
          parts.push({
            functionCall: {
              name,
              args: safeParseToolArgs(fn?.arguments),
            },
          })
        }
      }
      pushGeminiContent('model', parts)
      continue
    }

    if (m.role === 'tool') {
      const toolName =
        (m.tool_call_id ? toolCallNameById.get(String(m.tool_call_id)) : undefined)
        || (typeof m.name === 'string' && m.name ? m.name : 'tool')
      pushGeminiContent('user', [{
        functionResponse: {
          name: toolName,
          response: {
            result: typeof m.content === 'string' ? m.content : JSON.stringify(m.content ?? ''),
          },
        },
      }])
      continue
    }

    pushGeminiContent('user', convertContentToGeminiParts(m.content))
  }

  const generationConfig: Record<string, unknown> = {
    ...(config.temperature !== undefined ? { temperature: config.temperature } : {}),
    ...(config.topP !== undefined ? { topP: config.topP } : {}),
    ...(config.maxTokens !== undefined ? { maxOutputTokens: config.maxTokens } : {}),
    ...(responseFormat && responseFormat.type !== 'text' ? { responseMimeType: 'application/json' } : {}),
  }

  const body: Record<string, unknown> = {
    contents,
    ...(Object.keys(generationConfig).length ? { generationConfig } : {}),
  }

  if (systemInstruction) {
    body.systemInstruction = { parts: [{ text: systemInstruction }] }
  }

  if (openaiTools && openaiTools.length > 0) {
    body.tools = [{
      functionDeclarations: openaiTools.map((t) => {
        const fn = t.function as Record<string, unknown>
        return {
          name: fn.name,
          description: fn.description,
          parameters: fn.parameters,
        }
      }),
    }]
  }

  const model = encodeURIComponent(config.model || 'gemini-2.5-flash')
  const action = stream ? 'streamGenerateContent' : 'generateContent'
  const suffix = stream ? '?alt=sse' : ''
  return {
    url: `${appendApiPath(config.baseUrl, `v1beta/models/${model}:${action}`, config.exactBaseUrl)}${suffix}`,
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': config.apiKey,
    },
    body,
  }
}
