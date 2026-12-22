import { detectProvider, detectServiceVendor, hasLLMAuthentication } from './detection'
import {
  classifyLLMError,
  createHttpLLMError,
  isAbortError,
  isContextLengthError,
  isRetryableLLMError,
  LLMError,
  parseRetryAfterMs,
  STREAM_CONNECT_TIMEOUT_MS,
  STREAM_IDLE_TIMEOUT_MS,
} from './errors'
import { buildFallbackConfig } from './failover'
import {
  buildAnthropicRequest,
  buildGeminiRequest,
  buildOpenAIRequest,
} from './request-builders'
import type {
  ChatCompleteOptions,
  LLMConfig,
  LLMRetryPolicy,
  LLMStreamEvent,
  LLMUsage,
  StreamChatOptions,
  StreamChatResult,
  ThinkingBlock,
  ToolCall,
} from './types'
import {
  hasImages,
  isVisionDenied,
  isVisionRelatedError,
  markVisionDenied,
} from './vision'

/**
 * 从 OpenAI 兼容协议（含 DeepSeek / 火山 / 代理透传）的 usage 提取 Prompt 缓存读写 Token。
 */
export function extractOpenAICacheTokens(u: Record<string, unknown>): {
  cacheReadTokens?: number
  cacheCreationTokens?: number
} {
  const details = u.prompt_tokens_details && typeof u.prompt_tokens_details === 'object'
    ? (u.prompt_tokens_details as Record<string, unknown>)
    : undefined
  const rawRead = details?.cached_tokens ?? u.prompt_cache_hit_tokens ?? u.cache_read_input_tokens
  const rawCreation = u.cache_creation_input_tokens ?? details?.cache_creation_tokens
  const cacheReadTokens = typeof rawRead === 'number' && Number.isFinite(rawRead) && rawRead > 0 ? rawRead : undefined
  const cacheCreationTokens = typeof rawCreation === 'number' && Number.isFinite(rawCreation) && rawCreation > 0 ? rawCreation : undefined
  return {
    ...(cacheReadTokens !== undefined ? { cacheReadTokens } : {}),
    ...(cacheCreationTokens !== undefined ? { cacheCreationTokens } : {}),
  }
}

async function sleepWithSignal(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return
  if (signal?.aborted) {
    const err = new Error('The operation was aborted')
    err.name = 'AbortError'
    throw err
  }
  await new Promise<void>((resolve, reject) => {
    let settled = false
    const onAbort = () => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      const err = new Error('The operation was aborted')
      err.name = 'AbortError'
      reject(err)
    }
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

async function fetchWithConnectTimeout(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  userSignal?: AbortSignal,
  timeoutMs = STREAM_CONNECT_TIMEOUT_MS,
): Promise<Response> {
  const timeoutController = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    timeoutController.abort()
  }, timeoutMs)

  const onUserAbort = () => timeoutController.abort()
  if (userSignal) {
    if (userSignal.aborted) {
      clearTimeout(timer)
      timeoutController.abort()
    } else {
      userSignal.addEventListener('abort', onUserAbort, { once: true })
    }
  }

  try {
    timeoutController.signal.throwIfAborted()
    return await fetchImpl(url, { ...init, signal: timeoutController.signal })
  } catch (err) {
    if (timedOut && !userSignal?.aborted) {
      throw new LLMError({
        message: `LLM stream connect timed out after ${timeoutMs}ms`,
        code: 'timeout',
        status: 504,
        retryable: true,
        cause: err,
      })
    }
    throw err
  } finally {
    clearTimeout(timer)
    userSignal?.removeEventListener('abort', onUserAbort)
  }
}

async function readChunkWithIdleTimeout(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  userSignal?: AbortSignal,
  idleTimeoutMs = STREAM_IDLE_TIMEOUT_MS,
): Promise<ReadableStreamReadResult<Uint8Array>> {
  if (userSignal?.aborted) {
    const abortErr = new Error('The operation was aborted')
    abortErr.name = 'AbortError'
    throw abortErr
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  let onAbort: (() => void) | undefined
  try {
    return await Promise.race([
      reader.read(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new LLMError({
            message: `LLM stream stalled (no chunk for ${idleTimeoutMs}ms)`,
            code: 'timeout',
            status: 504,
            retryable: true,
          }))
        }, idleTimeoutMs)
        if (userSignal) {
          onAbort = () => {
            const abortErr = new Error('The operation was aborted')
            abortErr.name = 'AbortError'
            reject(abortErr)
          }
          userSignal.addEventListener('abort', onAbort, { once: true })
        }
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
    if (userSignal && onAbort) userSignal.removeEventListener('abort', onAbort)
  }
}

interface SingleAttemptResult {
  content: string | null
  toolCalls: ToolCall[]
  usage: LLMUsage | null
  reasoning?: string
  thinkingBlocks?: ThinkingBlock[]
  stopReason?: string
}

const streamOptionsDenyCache = new Set<string>()

function streamOptionsCacheKey(config: Pick<LLMConfig, 'baseUrl' | 'model'>): string {
  return `${config.baseUrl.trim().replace(/\/+$/, '').toLowerCase()}::${config.model.trim().toLowerCase()}`
}

export function clearStreamOptionsDenyCache(): void {
  streamOptionsDenyCache.clear()
}

function isStreamOptionsUnsupportedError(status: number, errorBody: string): boolean {
  if (status !== 400 && status !== 422) return false
  const lower = errorBody.toLowerCase()
  return lower.includes('stream_options') || lower.includes('include_usage')
}

async function* streamOpenAIOnce(
  options: StreamChatOptions,
  fetchImpl: typeof fetch,
): AsyncGenerator<LLMStreamEvent, SingleAttemptResult> {
  const { config, messages, tools, responseFormat, signal } = options
  const connectTimeoutMs = config.connectTimeoutMs ?? STREAM_CONNECT_TIMEOUT_MS
  const idleTimeoutMs = config.idleTimeoutMs ?? STREAM_IDLE_TIMEOUT_MS
  let stripImages = isVisionDenied(config) || !hasImages(messages)
  let includeStreamOptions = !streamOptionsDenyCache.has(streamOptionsCacheKey(config))

  const doFetch = () => {
    const req = buildOpenAIRequest({
      config,
      messages,
      tools,
      responseFormat,
      stripImages,
      stream: true,
      includeStreamOptions,
    })
    return fetchWithConnectTimeout(
      fetchImpl,
      req.url,
      { method: 'POST', headers: req.headers, body: JSON.stringify(req.body) },
      signal,
      connectTimeoutMs,
    )
  }

  let response = await doFetch()

  // 兼容降级循环：分别最多降级一次 stream_options 与一次 Vision，避免老中转站或纯文本模型 400 直接失败
  for (let downgrade = 0; downgrade < 2 && !response.ok; downgrade += 1) {
    const errorBody = await response.text()
    if (includeStreamOptions && isStreamOptionsUnsupportedError(response.status, errorBody)) {
      streamOptionsDenyCache.add(streamOptionsCacheKey(config))
      includeStreamOptions = false
      response = await doFetch()
      continue
    }
    if (!stripImages && hasImages(messages) && isVisionRelatedError(errorBody)) {
      markVisionDenied(config)
      stripImages = true
      response = await doFetch()
      continue
    }
    throw createHttpLLMError('OpenAI', response.status, errorBody, parseRetryAfterMs(response))
  }

  if (!response.ok) {
    const errorBody = await response.text()
    throw createHttpLLMError('OpenAI', response.status, errorBody, parseRetryAfterMs(response))
  }

  const reader = response.body?.getReader()
  if (!reader) {
    throw new LLMError({ message: '模型响应流不可读', code: 'network', retryable: true })
  }

  const decoder = new TextDecoder()
  let buffer = ''
  let contentAcc = ''
  let reasoningAcc = ''
  const toolCallsAcc = new Map<number, { id: string; name: string; arguments: string }>()
  let usage: LLMUsage | null = null
  let stopReason: string | undefined

  try {
    stream: while (true) {
      const { done, value } = await readChunkWithIdleTimeout(reader, signal, idleTimeoutMs)
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = done ? '' : (lines.pop() ?? '')

      for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed || !trimmed.startsWith('data:')) continue
        const data = trimmed.slice(5).trimStart()
        if (data === '[DONE]') {
          stopReason ??= toolCallsAcc.size ? 'tool_calls' : 'stop'
          break stream
        }

        if (!data) continue
        const parsed = parseFrame(data)

        const u = parsed.usage as Record<string, unknown> | undefined
        if (u) {
          const prev = usage as LLMUsage | null
          const promptNum = typeof u.prompt_tokens === 'number' ? u.prompt_tokens : 0
          const completionNum = typeof u.completion_tokens === 'number' ? u.completion_tokens : 0
          const cache = extractOpenAICacheTokens(u)
          const nextCacheRead: number | undefined = cache.cacheReadTokens ?? prev?.cacheReadTokens
          const nextCacheCreation: number | undefined = cache.cacheCreationTokens ?? prev?.cacheCreationTokens
          usage = {
            promptTokens: promptNum > 0 ? promptNum : (prev?.promptTokens ?? 0),
            completionTokens: completionNum > 0 ? completionNum : (prev?.completionTokens ?? 0),
            ...(nextCacheRead !== undefined ? { cacheReadTokens: nextCacheRead } : {}),
            ...(nextCacheCreation !== undefined ? { cacheCreationTokens: nextCacheCreation } : {}),
          }
        }

        const choices = parsed.choices as Array<Record<string, unknown>> | undefined
        if (!choices || choices.length === 0) continue

        const finishReason = choices[0].finish_reason as string | undefined
        if (finishReason) stopReason = finishReason

        const delta = choices[0].delta as Record<string, unknown> | undefined
        if (!delta) continue

        const textContent = delta.content as string | undefined
        if (textContent) {
          contentAcc += textContent
          yield { type: 'text', content: textContent }
        }

        const reasoning = delta.reasoning_content as string | undefined
        if (reasoning) {
          reasoningAcc += reasoning
          yield { type: 'thinking', content: reasoning }
        }

        const tcDeltas = delta.tool_calls as Array<Record<string, unknown>> | undefined
        if (tcDeltas) {
          for (const tcDelta of tcDeltas) {
            const index = Number(tcDelta.index ?? 0)
            const fn = tcDelta.function as Record<string, unknown> | undefined
            const existing = toolCallsAcc.get(index)
            const idChunk = (tcDelta.id as string) || ''
            const nameChunk = (fn?.name as string) || ''
            const argChunk = (fn?.arguments as string) || ''

            if (!existing) {
              toolCallsAcc.set(index, { id: idChunk, name: nameChunk, arguments: argChunk })
              yield {
                type: 'tool_call_delta',
                index,
                ...(idChunk ? { id: idChunk } : {}),
                ...(nameChunk ? { name: nameChunk } : {}),
                argumentsDelta: argChunk,
              }
            } else {
              if (idChunk && !existing.id) existing.id = idChunk
              if (nameChunk && !existing.name) existing.name = nameChunk
              if (argChunk) existing.arguments += argChunk
              if (idChunk || nameChunk || argChunk) {
                yield {
                  type: 'tool_call_delta',
                  index,
                  ...(idChunk ? { id: idChunk } : {}),
                  ...(nameChunk ? { name: nameChunk } : {}),
                  argumentsDelta: argChunk,
                }
              }
            }
          }
        }
      }
      if (done) break stream
    }
    // TCP 断开可能只留下半句；允许携带结束原因的兼容服务在 usage 后直接 EOF。
    if (!stopReason) throw new LLMError({ message: '模型响应流提前结束', code: 'network', retryable: true })
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }

  if (usage) yield { type: 'usage', usage }

  const toolCalls: ToolCall[] = Array.from(toolCallsAcc.entries())
    .sort(([a], [b]) => a - b)
    .map(([, tc]) => ({ id: tc.id, name: tc.name, arguments: tc.arguments || '{}' }))


  return {
    content: contentAcc || null,
    toolCalls,
    usage,
    reasoning: reasoningAcc || undefined,
    stopReason,
  }
}

async function* streamAnthropicOnce(
  options: StreamChatOptions,
  fetchImpl: typeof fetch,
): AsyncGenerator<LLMStreamEvent, SingleAttemptResult> {
  const { config, messages, tools, enablePromptCache, signal } = options
  const connectTimeoutMs = config.connectTimeoutMs ?? STREAM_CONNECT_TIMEOUT_MS
  const idleTimeoutMs = config.idleTimeoutMs ?? STREAM_IDLE_TIMEOUT_MS
  const stripImages = isVisionDenied(config) || !hasImages(messages)

  const req = buildAnthropicRequest({
    config,
    messages,
    tools,
    enablePromptCache,
    stripImages,
    stream: true,
  })

  const response = await fetchWithConnectTimeout(
    fetchImpl,
    req.url,
    { method: 'POST', headers: req.headers, body: JSON.stringify(req.body) },
    signal,
    connectTimeoutMs,
  )

  if (!response.ok) {
    const errorBody = await response.text()
    throw createHttpLLMError('Anthropic', response.status, errorBody, parseRetryAfterMs(response))
  }

  const reader = response.body?.getReader()
  if (!reader) {
    throw new LLMError({ message: '模型响应流不可读', code: 'network', retryable: true })
  }

  const decoder = new TextDecoder()
  let buffer = ''
  let contentAcc = ''
  let reasoningAcc = ''
  const thinkingBlocksAcc = new Map<number, ThinkingBlock>()
  const toolCallsAcc = new Map<string, { id: string; name: string; arguments: string }>()
  let usage: LLMUsage | null = null
  let stopReason: string | undefined

  try {
    stream: while (true) {
      const { done, value } = await readChunkWithIdleTimeout(reader, signal, idleTimeoutMs)
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = done ? '' : (lines.pop() ?? '')

      for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed || !trimmed.startsWith('data:')) continue
        const data = trimmed.slice(5).trimStart()

        if (!data) continue
        const parsed = parseFrame(data, true)

        const eventType = parsed.type as string

        if (eventType === 'message_stop') {
          stopReason ??= toolCallsAcc.size ? 'tool_calls' : 'stop'
          break stream
        }
        if (eventType === 'error') {
          const errObj = parsed.error as Record<string, unknown> | undefined
          const errType = typeof errObj?.type === 'string' ? errObj.type : 'api_error'
          const errMsg = typeof errObj?.message === 'string' ? errObj.message : 'Anthropic stream error'
          const status = errType === 'overloaded_error' ? 529 : errType === 'rate_limit_error' ? 429 : 500
          throw new LLMError({
            message: `Anthropic stream error (${errType}): ${errMsg}`,
            status,
          })
        }

        if (eventType === 'content_block_start') {
          const contentBlock = parsed.content_block as Record<string, unknown>
          const blockIdx = typeof parsed.index === 'number' ? parsed.index : Number(parsed.index)
          if (contentBlock?.type === 'thinking') {
            thinkingBlocksAcc.set(blockIdx, {
              type: 'thinking',
              thinking: typeof contentBlock.thinking === 'string' ? contentBlock.thinking : '',
              ...(typeof contentBlock.signature === 'string' ? { signature: contentBlock.signature } : {}),
            })
          } else if (contentBlock?.type === 'redacted_thinking' && typeof contentBlock.data === 'string') {
            thinkingBlocksAcc.set(blockIdx, { type: 'redacted_thinking', data: contentBlock.data })
          }
          if (contentBlock?.type === 'tool_use') {
            const idx = String(parsed.index)
            const initialArgs = contentBlock.input
              && typeof contentBlock.input === 'object'
              && Object.keys(contentBlock.input as Record<string, unknown>).length > 0
              ? JSON.stringify(contentBlock.input)
              : ''
            toolCallsAcc.set(idx, {
              id: contentBlock.id as string,
              name: contentBlock.name as string,
              arguments: initialArgs,
            })
            yield {
              type: 'tool_call_delta',
              index: Number(idx),
              id: contentBlock.id as string,
              name: contentBlock.name as string,
              argumentsDelta: initialArgs,
            }
          }
        }

        if (eventType === 'content_block_delta') {
          const delta = parsed.delta as Record<string, unknown>
          if (delta?.type === 'text_delta' && typeof delta.text === 'string') {
            contentAcc += delta.text
            yield { type: 'text', content: delta.text }
          }
          if (delta?.type === 'thinking_delta' && typeof delta.thinking === 'string' && delta.thinking) {
            reasoningAcc += delta.thinking
            const blockIdx = typeof parsed.index === 'number' ? parsed.index : Number(parsed.index)
            const existing = thinkingBlocksAcc.get(blockIdx)
            if (existing && existing.type === 'thinking') {
              existing.thinking += delta.thinking
            } else {
              thinkingBlocksAcc.set(blockIdx, { type: 'thinking', thinking: delta.thinking })
            }
            yield { type: 'thinking', content: delta.thinking }
          }
          if (delta?.type === 'signature_delta' && typeof delta.signature === 'string' && delta.signature) {
            const blockIdx = typeof parsed.index === 'number' ? parsed.index : Number(parsed.index)
            const existing = thinkingBlocksAcc.get(blockIdx)
            if (existing && existing.type === 'thinking') {
              existing.signature = (existing.signature ?? '') + delta.signature
            }
          }
          if (delta?.type === 'input_json_delta') {
            const partial = (delta.partial_json as string) || ''
            const toolIdx = String(parsed.index)
            const existing = toolCallsAcc.get(toolIdx)
            if (existing) {
              existing.arguments += partial
              yield { type: 'tool_call_delta', index: Number(toolIdx), argumentsDelta: partial }
            }
          }
        }

        if (eventType === 'message_start') {
          const msg = parsed.message as Record<string, unknown> | undefined
          const u = msg?.usage as Record<string, number> | undefined
          if (u) {
            const cacheRead = u.cache_read_input_tokens ?? 0
            const cacheCreate = u.cache_creation_input_tokens ?? 0
            usage = {
              promptTokens: (u.input_tokens ?? 0) + cacheRead + cacheCreate,
              completionTokens: u.output_tokens ?? 0,
              ...(u.cache_read_input_tokens !== undefined ? { cacheReadTokens: u.cache_read_input_tokens } : {}),
              ...(u.cache_creation_input_tokens !== undefined ? { cacheCreationTokens: u.cache_creation_input_tokens } : {}),
            }
          }
        }

        if (eventType === 'message_delta') {
          const delta = parsed.delta as Record<string, unknown> | undefined
          if (typeof delta?.stop_reason === 'string') stopReason = delta.stop_reason
          const u = parsed.usage as Record<string, number> | undefined
          if (u) {
            const prev = usage as LLMUsage | null
            usage = {
              ...(prev ?? { promptTokens: 0, completionTokens: 0 }),
              completionTokens: u.output_tokens > 0 ? u.output_tokens : (prev?.completionTokens ?? 0),
            }
          }
        }

        if (eventType === 'message_stop') {
          stopReason ??= toolCallsAcc.size ? 'tool_calls' : 'stop'
          break stream
        }
      }
      if (done) break stream
    }
    // TCP 断开可能只留下半句；允许携带结束原因的兼容服务在 usage 后直接 EOF。
    if (!stopReason) throw new LLMError({ message: '模型响应流提前结束', code: 'network', retryable: true })
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }

  if (usage) yield { type: 'usage', usage }

  const toolCalls: ToolCall[] = Array.from(toolCallsAcc.values()).map((tc) => ({
    id: tc.id,
    name: tc.name,
    arguments: tc.arguments || '{}',
  }))


  const thinkingBlocks = Array.from(thinkingBlocksAcc.entries())
    .sort(([a], [b]) => a - b)
    .map(([, block]) => block)

  return {
    content: contentAcc || null,
    toolCalls,
    usage,
    reasoning: reasoningAcc || undefined,
    ...(thinkingBlocks.length > 0 ? { thinkingBlocks } : {}),
    stopReason,
  }
}

async function* streamGeminiOnce(
  options: StreamChatOptions,
  fetchImpl: typeof fetch,
): AsyncGenerator<LLMStreamEvent, SingleAttemptResult> {
  const { config, messages, tools, responseFormat, signal } = options
  const connectTimeoutMs = config.connectTimeoutMs ?? STREAM_CONNECT_TIMEOUT_MS
  const idleTimeoutMs = config.idleTimeoutMs ?? STREAM_IDLE_TIMEOUT_MS
  const stripImages = isVisionDenied(config) || !hasImages(messages)

  const req = buildGeminiRequest({
    config,
    messages,
    tools,
    responseFormat,
    stripImages,
    stream: true,
  })

  const response = await fetchWithConnectTimeout(
    fetchImpl,
    req.url,
    { method: 'POST', headers: req.headers, body: JSON.stringify(req.body) },
    signal,
    connectTimeoutMs,
  )

  if (!response.ok) {
    const errorBody = await response.text()
    throw createHttpLLMError('Gemini', response.status, errorBody, parseRetryAfterMs(response))
  }

  const reader = response.body?.getReader()
  if (!reader) {
    throw new LLMError({ message: '模型响应流不可读', code: 'network', retryable: true })
  }

  const decoder = new TextDecoder()
  let buffer = ''
  let contentAcc = ''
  let reasoningAcc = ''
  const toolCallsAcc = new Map<number, { id: string; name: string; arguments: string }>()
  let usage: LLMUsage | null = null
  let stopReason: string | undefined

  try {
    stream: while (true) {
      const { done, value } = await readChunkWithIdleTimeout(reader, signal, idleTimeoutMs)
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = done ? '' : (lines.pop() ?? '')

      for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed || !trimmed.startsWith('data:')) continue
        const data = trimmed.slice(5).trimStart()

        if (!data) continue
        const parsed = parseFrame(data)

        const candidates = parsed.candidates as Array<Record<string, unknown>> | undefined
        if (candidates && candidates.length > 0) {
          const finishReason = candidates[0].finishReason as string | undefined
          if (finishReason) {
            stopReason = finishReason === 'MAX_TOKENS' ? 'max_tokens' : finishReason.toLowerCase()
          }
          const content = candidates[0].content as Record<string, unknown> | undefined
          const parts = content?.parts as Array<Record<string, unknown>> | undefined
          if (parts) {
            for (const part of parts) {
              if (typeof part.text === 'string' && part.text) {
                if (part.thought === true) {
                  reasoningAcc += part.text
                  yield { type: 'thinking', content: part.text }
                } else {
                  contentAcc += part.text
                  yield { type: 'text', content: part.text }
                }
              }
              if (part.functionCall) {
                const fc = part.functionCall as Record<string, unknown>
                const idx = toolCallsAcc.size
                const id = `gemini_call_${idx}`
                const name = String(fc.name ?? '')
                const fnArgs = JSON.stringify(fc.args ?? {})
                toolCallsAcc.set(idx, { id, name, arguments: fnArgs })
                yield { type: 'tool_call_delta', index: idx, id, name, argumentsDelta: fnArgs }
              }
            }
          }
        }

        const usageMeta = parsed.usageMetadata as Record<string, number> | undefined
        if (usageMeta) usage = extractGeminiUsage(usageMeta) ?? usage
      }
      if (done) break stream
    }
    // TCP 断开可能只留下半句；允许携带结束原因的兼容服务在 usage 后直接 EOF。
    if (!stopReason) throw new LLMError({ message: '模型响应流提前结束', code: 'network', retryable: true })
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }

  if (usage) yield { type: 'usage', usage }

  const toolCalls: ToolCall[] = Array.from(toolCallsAcc.values()).map((tc) => ({
    id: tc.id,
    name: tc.name,
    arguments: tc.arguments || '{}',
  }))


  return {
    content: contentAcc || null,
    toolCalls,
    usage,
    reasoning: reasoningAcc || undefined,
    stopReason,
  }
}

function resolveRetryPolicy(policy?: LLMRetryPolicy | false): {
  maxRetries: number
  baseDelayMs: number
  maxDelayMs: number
} {
  if (policy === false) return { maxRetries: 0, baseDelayMs: 0, maxDelayMs: 0 }
  return {
    maxRetries: policy?.maxRetries ?? 2,
    baseDelayMs: policy?.baseDelayMs ?? 400,
    maxDelayMs: policy?.maxDelayMs ?? 10_000,
  }
}

function parseFrame(data: string, anthropic = false): Record<string, unknown> {
  let frame: unknown
  try {
    frame = JSON.parse(data)
  } catch {
    throw new LLMError({ message: '模型响应事件格式错误', code: 'invalid_json', retryable: false })
  }
  if (!frame || typeof frame !== 'object' || Array.isArray(frame)) {
    throw new LLMError({ message: '模型响应事件结构错误', code: 'invalid_json', retryable: false })
  }
  const parsed = frame as Record<string, unknown>
  if ((parsed.error || parsed.type === 'error') && !(anthropic && parsed.type === 'error')) {
    throw new LLMError({ message: '模型服务返回流内错误', code: 'server', retryable: true })
  }
  return parsed
}

/**
 * 统一三协议流式调用入口。
 * 内置单模型指数退避重试（遵守 retry-after）、顺序 Failover、Vision 去图降级、413 阻止误降级与脱敏用量回调。
 */
export async function* streamChat(
  options: StreamChatOptions,
): AsyncGenerator<LLMStreamEvent, StreamChatResult> {
  return yield* runChat(options, false)
}

async function* runChat(
  options: StreamChatOptions,
  requireText: boolean,
): AsyncGenerator<LLMStreamEvent, StreamChatResult> {
  // 统计回调是旁路观察者，不能因为上报失败再次请求模型或覆盖原始错误。
  let reported = false
  const report = (event: Parameters<NonNullable<StreamChatOptions['onUsage']>>[0]) => {
    try {
      reported = true
      void Promise.resolve(options.onUsage?.({ ...event, vendor: detectServiceVendor(lastAttemptedConfig.baseUrl) })).catch(() => {})
    } catch {
      // 同步上报失败同样隔离。
    }
  }
  const fetchImpl = options.fetchImpl ?? fetch
  const retryPolicy = resolveRetryPolicy(options.retry)
  const fallbacks = options.config.fallbackModels ?? []
  const candidates: LLMConfig[] = [
    { ...options.config, fallbackModels: undefined },
    ...fallbacks.map((fb) => buildFallbackConfig(options.config, fb)),
  ]

  const totalStartedAt = Date.now()
  let modelOutputStarted = false
  let lastAttemptedConfig = candidates[0]

  const cannotRecover = (err: unknown) =>
    modelOutputStarted
    || options.signal?.aborted
    || isAbortError(err)
    || isContextLengthError(err)

  async function* runSingleConfigWithRetry(
    activeConfig: LLMConfig,
  ): AsyncGenerator<LLMStreamEvent, StreamChatResult> {
    const provider = detectProvider(activeConfig)
    let firstTokenMs: number | undefined

    for (let attempt = 0; attempt <= retryPolicy.maxRetries; attempt += 1) {
      options.signal?.throwIfAborted()
      if (!hasLLMAuthentication({ ...activeConfig, fallbackModels: undefined })) {
        throw new LLMError({
          message: '请先配置模型 API Key',
          code: 'missing_key',
          retryable: false,
        })
      }

      const attemptStartedAt = Date.now()
      firstTokenMs = undefined
      const attemptOptions: StreamChatOptions = { ...options, config: activeConfig }
      const gen = provider === 'anthropic'
        ? streamAnthropicOnce(attemptOptions, fetchImpl)
        : provider === 'gemini'
          ? streamGeminiOnce(attemptOptions, fetchImpl)
          : streamOpenAIOnce(attemptOptions, fetchImpl)

      try {
        while (true) {
          const next = await gen.next()
          if (next.done) {
            return {
              ...next.value,
              provider,
              model: activeConfig.model,
              durationMs: Math.max(0, Date.now() - attemptStartedAt),
              ...(firstTokenMs !== undefined ? { firstTokenMs } : {}),
            }
          }
          modelOutputStarted = true
          if (
            firstTokenMs === undefined
            && (next.value.type === 'text' || next.value.type === 'thinking' || next.value.type === 'tool_call_delta')
          ) {
            firstTokenMs = Math.max(0, Date.now() - attemptStartedAt)
          }
          yield next.value
        }
      } catch (err) {
        const shouldRetry = !cannotRecover(err) && isRetryableLLMError(err) && attempt < retryPolicy.maxRetries
        if (!shouldRetry) throw err
        const retryAfter = err instanceof LLMError ? err.retryAfterMs : undefined
        const backoff = Math.min(retryPolicy.maxDelayMs, retryPolicy.baseDelayMs * 2 ** attempt)
        await sleepWithSignal(retryAfter ?? backoff, options.signal)
      } finally {
        await gen.return(undefined as never).catch(() => {})
      }
    }

    throw new LLMError({ message: '模型调用重试耗尽', code: 'unknown', retryable: false })
  }

  try {
    for (let idx = 0; idx < candidates.length; idx += 1) {
      const candidate = candidates[idx]
      lastAttemptedConfig = candidate
      try {
        const result = yield* runSingleConfigWithRetry(candidate)
        if (!result.content?.trim() && (requireText || !result.toolCalls?.length)) {
          throw new LLMError({ message: '模型返回内容为空', code: 'empty_response', retryable: false })
        }
        report({
          caller: options.caller,
          provider: result.provider,
          model: result.model,
          usage: result.usage,
          durationMs: Math.max(0, Date.now() - totalStartedAt),
          firstTokenMs: result.firstTokenMs,
          ok: true,
          failoverUsed: idx > 0,
        })
        return result
      } catch (err) {
        const hasNext = idx < candidates.length - 1
        if (!hasNext || cannotRecover(err)) {
          throw err
        }
        const classified = classifyLLMError(err)
        const nextCandidate = candidates[idx + 1]
        yield {
          type: 'failover',
          fromModel: candidate.model,
          toModel: nextCandidate.model,
          attempt: idx + 1,
          reason: classified.message,
        }
      }
    }
    throw new LLMError({ message: '所有模型均调用失败', code: 'unknown', retryable: false })
  } catch (err) {
    const classified = classifyLLMError(err)
    report({
      caller: options.caller,
      provider: detectProvider(lastAttemptedConfig),
      model: lastAttemptedConfig.model,
      usage: null,
      durationMs: Math.max(0, Date.now() - totalStartedAt),
      ok: false,
      errorCode: classified.code,
      failoverUsed: lastAttemptedConfig !== candidates[0],
    })
    throw err
  } finally {
    // 消费者提前 return 会跳过 catch，仍需记录取消，不能推断实际 token 为零。
    if (!reported) report({
      caller: options.caller,
      provider: detectProvider(lastAttemptedConfig),
      model: lastAttemptedConfig.model,
      durationMs: Math.max(0, Date.now() - totalStartedAt),
      usage: null, ok: false, errorCode: 'aborted',
      failoverUsed: lastAttemptedConfig !== candidates[0],
    })
  }
}

/**
 * 非流式便捷调用入口：内部收敛到 `streamChat`，复用三协议路由、重试、Failover 与用量回调。
 */
export async function chatComplete(options: ChatCompleteOptions): Promise<string> {
  const {
    config,
    temperature,
    maxTokens,
    timeoutMs = 60_000,
    signal,
    ...rest
  } = options

  const timeoutSignal = AbortSignal.timeout(timeoutMs)
  const combinedSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal
  const mergedConfig: LLMConfig = {
    ...config,
    ...(temperature !== undefined ? { temperature } : {}),
    ...(maxTokens !== undefined ? { maxTokens } : {}),
  }

  const gen = runChat({
    ...rest,
    config: mergedConfig,
    signal: combinedSignal,
  }, true)

  let result: StreamChatResult
  while (true) {
    const next = await gen.next()
    if (next.done) {
      result = next.value
      break
    }
  }

  return result.content?.trim() ?? ''
}

// Gemini 分开返回工具输入和思考输出。缓存已含在输入中；仅报告总量时不猜测分项。
export function extractGeminiUsage(raw: Record<string, unknown>): LLMUsage | null {
  const count = (n: unknown) => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : undefined
  const input = count(raw.promptTokenCount)
  const output = count(raw.candidatesTokenCount)
  const thoughts = count(raw.thoughtsTokenCount)
  const cached = count(raw.cachedContentTokenCount)
  if (input === undefined || (output === undefined && thoughts === undefined)) return null
  return {
    promptTokens: input + (count(raw.toolUsePromptTokenCount) ?? 0),
    completionTokens: (output ?? 0) + (thoughts ?? 0),
    ...(cached !== undefined && { cacheReadTokens: cached }),
  }
}
