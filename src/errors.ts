import type { LLMErrorCode } from './types'

/** 流式请求建连/首响应超时（45 秒） */
export const STREAM_CONNECT_TIMEOUT_MS = 45_000
/** 流式 SSE 单包空闲超时（90 秒，兼容深度思考模型长时间无 token 间隔） */
export const STREAM_IDLE_TIMEOUT_MS = 90_000
/** retry-after 响应头最大采信上限（60 秒），防止异常大值卡死会话 */
export const MAX_RETRY_AFTER_MS = 60_000

/**
 * 携带结构化错误码、HTTP 状态码与 retry-after 的统一 LLM 错误。
 *
 * 背景：纯字符串 Error 会丢失 429/503 的 retry-after 与 413 上下文超限语义，且容易把原始凭据或内部细节暴露给前端。
 * 设计意图：在错误源头完成分类与友好中文文案映射，保留 `status` / `retryAfterMs` 供重试与降级逻辑消费。
 * 关键约束：绝不在 `message` 或字段中包含 API Key 或完整 Authorization 头。
 */
export class LLMError extends Error {
  readonly code: LLMErrorCode
  readonly status?: number
  readonly retryAfterMs?: number
  readonly retryable: boolean

  constructor(options: {
    message: string
    code?: LLMErrorCode
    status?: number
    retryAfterMs?: number
    retryable?: boolean
    cause?: unknown
  }) {
    super(options.message, options.cause !== undefined ? { cause: options.cause } : undefined)
    this.name = 'LLMError'
    this.status = options.status
    this.retryAfterMs = options.retryAfterMs
    this.code = options.code ?? inferErrorCode(options.status, options.message)
    this.retryable = options.retryable ?? inferRetryable(this.code, this.status)
  }
}

export function isContextLengthError(err: unknown): boolean {
  if (err instanceof LLMError && (err.code === 'context_length' || err.status === 413)) return true
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase()
  return (
    msg.includes('context_length_exceeded')
    || msg.includes('prompt is too long')
    || msg.includes('maximum context length')
    || msg.includes('request too large')
    || msg.includes('request entity too large')
    || msg.includes('too many tokens')
    || msg.includes('context_window')
  )
}

function inferErrorCode(status?: number, message = ''): LLMErrorCode {
  if (isContextLengthError(message)) return 'context_length'
  if (status === 401 || status === 403) return 'auth'
  if (status === 408 || status === 504) return 'timeout'
  if (status === 413) return 'context_length'
  if (status === 429) return 'rate_limit'
  if (status === 400 || status === 404 || status === 422) return 'bad_request'
  if (status !== undefined && status >= 500) return 'server'
  return 'unknown'
}

function inferRetryable(code: LLMErrorCode, status?: number): boolean {
  if (code === 'rate_limit' || code === 'timeout' || code === 'network' || code === 'server') return true
  if (status === 408 || status === 429 || status === 529 || (status !== undefined && status >= 500)) return true
  return false
}

export function isAbortError(err: unknown): boolean {
  return err instanceof Error && err.name === 'AbortError'
}

export function isRetryableLLMError(err: unknown): boolean {
  if (isAbortError(err) || isContextLengthError(err)) return false
  if (err instanceof LLMError) return err.retryable
  if (err instanceof TypeError) return true // fetch 网络断连通常抛出 TypeError
  const name = err instanceof Error ? err.name : ''
  return name === 'TimeoutError'
}

/**
 * 解析 HTTP `retry-after` 响应头（兼容整数秒与 HTTP 日期），并限制最大采信上限。
 */
export function parseRetryAfterMs(response: Response): number | undefined {
  const raw = response.headers.get('retry-after')
  if (!raw) return undefined
  const asSeconds = Number(raw)
  if (Number.isFinite(asSeconds) && asSeconds > 0) {
    return Math.min(Math.round(asSeconds * 1000), MAX_RETRY_AFTER_MS)
  }
  const asDate = Date.parse(raw)
  if (Number.isFinite(asDate)) {
    const delta = asDate - Date.now()
    return delta > 0 ? Math.min(delta, MAX_RETRY_AFTER_MS) : undefined
  }
  return undefined
}

/**
 * 将未知错误归类为面向用户的脱敏中文错误描述（不暴露凭据、URL 密钥或内部栈）。
 */
export function classifyLLMError(err: unknown): {
  code: LLMErrorCode
  message: string
  status?: number
  retryable: boolean
} {
  if (isAbortError(err)) {
    return { code: 'aborted', message: '请求已取消', retryable: false }
  }
  if (err instanceof LLMError) {
    const friendlyByCode: Partial<Record<LLMErrorCode, string>> = {
      missing_key: '请先配置模型 API Key',
      auth: 'API Key 无效或没有权限',
      rate_limit: '模型请求过于频繁，请稍后重试',
      context_length: '输入内容超出模型上下文长度上限',
      timeout: '模型响应超时，请稍后重试',
      server: `模型服务暂时不可用${err.status ? `（HTTP ${err.status}）` : ''}`,
      network: '无法连接到模型服务，请检查网络或 Base URL',
    }
    return {
      code: err.code,
      message: friendlyByCode[err.code] ?? err.message,
      status: err.status,
      retryable: err.retryable,
    }
  }
  const name = err instanceof Error ? err.name : ''
  const rawMsg = err instanceof Error ? err.message : String(err)
  if (name === 'TimeoutError' || /timeout|timed out/i.test(rawMsg)) {
    return { code: 'timeout', message: '模型响应超时，请稍后重试', retryable: true }
  }
  if (isContextLengthError(rawMsg)) {
    return { code: 'context_length', message: '输入内容超出模型上下文长度上限', retryable: false }
  }
  if (err instanceof TypeError || /fetch failed|network|econnrefused|enotfound/i.test(rawMsg)) {
    return { code: 'network', message: '无法连接到模型服务，请检查网络或 Base URL', retryable: true }
  }
  return { code: 'unknown', message: '模型调用失败，请稍后重试', retryable: false }
}

/** 构造带 HTTP 状态码的 LLMError（保留脱敏截断后的上游错误摘要供诊断）。 */
export function createHttpLLMError(
  providerLabel: string,
  status: number,
  rawBody: string,
  retryAfterMs?: number,
): LLMError {
  const sanitized = rawBody
    .replace(/(?:sk|key|api[_-]?key|bearer)[=:\s]+[a-zA-Z0-9._-]{8,}/gi, '[REDACTED]')
    .trim()
    .slice(0, 300)
  const code = inferErrorCode(status, sanitized)
  const suffix = sanitized ? `: ${sanitized}` : ''
  return new LLMError({
    message: `${providerLabel} API error (${status})${suffix}`,
    code,
    status,
    retryAfterMs,
  })
}
