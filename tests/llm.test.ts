import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  allowsKeylessConnection,
  appendApiPath,
  buildAnthropicRequest,
  buildGeminiRequest,
  buildOpenAIRequest,
  chatComplete,
  chatJson,
  classifyLLMError,
  clearStreamOptionsDenyCache,
  clearVisionDenyCache,
  detectPresetIdFromBaseUrl,
  detectProvider,
  extractJsonString,
  getEffectiveContextWindow,
  listModels,
  LLMError,
  maskSecret,
  prefersThinkingDisabledByHeuristic,
  PROVIDER_PRESETS,
  streamChat,
  testConnection,
  validateConnectionTestInput,
  type LLMStreamEvent,
  type LLMUsageReport,
} from '../src/index'

function makeSseResponse(chunks: string[], status = 200, headers?: Record<string, string>): Response {
  const encoder = new TextEncoder()
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk))
      }
      controller.close()
    },
  })
  return new Response(stream, {
    status,
    headers: { 'Content-Type': 'text/event-stream', ...headers },
  })
}

function makeJsonResponse(body: unknown, status = 200, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  })
}

beforeEach(() => {
  clearVisionDenyCache()
  clearStreamOptionsDenyCache()
})

describe('Provider 预设、路径拼接与安全鉴权', () => {
  it('appendApiPath 消除重复 /v1 与 /v1beta，同时保留智谱 /v4 与火山 /v3 路径', () => {
    expect(appendApiPath('https://api.openai.com/v1', 'chat/completions')).toBe('https://api.openai.com/v1/chat/completions')
    expect(appendApiPath('https://api.openai.com/v1/', 'v1/models')).toBe('https://api.openai.com/v1/models')
    expect(appendApiPath('https://api.anthropic.com', 'v1/messages')).toBe('https://api.anthropic.com/v1/messages')
    expect(appendApiPath('https://api.minimaxi.com/anthropic/v1', 'v1/messages')).toBe('https://api.minimaxi.com/anthropic/v1/messages')
    expect(appendApiPath('https://open.bigmodel.cn/api/paas/v4', 'v1/models')).toBe('https://open.bigmodel.cn/api/paas/v4/models')
    expect(appendApiPath('https://ark.cn-beijing.volces.com/api/v3', 'chat/completions')).toBe('https://ark.cn-beijing.volces.com/api/v3/chat/completions')
    expect(appendApiPath('https://generativelanguage.googleapis.com/v1beta', 'v1beta/models')).toBe('https://generativelanguage.googleapis.com/v1beta/models')
  })

  it('allowsKeylessConnection 仅放行严格回环 OpenAI 兼容端点，拒绝域名伪装与 userinfo', () => {
    expect(allowsKeylessConnection({ baseUrl: 'http://localhost:11434/v1' })).toBe(true)
    expect(allowsKeylessConnection({ baseUrl: 'http://127.0.0.1:1234/v1' })).toBe(true)
    expect(allowsKeylessConnection({ baseUrl: 'http://[::1]:11434/v1' })).toBe(true)
    expect(allowsKeylessConnection({ baseUrl: 'https://localhost.evil.com/v1' })).toBe(false)
    expect(allowsKeylessConnection({ baseUrl: 'http://user:pass@localhost:11434/v1' })).toBe(false)
    expect(allowsKeylessConnection({ baseUrl: 'http://192.168.1.5:11434/v1' })).toBe(false)
    expect(allowsKeylessConnection({ baseUrl: 'http://localhost:8080/anthropic/v1', provider: 'anthropic' })).toBe(false)
  })

  it('协议自动识别与预设反查正常', () => {
    expect(PROVIDER_PRESETS.length).toBeGreaterThanOrEqual(18)
    expect(detectProvider({ baseUrl: 'https://api.minimaxi.com/anthropic/v1' })).toBe('anthropic')
    expect(detectProvider({ baseUrl: 'https://generativelanguage.googleapis.com/v1beta' })).toBe('gemini')
    expect(detectProvider({ baseUrl: 'https://api.deepseek.com' })).toBe('openai')
    expect(detectPresetIdFromBaseUrl('https://api.deepseek.com/v1')).toBe('deepseek')
    expect(detectPresetIdFromBaseUrl('http://localhost:11434/v1')).toBe('ollama')
    expect(detectPresetIdFromBaseUrl('https://my-private-proxy.example/v1')).toBe('custom')
    expect(maskSecret('sk-1234567890abcd')).toBe('sk-1••••abcd')
  })

  it('Thinking 启发式与上下文窗口估算返回预期结果', () => {
    expect(prefersThinkingDisabledByHeuristic('https://api.deepseek.com', 'deepseek-chat')).toBe(true)
    expect(prefersThinkingDisabledByHeuristic('https://open.bigmodel.cn/api/paas/v4', 'glm-4')).toBe(true)
    expect(prefersThinkingDisabledByHeuristic('https://api.openai.com/v1', 'gpt-4o-mini')).toBe(false)
    expect(getEffectiveContextWindow('claude-sonnet-4')).toBe(192_000)
    expect(getEffectiveContextWindow('gemini-2.5-flash')).toBe(992_000)
    expect(getEffectiveContextWindow('unknown-model')).toBe(120_000)
    expect(getEffectiveContextWindow('custom', 64_000)).toBe(56_000)
  })
})

describe('三协议纯请求构造器', () => {
  it('Anthropic 构造 3 断点 Prompt Cache 并正确回传 Extended Thinking 与合并 tool_result', () => {
    const req = buildAnthropicRequest({
      config: { baseUrl: 'https://api.anthropic.com', apiKey: 'test-key', model: 'claude-sonnet-4' },
      enablePromptCache: true,
      tools: [{ name: 'search', description: '搜索', parameters: { type: 'object' } }],
      messages: [
        { role: 'system', content: '你是助手' },
        { role: 'user', content: '查天气' },
        {
          role: 'assistant',
          content: '我来查',
          thinkingBlocks: [{ type: 'thinking', thinking: '先调用搜索', signature: 'sig-1' }],
          toolCalls: [{ id: 'tc_1', name: 'search', arguments: '{"city":"上海"}' }],
        },
        { role: 'tool', toolCallId: 'tc_1', content: '晴 24℃' },
        { role: 'user', content: '谢谢' },
      ],
    })

    expect(req.url).toBe('https://api.anthropic.com/v1/messages')
    expect(req.headers['anthropic-beta']).toBe('prompt-caching-2024-07-31')
    expect(Array.isArray(req.body.system)).toBe(true)
    const tools = req.body.tools as Array<Record<string, unknown>>
    expect(tools[0].cache_control).toEqual({ type: 'ephemeral' })
    const msgs = req.body.messages as Array<{ role: string; content: unknown }>
    expect(msgs[1].role).toBe('assistant')
    expect((msgs[1].content as Array<Record<string, unknown>>)[0]).toEqual({
      type: 'thinking',
      thinking: '先调用搜索',
      signature: 'sig-1',
    })
    // tool_result 与紧随其后的 user 消息被安全合并进同一个 user 回合
    expect(msgs[2].role).toBe('user')
  })

  it('Gemini 构造 systemInstruction、inlineData、functionResponse 与 JSON responseMimeType', () => {
    const req = buildGeminiRequest({
      config: { baseUrl: 'https://generativelanguage.googleapis.com/v1beta', apiKey: 'g-key', model: 'gemini-2.5-flash' },
      responseFormat: { type: 'json_object' },
      messages: [
        { role: 'system', content: '返回 JSON' },
        {
          role: 'user',
          content: '看这张图',
          images: [{ dataUrl: 'data:image/png;base64,AAAA', fileName: 'demo.png' }],
        },
        { role: 'assistant', content: '', toolCalls: [{ id: 'call_1', name: 'lookup', arguments: '{"q":"a"}' }] },
        { role: 'tool', toolCallId: 'call_1', content: '{"ok":true}' },
      ],
    })

    expect(req.url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse')
    expect(req.headers['x-goog-api-key']).toBe('g-key')
    expect((req.body.generationConfig as Record<string, unknown>).responseMimeType).toBe('application/json')
    const contents = req.body.contents as Array<{ role: string; parts: Array<Record<string, unknown>> }>
    expect(contents[0].parts[1]).toEqual({ inlineData: { mimeType: 'image/png', data: 'AAAA' } })
    expect(contents[2].parts[0]).toEqual({
      functionResponse: { name: 'lookup', response: { result: '{"ok":true}' } },
    })
  })

  it('OpenAI 构造 thinking 与 response_format 且无 Key 本机不带 Authorization 头', () => {
    const req = buildOpenAIRequest({
      config: {
        baseUrl: 'http://127.0.0.1:11434/v1',
        apiKey: '',
        model: 'qwen2.5:7b',
        thinking: { type: 'disabled' },
      },
      responseFormat: { type: 'json_object' },
      messages: [{ role: 'user', content: 'hi' }],
    })
    expect(req.headers.Authorization).toBeUndefined()
    expect(req.body.thinking).toEqual({ type: 'disabled' })
    expect(req.body.response_format).toEqual({ type: 'json_object' })
  })
})

describe('三协议 SSE 流式引擎、重试、Failover 与 Vision 降级', () => {
  it('OpenAI 流式解析文本、thinking、分片 tool_calls 与 prompt cache usage', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
      makeSseResponse([
        'data: {"choices":[{"delta":{"reasoning_content":"先想一下"}}]}\n\n',
        'data: {"choices":[{"delta":{"content":"你好，"}}]}\n',
        'data: {"choices":[{"delta":{"content":"世界","tool_calls":[{"index":0,"id":"tc1","function":{"name":"read","arguments":"{\\"a\\":"}}]}}]}\n',
        'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"arguments":"1}"}}]},"finish_reason":"tool_calls"}]}\n',
        'data: {"usage":{"prompt_tokens":100,"completion_tokens":20,"prompt_tokens_details":{"cached_tokens":60}}}\n',
        'data: [DONE]\n',
      ]),
    )

    const reports: LLMUsageReport[] = []
    const events: LLMStreamEvent[] = []
    const gen = streamChat({
      config: { baseUrl: 'https://api.openai.com/v1', apiKey: 'test-key', model: 'gpt-4o-mini' },
      messages: [{ role: 'user', content: 'hi' }],
      fetchImpl,
      caller: 'unit-test',
      onUsage: (r) => reports.push(r),
    })

    let result
    while (true) {
      const next = await gen.next()
      if (next.done) {
        result = next.value
        break
      }
      events.push(next.value)
    }

    expect(result.content).toBe('你好，世界')
    expect(result.reasoning).toBe('先想一下')
    expect(result.toolCalls).toEqual([{ id: 'tc1', name: 'read', arguments: '{"a":1}' }])
    expect(result.usage).toEqual({ promptTokens: 100, completionTokens: 20, cacheReadTokens: 60 })
    expect(reports).toHaveLength(1)
    expect(reports[0].ok).toBe(true)
    expect(reports[0].caller).toBe('unit-test')
    expect(events.some((e) => e.type === 'thinking')).toBe(true)
  })

  it('Anthropic 流式解析 thinking+signature、tool_use 与跨事件合并 usage', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
      makeSseResponse([
        'data: {"type":"message_start","message":{"usage":{"input_tokens":50,"cache_read_input_tokens":150,"output_tokens":0}}}\n',
        'data: {"type":"content_block_start","index":0,"content_block":{"type":"thinking","thinking":""}}\n',
        'data: {"type":"content_block_delta","index":0,"delta":{"type":"thinking_delta","thinking":"思考中"}}\n',
        'data: {"type":"content_block_delta","index":0,"delta":{"type":"signature_delta","signature":"sig-abc"}}\n',
        'data: {"type":"content_block_delta","index":1,"delta":{"type":"text_delta","text":"结果"}}\n',
        'data: {"type":"content_block_start","index":2,"content_block":{"type":"tool_use","id":"tu_1","name":"calc","input":{}}}\n',
        'data: {"type":"content_block_delta","index":2,"delta":{"type":"input_json_delta","partial_json":"{\\"x\\":2}"}}\n',
        'data: {"type":"message_delta","delta":{"stop_reason":"tool_use"},"usage":{"output_tokens":33}}\n',
      ]),
    )

    const gen = streamChat({
      config: { baseUrl: 'https://api.anthropic.com', apiKey: 'test-key', model: 'claude-sonnet-4' },
      messages: [{ role: 'user', content: 'hi' }],
      fetchImpl,
    })

    let result
    while (true) {
      const next = await gen.next()
      if (next.done) {
        result = next.value
        break
      }
    }

    expect(result.content).toBe('结果')
    expect(result.reasoning).toBe('思考中')
    expect(result.thinkingBlocks).toEqual([{ type: 'thinking', thinking: '思考中', signature: 'sig-abc' }])
    expect(result.toolCalls).toEqual([{ id: 'tu_1', name: 'calc', arguments: '{"x":2}' }])
    expect(result.usage).toEqual({ promptTokens: 200, completionTokens: 33, cacheReadTokens: 150 })
  })

  it('Gemini 流式解析 thought、text、functionCall 与 usageMetadata', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
      makeSseResponse([
        'data: {"candidates":[{"content":{"parts":[{"text":"思路","thought":true},{"text":"完成"}]}}]}\n',
        'data: {"candidates":[{"content":{"parts":[{"functionCall":{"name":"ping","args":{"n":1}}}]},"finishReason":"STOP"}],"usageMetadata":{"promptTokenCount":80,"candidatesTokenCount":12,"thoughtsTokenCount":5,"toolUsePromptTokenCount":3}}\n',
      ]),
    )

    const gen = streamChat({
      config: { baseUrl: 'https://generativelanguage.googleapis.com/v1beta', apiKey: 'g-key', model: 'gemini-2.5-flash' },
      messages: [{ role: 'user', content: 'hi' }],
      fetchImpl,
    })

    let result
    while (true) {
      const next = await gen.next()
      if (next.done) {
        result = next.value
        break
      }
    }

    expect(result.content).toBe('完成')
    expect(result.reasoning).toBe('思路')
    expect(result.toolCalls).toEqual([{ id: 'gemini_call_0', name: 'ping', arguments: '{"n":1}' }])
    expect(result.usage).toEqual({ promptTokens: 83, completionTokens: 17 })
  })

  it('429 触发自动重试；主模型失败后顺序 Failover 且 413 阻止误降级', async () => {
    let calls = 0
    const retryFetch = vi.fn<typeof fetch>().mockImplementation(async () => {
      calls += 1
      if (calls === 1) return new Response('rate limited', { status: 429, headers: { 'retry-after': '0' } })
      return makeSseResponse(['data: {"choices":[{"delta":{"content":"恢复成功"}}]}\n', 'data: [DONE]\n'])
    })

    const text = await chatComplete({
      config: { baseUrl: 'https://api.openai.com/v1', apiKey: 'test-key', model: 'gpt-4o-mini' },
      messages: [{ role: 'user', content: 'hi' }],
      retry: { maxRetries: 1, baseDelayMs: 5 },
      fetchImpl: retryFetch,
    })
    expect(text).toBe('恢复成功')
    expect(calls).toBe(2)

    // 顺序 Failover
    const failoverEvents: LLMStreamEvent[] = []
    const usageReports: LLMUsageReport[] = []
    const failoverFetch = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('bad gateway', { status: 502 }))
      .mockResolvedValueOnce(makeSseResponse(['data: {"choices":[{"delta":{"content":"来自备用"}}]}\n', 'data: [DONE]\n']))

    const gen = streamChat({
      config: {
        baseUrl: 'https://api.openai.com/v1',
        apiKey: 'test-key',
        model: 'primary-model',
        fallbackModels: [{ model: 'backup-model', baseUrl: 'https://api.deepseek.com/v1' }],
      },
      messages: [{ role: 'user', content: 'hi' }],
      retry: false,
      fetchImpl: failoverFetch,
      onUsage: (r) => usageReports.push(r),
    })

    let fbResult
    while (true) {
      const next = await gen.next()
      if (next.done) {
        fbResult = next.value
        break
      }
      failoverEvents.push(next.value)
    }
    expect(fbResult.content).toBe('来自备用')
    expect(fbResult.model).toBe('backup-model')
    expect(failoverEvents.some((e) => e.type === 'failover' && e.toModel === 'backup-model')).toBe(true)
    expect(usageReports[0].failoverUsed).toBe(true)
    expect(usageReports[0].vendor).toBe('DeepSeek')

    // 413 上下文超限必须直接抛出，禁止静默切备用模型
    const ptlFetch = vi.fn<typeof fetch>().mockResolvedValue(new Response('context_length_exceeded', { status: 413 }))
    await expect(
      chatComplete({
        config: {
          baseUrl: 'https://api.openai.com/v1',
          apiKey: 'test-key',
          model: 'primary-model',
          fallbackModels: [{ model: 'backup-model' }],
        },
        messages: [{ role: 'user', content: 'too long' }],
        retry: false,
        fetchImpl: ptlFetch,
      }),
    ).rejects.toMatchObject({ code: 'context_length' })
    expect(ptlFetch).toHaveBeenCalledTimes(1)
  })

  it('Vision 首次带图报视觉错误时自动去图重试一次并记住拒绝缓存', async () => {
    const fetchImpl = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('model does not support image_url', { status: 400 }))
      .mockResolvedValueOnce(makeSseResponse(['data: {"choices":[{"delta":{"content":"去图后成功"}}]}\n', 'data: [DONE]\n']))

    const reply = await chatComplete({
      config: { baseUrl: 'https://api.deepseek.com', apiKey: 'test-key', model: 'deepseek-chat' },
      messages: [{ role: 'user', content: '描述图片', images: [{ dataUrl: 'data:image/png;base64,AAA', fileName: 'pic.png' }] }],
      retry: false,
      fetchImpl,
    })

    expect(reply).toBe('去图后成功')
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    const secondBody = JSON.parse(String(fetchImpl.mock.calls[1][1]?.body))
    expect(secondBody.messages[0].content).toContain('pic.png')
  })
})

describe('chatJson 结构化输出与自动纠错', () => {
  it('带前言和注释的对象一次解析成功', async () => {
    const content = '结果 [注]：[1] {"score":95}'
    const event = JSON.stringify({ choices: [{ delta: { content } }] })
    const fetchImpl = vi.fn(async () => makeSseResponse(['data: ' + event + '\n', 'data: [DONE]\n']))
    const data = await chatJson({
      config: { baseUrl: 'https://example.org/v1', apiKey: 'test-key', model: 'demo' },
      messages: [{ role: 'user', content: '打分' }],
      fetchImpl,
    })
    expect(data).toEqual({ score: 95 })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('extractJsonString 兼容代码块与前后解释文本', () => {
    expect(extractJsonString('好的，结果如下：\n```json\n{"a":1}\n```\n完成')).toBe('{"a":1}')
    expect(extractJsonString('前文 [{"id":1}] 后文')).toBe('[{"id":1}]')
  })

  it('chatJson 支持 safeParse Schema，且开启 repairAttempts 时自动纠错成功', async () => {
    const fetchImpl = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(makeSseResponse(['data: {"choices":[{"delta":{"content":"{\\"score\\": \\"bad\\"}"}}]}\n', 'data: [DONE]\n']))
      .mockResolvedValueOnce(makeSseResponse(['data: {"choices":[{"delta":{"content":"```json\\n{\\"score\\": 95}\\n```"}}]}\n', 'data: [DONE]\n']))

    const schema = {
      safeParse(input: unknown) {
        if (input && typeof input === 'object' && typeof (input as { score?: unknown }).score === 'number') {
          return { success: true as const, data: input as { score: number } }
        }
        return { success: false as const, error: new Error('score must be a number') }
      },
    }

    const data = await chatJson({
      config: { baseUrl: 'https://api.openai.com/v1', apiKey: 'test-key', model: 'gpt-4o-mini' },
      messages: [{ role: 'user', content: '打分' }],
      schema,
      repairAttempts: 1,
      fetchImpl,
    })

    expect(data).toEqual({ score: 95 })
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })
})

describe('连接测试与三协议模型列表发现', () => {
  it('validateConnectionTestInput 拦截非法协议并放行本机免密', () => {
    expect(validateConnectionTestInput({ baseUrl: 'ftp://example.com', model: 'm', apiKey: 'k' }).ok).toBe(false)
    expect(validateConnectionTestInput({ baseUrl: 'http://127.0.0.1:11434/v1', model: 'qwen2.5:7b' }).ok).toBe(true)
  })

  it('listModels 三协议（OpenAI / Anthropic / Gemini）全通并解析能力提示', async () => {
    const openaiFetch = vi.fn<typeof fetch>().mockResolvedValue(
      makeJsonResponse({ data: [{ id: 'gpt-4o-mini', context_length: 128000, max_output_tokens: 16384 }] }),
    )
    const openaiRes = await listModels(
      { baseUrl: 'https://api.openai.com/v1', apiKey: 'test-key' },
      { fetchImpl: openaiFetch },
    )
    expect(openaiRes.ok).toBe(true)
    if (openaiRes.ok) {
      expect(openaiRes.models).toEqual(['gpt-4o-mini'])
      expect(openaiRes.capabilities['gpt-4o-mini']).toEqual({ contextWindow: 128000, maxOutputTokens: 16384 })
    }

    const geminiFetch = vi.fn<typeof fetch>().mockResolvedValue(
      makeJsonResponse({ models: [{ name: 'models/gemini-2.5-flash', inputTokenLimit: 1048576, outputTokenLimit: 65536 }] }),
    )
    const geminiRes = await listModels(
      { baseUrl: 'https://generativelanguage.googleapis.com/v1beta', apiKey: 'g-key' },
      { fetchImpl: geminiFetch },
    )
    expect(geminiRes.ok).toBe(true)
    if (geminiRes.ok) {
      expect(geminiRes.models).toEqual(['gemini-2.5-flash'])
      expect(geminiRes.capabilities['gemini-2.5-flash']).toEqual({ contextWindow: 1048576, maxOutputTokens: 65536 })
    }
    expect(geminiFetch.mock.calls[0][0]).toBe('https://generativelanguage.googleapis.com/v1beta/models')

    const anthFetch = vi.fn<typeof fetch>().mockResolvedValue(
      makeJsonResponse({ data: [{ id: 'claude-sonnet-4' }] }),
    )
    const anthRes = await listModels(
      { baseUrl: 'https://api.anthropic.com', apiKey: 'a-key' },
      { fetchImpl: anthFetch },
    )
    expect(anthRes.ok).toBe(true)
    if (anthRes.ok) expect(anthRes.models).toEqual(['claude-sonnet-4'])
  })

  it('testConnection 成功与认证失败均返回脱敏结构化结果', async () => {
    const okFetch = vi.fn<typeof fetch>().mockResolvedValue(
      makeSseResponse(['data: {"choices":[{"delta":{"content":"连接成功"}}]}\n', 'data: [DONE]\n']),
    )
    const ok = await testConnection(
      { baseUrl: 'https://api.openai.com/v1', apiKey: 'test-key', model: 'gpt-4o-mini' },
      { fetchImpl: okFetch },
    )
    expect(ok.ok).toBe(true)
    if (ok.ok) expect(ok.reply).toBe('连接成功')

    const authFetch = vi.fn<typeof fetch>().mockResolvedValue(new Response('invalid_api_key', { status: 401 }))
    const fail = await testConnection(
      { baseUrl: 'https://api.openai.com/v1', apiKey: 'bad-key', model: 'gpt-4o-mini' },
      { fetchImpl: authFetch },
    )
    expect(fail.ok).toBe(false)
    if (!fail.ok) {
      expect(fail.code).toBe('auth')
      expect(fail.error).not.toContain('bad-key')
    }
    expect(classifyLLMError(new LLMError({ message: 'x', status: 429 })).code).toBe('rate_limit')
  })
})

describe('响应完整性与上报隔离', () => {
  const base = {
    config: { baseUrl: 'https://api.openai.com/v1', apiKey: 'test', model: 'gpt-4o-mini' },
    messages: [{ role: 'user' as const, content: 'hi' }],
  }
  const partial = 'data: {"choices":[{"delta":{"content":"hi"}}]}\n'

  it('收到 DONE 立即取消长连接，观察者异常不改变结果', async () => {
    const cancel = vi.fn()
    const onUsage = vi.fn(() => { throw new Error('observer') })
    const fetchImpl = async () => new Response(new ReadableStream({
      start(c) { c.enqueue(new TextEncoder().encode(partial + 'data: [DONE]\n\n')) },
      cancel,
    }))
    await expect(chatComplete({ ...base, fetchImpl, onUsage, timeoutMs: 1000 })).resolves.toBe('hi')
    expect(cancel).toHaveBeenCalledOnce()
    expect(onUsage).toHaveBeenCalledOnce()
  })

  it.each([['', 'network'], ['data: {"error":{}}\n', 'server'], ['data: {bad}\n', 'invalid_json']])(
    '已有部分输出后拒绝异常帧 %s 且不重放', async (tail, code) => {
      const fetchImpl = vi.fn(async () => makeSseResponse([partial, tail]))
      await expect(chatComplete({ ...base, fetchImpl })).rejects.toMatchObject({ code })
      expect(fetchImpl).toHaveBeenCalledOnce()
    },
  )

  it('空内容只上报一次失败', async () => {
    const onUsage = vi.fn(async () => { throw new Error('observer') })
    const fetchImpl = async () => makeSseResponse(['data: [DONE]\n'])
    await expect(chatComplete({ ...base, fetchImpl, onUsage })).rejects.toMatchObject({ code: 'empty_response' })
    expect(onUsage).toHaveBeenCalledOnce()
    expect(onUsage).toHaveBeenCalledWith(expect.objectContaining({ ok: false }))
  })

  it('截取嵌套首项并忽略字符串中的结束符', () => {
    const first = JSON.stringify([{ text: '"}]' }])
    expect(extractJsonString('结果 ' + first + ' []')).toBe(first)
  })
})


describe('协议兼容与流结束提前释放', () => {
  it('兼容端拒绝 stream_options 时自动降级去参数并记住缓存', async () => {
    const fetchImpl = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('Unrecognized request argument supplied: stream_options', { status: 400 }))
      .mockResolvedValueOnce(makeSseResponse(['data: {"choices":[{"delta":{"content":"降级成功"}}]}\n', 'data: [DONE]\n']))
      .mockResolvedValueOnce(makeSseResponse(['data: {"choices":[{"delta":{"content":"二次直连"}}]}\n', 'data: [DONE]\n']))

    const cfg = { baseUrl: 'https://legacy-proxy.example/v1', apiKey: 'test', model: 'legacy-model' }
    await expect(chatComplete({ config: cfg, messages: [{ role: 'user', content: '1' }], retry: false, fetchImpl })).resolves.toBe('降级成功')
    await expect(chatComplete({ config: cfg, messages: [{ role: 'user', content: '2' }], retry: false, fetchImpl })).resolves.toBe('二次直连')

    expect(fetchImpl).toHaveBeenCalledTimes(3)
    expect(JSON.parse(String(fetchImpl.mock.calls[0][1]?.body)).stream_options).toEqual({ include_usage: true })
    expect(JSON.parse(String(fetchImpl.mock.calls[1][1]?.body)).stream_options).toBeUndefined()
    expect(JSON.parse(String(fetchImpl.mock.calls[2][1]?.body)).stream_options).toBeUndefined()
  })

  it('Anthropic 收到 message_stop 后立即结束并释放长连接', async () => {
    const cancel = vi.fn()
    const fetchImpl = async () => new Response(new ReadableStream({
      start(c) {
        c.enqueue(new TextEncoder().encode(
          'data: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"完成"}}\n'
          + 'data: {"type":"message_delta","delta":{"stop_reason":"end_turn"},"usage":{"output_tokens":5}}\n'
          + 'data: {"type":"message_stop"}\n',
        ))
      },
      cancel,
    }))
    await expect(chatComplete({
      config: { baseUrl: 'https://api.anthropic.com', apiKey: 'test', model: 'claude-sonnet-4' },
      messages: [{ role: 'user', content: 'hi' }],
      fetchImpl,
      timeoutMs: 1000,
    })).resolves.toBe('完成')
    expect(cancel).toHaveBeenCalledOnce()
  })
})

it('reports early stream return once and never echoes upstream bodies', async () => {
  const reports: LLMUsageReport[] = []
  const gen = streamChat({
    config: { baseUrl: 'https://example.invalid/v1', model: 'gpt-4o-mini', apiKey: 'fixture' },
    messages: [{ role: 'user', content: 'hi' }],
    fetchImpl: async () => new Response('data: {"choices":[{"delta":{"content":"ok"}}]}\n\n'),
    onUsage: r => reports.push(r),
  })
  expect((await gen.next()).done).toBe(false)
  await gen.return(undefined as never)
  expect(reports).toMatchObject([{ errorCode: 'aborted', ok: false, usage: null }])
  const { createHttpLLMError } = await import('../src/errors')
  expect(createHttpLLMError('test', 401, 'private fixture').message).not.toContain('private fixture')
})
