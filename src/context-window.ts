/**
 * 模型有效上下文窗口的保守启发式（扣除输出预留，供摘要/压缩预算使用）。
 *
 * 背景：各厂商具体型号窗口频繁迭代，硬编码型号表极易过时；仅登记跨代际稳定的家族并在未知时保守回退 120K。
 * 关键约束：返回值已扣除 8K 输出预留并保底 16K，不是厂商宣传的原始窗口上限。
 */

export const DEFAULT_MAX_CONTEXT_TOKENS = 120_000
export const OUTPUT_RESERVE_TOKENS = 8_000
export const MIN_EFFECTIVE_CONTEXT_TOKENS = 16_000

export const MODEL_CONTEXT_WINDOWS: ReadonlyArray<{ prefix: string; window: number }> = [
  { prefix: 'claude-', window: 200_000 },
  { prefix: 'gemini-', window: 1_000_000 },
]

export function getEffectiveContextWindow(model?: string, configuredWindow?: number): number {
  if (configuredWindow !== undefined && Number.isFinite(configuredWindow) && configuredWindow > 0) {
    return Math.max(Math.floor(configuredWindow) - OUTPUT_RESERVE_TOKENS, MIN_EFFECTIVE_CONTEXT_TOKENS)
  }
  if (!model) return DEFAULT_MAX_CONTEXT_TOKENS
  const normalized = model.toLowerCase()
  for (const { prefix, window } of MODEL_CONTEXT_WINDOWS) {
    if (normalized.includes(prefix)) {
      return Math.max(window - OUTPUT_RESERVE_TOKENS, MIN_EFFECTIVE_CONTEXT_TOKENS)
    }
  }
  return DEFAULT_MAX_CONTEXT_TOKENS
}
