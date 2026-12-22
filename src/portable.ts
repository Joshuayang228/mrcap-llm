import { appendApiPath, detectProvider, detectServiceVendor, hasLLMAuthentication } from './detection'
import { buildAnthropicRequest, buildGeminiRequest, buildOpenAIRequest } from './request-builders'
import { classifyLLMError, createHttpLLMError, LLMError } from './errors'
import { extractGeminiUsage, extractOpenAICacheTokens } from './stream'
import type { ChatMessage, LLMConfig, LLMUsage, LLMUsageReport, ResolvedLLMProvider, ResponseFormat } from './types'

// 与流式账本一致，Anthropic 的缓存单列，其他协议的输入已包含缓存。缺少计数时不伪造零值。
function readUsage(provider: ResolvedLLMProvider, raw?: Record<string, unknown>): LLMUsage | null {
  if (!raw) return null
  if (provider === 'gemini') return extractGeminiUsage(raw)
  const count = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : undefined
  const input = count(provider === 'anthropic' ? raw.input_tokens : raw.prompt_tokens)
  const output = count(provider === 'anthropic' ? raw.output_tokens : raw.completion_tokens)
  if (input === undefined || output === undefined) return null
  const cache = extractOpenAICacheTokens(raw)
  const read = count(cache.cacheReadTokens)
  const created = count(cache.cacheCreationTokens)
  return {
    promptTokens: provider === 'anthropic' ? input + (read ?? 0) + (created ?? 0) : input,
    completionTokens: output,
    ...(read !== undefined && { cacheReadTokens: read }),
    ...(created !== undefined && { cacheCreationTokens: created }),
  }
}

/** WebView 的原生网络桥可能缓冲整个响应。复用三协议构造器，单次请求只消费最终文本，不解析 SSE。 */
export async function chatBuffered(options: {
  config: LLMConfig
  messages: readonly ChatMessage[]
  responseFormat?: ResponseFormat
  fetchImpl?: typeof fetch
  signal?: AbortSignal
  caller?: string
  onUsage?: (report: LLMUsageReport) => void | Promise<void>
}): Promise<string> {
  const { config, messages, responseFormat, signal } = options
  const provider = detectProvider(config)
  const started = Date.now()
  let usage: LLMUsage | null = null
  let errorCode: LLMUsageReport['errorCode']
  try {
    if (!hasLLMAuthentication({ ...config, fallbackModels: [] })) throw new LLMError({ code: 'missing_key', message: '请先在设置中配置模型 API Key' })
    const input = { config, messages, responseFormat, stream: false }
    const request = provider === 'gemini' ? buildGeminiRequest(input)
      : provider === 'anthropic' ? buildAnthropicRequest(input) : buildOpenAIRequest(input)
    const res = await (options.fetchImpl ?? fetch)(request.url, {
      method: 'POST', headers: request.headers, body: JSON.stringify(request.body), signal,
    })
    if (!res.ok) {
      // 仅用请求错误的正文识别上下文超限，避免回显上游内容或覆盖限流状态。
      const detail = [400, 422].includes(res.status) ? await res.text().catch(() => '') : ''
      const failure = createHttpLLMError(provider, res.status, detail)
      const friendly = classifyLLMError(failure)
      throw new LLMError({
        code: failure.code, status: res.status,
        message: friendly.message === failure.message
          ? `模型服务返回异常（HTTP ${res.status}）` : friendly.message,
      })
    }
    type Part = { text?: unknown; type?: string; thought?: boolean }
    const data = await res.json() as {
      usage?: Record<string, unknown>
      usageMetadata?: Record<string, unknown>
      candidates?: { content?: { parts?: Part[] } }[]
      content?: Part[]
      choices?: { message?: { content?: unknown } }[]
    }
    usage = readUsage(provider, provider === 'gemini' ? data?.usageMetadata : data?.usage)
    const parts = provider === 'gemini' ? data?.candidates?.[0]?.content?.parts : data?.content
    const result = provider === 'openai' ? data?.choices?.[0]?.message?.content
      : Array.isArray(parts) && parts.filter(p => typeof p?.text === 'string' &&
        (provider === 'gemini' ? !p.thought : p.type === 'text')).map(p => p.text).join('')
    if (typeof result !== 'string' || !result.trim()) throw new LLMError({ code: 'empty_response', message: '模型返回内容为空' })
    return result.trim()
  } catch (error) {
    errorCode = classifyLLMError(error).code
    throw error
  } finally {
    // 显式白名单，避免将请求正文、响应或密钥送到账本。存储异常不影响模型结果。
    try {
      await options.onUsage?.({
        caller: options.caller, provider, vendor: detectServiceVendor(config.baseUrl), model: config.model, usage,
        durationMs: Math.max(0, Date.now() - started), ok: !errorCode, errorCode, failoverUsed: false,
      })
    } catch {
      // 账本由宿主负责持久化和记录失败。
    }
  }
}

export type SpeechProtocol = 'auto' | 'deepseek' | 'openai'

function speechModel(model: string, deep: boolean, kind: 'tts' | 'stt') {
  if (deep) return kind === 'tts' ? 'deepseek-tts' : 'DeepSeek ASR'
  return model.trim() || (kind === 'tts' ? 'tts-1' : 'whisper-1')
}

export type SpeechUsageReport = Pick<LLMUsageReport, 'caller' | 'durationMs' | 'ok'> & {
  vendor: ReturnType<typeof detectServiceVendor>
  provider: Exclude<SpeechProtocol, 'auto'>
  model: string
  media: { kind: 'tts'; characters: number } | { kind: 'stt'; bytes: number }
  usage: null
  failoverUsed: false
}
export type UsageReport = LLMUsageReport | SpeechUsageReport
export interface SpeechUsageOptions {
  caller?: string
  onUsage?: (report: SpeechUsageReport) => void | Promise<void>
}

/** 原生桥可在缓存未命中后包裹一次实际请求。只回传计量字段，观察者失败不改变结果。 */
export async function trackSpeechUsage<T>(
  config: SpeechEndpoint,
  input: { kind: 'tts'; text: string } | { kind: 'stt'; bytes: number },
  options: SpeechUsageOptions,
  request: () => Promise<T>,
): Promise<T> {
  if (!options.onUsage) return request()
  const deep = isDeepSeekMediaEndpoint(config.baseUrl, config.speechProtocol)
  const start = Date.now()
  let ok = false
  try {
    const result = await request()
    ok = true
    return result
  } finally {
    try {
      const tts = input.kind === 'tts'
      await options.onUsage({
        caller: options.caller, vendor: detectServiceVendor(config.baseUrl),
        provider: deep ? 'deepseek' : 'openai',
        model: speechModel(config.model, deep, input.kind),
        media: tts ? { kind: 'tts', characters: Array.from(input.text.trim()).length } : { kind: 'stt', bytes: input.bytes },
        durationMs: Math.max(0, Date.now() - start), ok, usage: null, failoverUsed: false,
      })
    } catch { /* 宿主自行处理持久化失败，不能触发重复付费 */ }
  }
}

export interface SpeechEndpoint {
  speechProtocol?: SpeechProtocol
  baseUrl: string
  model: string
  exactBaseUrl?: boolean
}

export function isDeepSeekMediaEndpoint(baseUrl: string, protocol: SpeechProtocol = 'auto'): boolean {
  if (protocol !== 'auto') return protocol === 'deepseek'
  try {
    const host = new URL(baseUrl).hostname
    return host === 'deepseek.com' || host.endsWith('.deepseek.com')
  } catch {
    return false
  }
}

/** 请求参数不包含密钥。宿主可先查缓存，命中时无需网络或认证。 */
export function buildSpeechRequest(config: SpeechEndpoint & { voice?: string; format?: 'wav' | 'mp3' }, text: string) {
  const deep = isDeepSeekMediaEndpoint(config.baseUrl, config.speechProtocol)
  const format = deep ? 'wav' : (config.format ?? 'mp3')
  const voice = deep ? config.voice === 'tide' ? 'tide' : 'stella' : config.voice || 'alloy'
  const model = speechModel(config.model, deep, 'tts')
  const url = appendApiPath(config.baseUrl, deep ? 'v1/tools/tts' : 'v1/audio/speech', config.exactBaseUrl)
  const body = deep ? { text: text.trim(), voice_id: voice, format: 'wav', filter_markdown: true }
    : { model, input: text.trim(), voice, response_format: format }
  return { url, body, format, model, voice } as const
}

export function buildTranscriptionRequest(config: SpeechEndpoint, audio: Blob, fileName: string, language?: string) {
  const deep = isDeepSeekMediaEndpoint(config.baseUrl, config.speechProtocol)
  const form = new FormData()
  form.append('file', audio, fileName)
  if (!deep) {
    form.append('model', speechModel(config.model, deep, 'stt'))
    if (language) form.append('language', language)
  }
  return { url: appendApiPath(config.baseUrl, deep ? 'v1/tools/asr' : 'v1/audio/transcriptions', config.exactBaseUrl), form }
}

/** 流式 WAV 长度占位在落盘前修正。只改副本，支持子视图与带奇数字节填充的扩展块。 */
export function patchStreamingWavBytes(bytes: Uint8Array): Uint8Array {
  if (bytes.length < 44) return bytes
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (view.getUint32(0) !== 0x52494646 || view.getUint32(8) !== 0x57415645) return bytes
  const copy = new Uint8Array(bytes)
  const out = new DataView(copy.buffer)
  out.setUint32(4, copy.length - 8, true)
  for (let pos = 12; pos + 8 <= copy.length;) {
    if (view.getUint32(pos) === 0x64617461) {
      out.setUint32(pos + 4, copy.length - pos - 8, true)
      break
    }
    const size = view.getUint32(pos + 4, true)
    pos += 8 + size + size % 2
  }
  return copy
}
