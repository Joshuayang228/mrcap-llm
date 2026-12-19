import type { FallbackModelConfig, LLMConfig } from './types'

/**
 * 顺序 Failover 的纯配置策略与字段继承。
 *
 * 背景：主模型在尚未输出内容前不可用时，按用户声明顺序切换备用模型，同时防止 fallbackModels 递归嵌套。
 * 关键约束：仅在 modelOutputStarted === false 且非 413/AbortError 时允许切换，禁止拼接两段模型输出。
 */
export const SEQUENTIAL_FAILOVER_POLICY = {
  mode: 'sequential',
  primaryFirst: true,
  overrideFields: ['model', 'baseUrl', 'apiKey', 'provider'],
  inheritedFields: ['temperature', 'topP', 'maxTokens', 'connectTimeoutMs', 'idleTimeoutMs'],
  optionalOverrideFields: ['thinking'],
  stopOnAbort: true,
  stopOnContextLength: true,
  stopAfterModelOutput: true,
  recursiveFallbackDisabled: true,
} as const

export function buildFallbackConfig(
  primary: LLMConfig,
  fallback: FallbackModelConfig,
): LLMConfig {
  return {
    ...primary,
    model: fallback.model,
    baseUrl: fallback.baseUrl ?? primary.baseUrl,
    apiKey: fallback.apiKey ?? primary.apiKey,
    provider: fallback.provider ?? primary.provider,
    ...('thinking' in fallback ? { thinking: fallback.thinking } : {}),
    fallbackModels: undefined,
  }
}
