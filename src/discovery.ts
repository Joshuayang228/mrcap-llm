import { allowsKeylessConnection, appendApiPath, detectProvider, hasLLMAuthentication } from './detection'
import { classifyLLMError } from './errors'
import { chatComplete } from './stream'
import type {
  LLMConfig,
  LLMConnectionTestInput,
  LLMConnectionTestResult,
  LLMModelFetchInput,
  LLMModelFetchReason,
  LLMModelFetchResult,
  ModelCapability,
} from './types'

export const MODEL_FETCH_TIMEOUT_MS = 15_000
export const CONNECTION_TEST_TIMEOUT_MS = 25_000

export const CONNECTION_TEST_MESSAGES = [
  { role: 'system' as const, content: '你正在进行模型连接测试。请只回复“连接成功”，不要调用工具。' },
  { role: 'user' as const, content: '请回复：连接成功' },
]

export const MODEL_FETCH_MESSAGES = {
  missingKey: '请先填写 API Key',
  missingBaseUrl: '请先填写 Base URL',
  invalidBaseUrl: 'Base URL 格式不正确',
  unsupportedProtocol: 'Base URL 必须以 http:// 或 https:// 开头',
  unsupported: '这个连接暂不提供模型列表；请手动添加模型 ID。',
  auth: 'API Key 无效或没有权限',
  notFound: '这个地址不提供模型列表；请手动添加模型 ID。',
  timeout: '获取模型超时，请稍后重试；仍可手动添加模型 ID。',
  network: '无法连接模型服务，请检查网络和 Base URL；仍可手动添加模型 ID。',
  invalidResponse: '模型列表格式无法识别；请手动添加模型 ID。',
} as const

function normalizeBaseUrl(value: string): string {
  return value.trim().replace(/\/+$/, '')
}

/**
 * 校验一次性连接测试输入（纯函数，可用于前端或服务端前置校验）。
 */
export function validateConnectionTestInput(input: unknown):
  | { ok: true; value: LLMConnectionTestInput }
  | { ok: false; error: string } {
  if (!input || typeof input !== 'object') return { ok: false, error: '连接测试参数无效' }
  const raw = input as Partial<LLMConnectionTestInput>
  const apiKey = typeof raw.apiKey === 'string' ? raw.apiKey.trim() : ''
  const useStoredApiKey = raw.useStoredApiKey === true
  const connectionId = typeof raw.connectionId === 'string' ? raw.connectionId.trim() : ''
  const baseUrl = typeof raw.baseUrl === 'string' ? normalizeBaseUrl(raw.baseUrl) : ''
  const model = typeof raw.model === 'string' ? raw.model.trim() : ''

  if (raw.provider !== undefined && !['openai', 'anthropic', 'gemini', 'auto'].includes(raw.provider)) {
    return { ok: false, error: '请选择有效的连接适配器' }
  }
  if (!apiKey && !useStoredApiKey && !allowsKeylessConnection({ baseUrl, provider: raw.provider })) {
    return { ok: false, error: '请先填写 API Key' }
  }
  if (!baseUrl) return { ok: false, error: '请先填写 Base URL' }
  if (!model) return { ok: false, error: '请先填写模型名' }

  try {
    const url = new URL(baseUrl)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return { ok: false, error: 'Base URL 必须以 http:// 或 https:// 开头' }
    }
  } catch {
    return { ok: false, error: 'Base URL 格式不正确' }
  }

  return {
    ok: true,
    value: {
      ...(apiKey ? { apiKey } : {}),
      ...(useStoredApiKey ? { useStoredApiKey: true } : {}),
      ...(connectionId ? { connectionId } : {}),
      baseUrl,
      model,
      ...(raw.provider ? { provider: raw.provider } : {}),
    },
  }
}

/**
 * 校验拉取模型列表的输入参数。
 */
export function validateModelFetchInput(input: unknown):
  | { ok: true; value: LLMModelFetchInput }
  | { ok: false; error: string; reason: 'missing-key' | 'network' } {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: '模型获取参数无效', reason: 'network' }
  }
  const raw = input as Partial<LLMModelFetchInput>
  const apiKey = typeof raw.apiKey === 'string' ? raw.apiKey.trim() : ''
  const useStoredApiKey = raw.useStoredApiKey === true
  const connectionId = typeof raw.connectionId === 'string' ? raw.connectionId.trim() : ''
  const baseUrl = typeof raw.baseUrl === 'string' ? normalizeBaseUrl(raw.baseUrl) : ''
  const provider = raw.provider === 'openai' || raw.provider === 'anthropic' || raw.provider === 'gemini' || raw.provider === 'auto'
    ? raw.provider
    : undefined

  if (raw.provider !== undefined && !provider) {
    return { ok: false, error: '请选择有效的连接适配器', reason: 'network' }
  }
  if (!apiKey && !useStoredApiKey && !allowsKeylessConnection({ baseUrl, provider })) {
    return { ok: false, error: MODEL_FETCH_MESSAGES.missingKey, reason: 'missing-key' }
  }
  if (!baseUrl) return { ok: false, error: MODEL_FETCH_MESSAGES.missingBaseUrl, reason: 'network' }

  try {
    const url = new URL(baseUrl)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return { ok: false, error: MODEL_FETCH_MESSAGES.unsupportedProtocol, reason: 'network' }
    }
  } catch {
    return { ok: false, error: MODEL_FETCH_MESSAGES.invalidBaseUrl, reason: 'network' }
  }

  return {
    ok: true,
    value: {
      ...(apiKey ? { apiKey } : {}),
      ...(useStoredApiKey ? { useStoredApiKey: true } : {}),
      ...(connectionId ? { connectionId } : {}),
      ...(provider ? { provider } : {}),
      baseUrl,
    },
  }
}

/** 解析三协议模型清单响应（兼容 OpenAI `data[].id`、Anthropic `data[].id` 与 Gemini `models[].name`）。 */
export function parseRemoteModelList(payload: unknown): string[] {
  if (!payload || typeof payload !== 'object') return []
  const raw = payload as Record<string, unknown>
  const source = Array.isArray(raw.data) ? raw.data : Array.isArray(raw.models) ? raw.models : []
  const seen = new Set<string>()
  const models: string[] = []
  for (const item of source) {
    const rawId = typeof item === 'string'
      ? item
      : item && typeof item === 'object'
        ? String(
          (item as Record<string, unknown>).id
          ?? (item as Record<string, unknown>).model
          ?? (item as Record<string, unknown>).name
          ?? '',
        )
        : ''
    const id = rawId.replace(/^models\//, '').trim()
    if (!id || seen.has(id)) continue
    seen.add(id)
    models.push(id)
  }
  return models
}

function positiveNumber(value: unknown): number | undefined {
  const num = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : undefined
}

/** 从供应商模型清单中提取模型能力提示（上下文窗口与最大输出上限）。 */
export function parseRemoteModelCapabilities(payload: unknown): Record<string, ModelCapability> {
  if (!payload || typeof payload !== 'object') return {}
  const raw = payload as Record<string, unknown>
  const source = Array.isArray(raw.data) ? raw.data : Array.isArray(raw.models) ? raw.models : []
  const result: Record<string, ModelCapability> = {}
  for (const item of source) {
    if (!item || typeof item !== 'object') continue
    const value = item as Record<string, unknown>
    const id = String(value.id ?? value.model ?? value.name ?? '').replace(/^models\//, '').trim()
    if (!id) continue
    const contextWindow = positiveNumber(
      value.contextWindow ?? value.context_window ?? value.context_length ?? value.max_input_tokens ?? value.inputTokenLimit,
    )
    const maxOutputTokens = positiveNumber(
      value.maxOutputTokens ?? value.max_output_tokens ?? value.max_tokens ?? value.maxTokens ?? value.outputTokenLimit,
    )
    if (contextWindow !== undefined || maxOutputTokens !== undefined) {
      result[id] = { contextWindow, maxOutputTokens }
    }
  }
  return result
}

function classifyHttpStatus(status: number): { error: string; reason: LLMModelFetchReason; retryable: boolean } {
  if (status === 401 || status === 403) return { error: MODEL_FETCH_MESSAGES.auth, reason: 'auth', retryable: true }
  if (status === 404 || status === 405) return { error: MODEL_FETCH_MESSAGES.notFound, reason: 'not-found', retryable: false }
  if (status === 429) return { error: '获取模型列表过于频繁（HTTP 429），请稍后重试。', reason: 'rate-limit', retryable: true }
  if (status >= 500) return { error: `模型服务暂时不可用（HTTP ${status}）。`, reason: 'server', retryable: true }
  return { error: `获取模型列表失败（HTTP ${status}）。`, reason: 'http', retryable: status === 408 }
}

/**
 * 拉取当前连接下的可用模型清单（支持 OpenAI Compatible / Anthropic / Gemini 三协议）。
 */
export async function listModels(
  config: Pick<LLMConfig, 'baseUrl' | 'apiKey' | 'provider' | 'exactBaseUrl'>,
  options?: { anthropicBearer?: boolean; fetchImpl?: typeof fetch; timeoutMs?: number; signal?: AbortSignal },
): Promise<LLMModelFetchResult> {
  if (!config.baseUrl.trim()) {
    return { ok: false, error: MODEL_FETCH_MESSAGES.missingBaseUrl, reason: 'network', retryable: false }
  }
  if (!hasLLMAuthentication(config)) {
    return { ok: false, error: MODEL_FETCH_MESSAGES.missingKey, reason: 'missing-key', retryable: false }
  }

  const provider = detectProvider(config)
  let url: string
  let headers: Record<string, string>

  if (provider === 'gemini') {
    url = appendApiPath(config.baseUrl, 'v1beta/models', config.exactBaseUrl)
    headers = {
      'x-goog-api-key': config.apiKey,
    }
  } else if (provider === 'anthropic') {
    url = appendApiPath(config.baseUrl, 'v1/models', config.exactBaseUrl)
    headers = {
      ...(options?.anthropicBearer ? { Authorization: `Bearer ${config.apiKey}` } : {}),
      'x-api-key': config.apiKey,
      'anthropic-version': '2023-06-01',
    }
  } else {
    url = appendApiPath(config.baseUrl, 'v1/models', config.exactBaseUrl)
    headers = {
      ...(config.apiKey.trim() ? { Authorization: `Bearer ${config.apiKey}` } : {}),
    }
  }

  const timeoutMs = options?.timeoutMs ?? MODEL_FETCH_TIMEOUT_MS
  const fetchImpl = options?.fetchImpl ?? fetch
  const timeoutSignal = AbortSignal.timeout(timeoutMs)
  const combinedSignal = options?.signal ? AbortSignal.any([options.signal, timeoutSignal]) : timeoutSignal

  try {
    options?.signal?.throwIfAborted()
    const response = await fetchImpl(url, { method: 'GET', headers, signal: combinedSignal })
    if (!response.ok) {
      return { ok: false, ...classifyHttpStatus(response.status) }
    }
    let payload: unknown
    try {
      payload = await response.json()
    } catch {
      return { ok: false, error: MODEL_FETCH_MESSAGES.invalidResponse, reason: 'invalid-response', retryable: false }
    }
    const models = parseRemoteModelList(payload)
    const capabilities = parseRemoteModelCapabilities(payload)
    return { ok: true, models, capabilities }
  } catch (err) {
    const name = err instanceof Error ? err.name : ''
    const message = err instanceof Error ? err.message : String(err)
    if (name === 'TimeoutError' || name === 'AbortError' || /timeout|timed out|aborted/i.test(message)) {
      return { ok: false, error: MODEL_FETCH_MESSAGES.timeout, reason: 'timeout', retryable: true }
    }
    return { ok: false, error: MODEL_FETCH_MESSAGES.network, reason: 'network', retryable: true }
  }
}

/**
 * 一键执行模型连接测试（返回脱敏结果与耗时，绝不抛出未捕获异常）。
 */
export async function testConnection(
  config: LLMConfig,
  options?: { fetchImpl?: typeof fetch; timeoutMs?: number; signal?: AbortSignal },
): Promise<LLMConnectionTestResult> {
  const startedAt = Date.now()
  const validated = validateConnectionTestInput(config)
  if (!validated.ok) {
    return {
      ok: false,
      error: validated.error,
      code: validated.error.includes('API Key') ? 'missing_key' : 'bad_request',
      latencyMs: 0,
    }
  }

  const provider = detectProvider(config)
  try {
    const reply = await chatComplete({
      config: { ...config, maxTokens: config.maxTokens ?? 32, temperature: 0 },
      messages: CONNECTION_TEST_MESSAGES,
      timeoutMs: options?.timeoutMs ?? CONNECTION_TEST_TIMEOUT_MS,
      retry: false,
      fetchImpl: options?.fetchImpl,
      signal: options?.signal,
      caller: 'connection-test',
    })
    return {
      ok: true,
      latencyMs: Math.max(0, Date.now() - startedAt),
      provider,
      model: config.model,
      reply,
    }
  } catch (err) {
    const classified = classifyLLMError(err)
    return {
      ok: false,
      error: classified.message,
      code: classified.code,
      ...(classified.status !== undefined ? { status: classified.status } : {}),
      latencyMs: Math.max(0, Date.now() - startedAt),
    }
  }
}
