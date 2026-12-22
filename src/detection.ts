import type { LLMConfig, LLMProvider, ResolvedLLMProvider, ServiceVendor } from './types'

/** 只认官方主机。代理路径和模型名无法证明上游归属，账本也不应暴露地址。 */
export function detectServiceVendor(baseUrl: string): ServiceVendor {
  try {
    switch (new URL(baseUrl).hostname) {
      case 'api.deepseek.com': return 'DeepSeek'
      case 'api.openai.com': return 'OpenAI'
      case 'generativelanguage.googleapis.com': return 'Google'
      case 'api.anthropic.com': return 'Anthropic'
    }
  } catch { /* 未配置或无效地址也不影响错误上报 */ }
  return 'custom'
}

export const PROVIDER_DETECTION_RULES: ReadonlyArray<{ pattern: RegExp; provider: ResolvedLLMProvider }> = [
  // Anthropic 协议也可能由中转或编程套餐的路径指定（如 /anthropic/v1），不能只检查域名。
  { pattern: /anthropic\.com|claude\.ai|\/anthropic(?:\/|$)/i, provider: 'anthropic' },
  { pattern: /googleapis\.com|generativelanguage/i, provider: 'gemini' },
  { pattern: /openai\.com|deepseek\.com|api\.openai|together\.xyz|groq\.com|openrouter\.ai/i, provider: 'openai' },
]

export function detectProviderFromBaseUrl(baseUrl: string): ResolvedLLMProvider {
  for (const { pattern, provider } of PROVIDER_DETECTION_RULES) {
    if (pattern.test(baseUrl)) return provider
  }
  return 'openai'
}

export function detectProvider(config: Pick<LLMConfig, 'baseUrl' | 'provider'>): ResolvedLLMProvider {
  if (config.provider && config.provider !== 'auto') return config.provider
  return detectProviderFromBaseUrl(config.baseUrl)
}

/**
 * 将协议路径安全拼接到 Base URL。
 *
 * 背景：用户手填或预设中的 Base URL 有时已含版本前缀（`/v1`、`/v1beta`、`/api/v3`、`/api/paas/v4`），
 *       直接字符串拼接会导致 `/v1/v1/messages` 或 `/api/paas/v4/v1/models` 404。
 * 设计意图：当 Base URL 末尾已带版本段时，自动剥离 `path` 开头的 `v1/` 或 `v1beta/`，防止重复版本前缀。
 * 关键约束：保留 Base URL 原有前缀（如 `/compatible-mode/v1`、`/api/paas/v4`），不破坏中转站路径。
 */
export function appendApiPath(baseUrl: string, path: string, exactBaseUrl = false): string {
  const base = baseUrl.trim().replace(/\/+$/, '')
  const normalizedPath = path.replace(/^\/+/, '')
  if (exactBaseUrl) return base + '/' + normalizedPath.replace(/^v1(?:beta)?\//i, '')
  const basePath = (base.match(/^https?:\/\/[^/]+(\/.*)?$/i)?.[1] ?? '').replace(/\/+$/, '')

  if (/\/v\d+$/i.test(basePath) && /^v1\//i.test(normalizedPath)) {
    return `${base}/${normalizedPath.replace(/^v1\//i, '')}`
  }
  if (/\/v1beta$/i.test(basePath) && /^v1beta\//i.test(normalizedPath)) {
    return `${base}/${normalizedPath.replace(/^v1beta\//i, '')}`
  }
  return `${base}/${normalizedPath}`
}

type ConnectionIdentity = { baseUrl?: string; provider?: LLMProvider }

/**
 * 判断连接是否允许免 API Key（仅限本机回环 OpenAI 兼容服务，如 Ollama / LM Studio）。
 *
 * 背景：不能简单用 `baseUrl.includes('localhost')` 放行，否则 `https://localhost.evil.com` 会绕过鉴权检查。
 * 设计意图：严格解析 URL 协议、主机名与适配器，拒绝带 userinfo、局域网地址和非 OpenAI 协议的免密放行。
 */
export function allowsKeylessConnection(config: ConnectionIdentity): boolean {
  if (!config.baseUrl) return false
  try {
    const url = new URL(config.baseUrl)
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return false
    const local =
      url.hostname === 'localhost'
      || url.hostname === '[::1]'
      || /^127(?:\.\d{1,3}){3}$/.test(url.hostname)
    const provider = config.provider && config.provider !== 'auto'
      ? config.provider
      : detectProviderFromBaseUrl(config.baseUrl)
    return local && provider === 'openai'
  } catch {
    return false
  }
}

/**
 * 检查主配置或其备用模型链是否具备有效鉴权。
 * 发单次请求前应去掉 fallbackModels 重新校验当前目标连接。
 */
export function hasLLMAuthentication(
  config?: ConnectionIdentity & {
    apiKey?: string
    fallbackModels?: Array<ConnectionIdentity & { apiKey?: string }>
  },
): boolean {
  if (!config) return false
  const authenticated = (target: ConnectionIdentity & { apiKey?: string }) =>
    Boolean(target.apiKey?.trim() || allowsKeylessConnection(target))
  return authenticated(config) || Boolean(
    config.fallbackModels?.some((target) =>
      authenticated({
        baseUrl: target.baseUrl ?? config.baseUrl,
        provider: target.provider ?? config.provider,
        apiKey: target.apiKey ?? config.apiKey,
      }),
    ),
  )
}

/** 判断两个连接是否指向同一端点与同一适配器（用于判断编辑连接时能否沿用旧密钥）。 */
export function sameConnectionEndpoint(
  a: { baseUrl?: unknown; provider?: unknown },
  b: { baseUrl?: unknown; provider?: unknown },
): boolean {
  return (
    typeof a.baseUrl === 'string'
    && typeof b.baseUrl === 'string'
    && a.baseUrl.trim().replace(/\/+$/, '') === b.baseUrl.trim().replace(/\/+$/, '')
    && (a.provider || 'auto') === (b.provider || 'auto')
  )
}

/** 密钥脱敏展示（仅用于 UI 预览或日志摘要，绝不用于网络请求）。 */
export function maskSecret(secret: string): string {
  const trimmed = secret.trim()
  if (!trimmed) return ''
  if (trimmed.length <= 8) return '••••••••'
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`
}
