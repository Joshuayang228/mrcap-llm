/**
 * Thinking / Reasoning 开关启发式与能力缓存键工具。
 *
 * 背景：DeepSeek / 智谱 / 百炼 / Kimi 等部分模型默认开启思考模式且 reasoning 与 content 共享 max_tokens，
 *       低延迟/结构化辅助任务若不显式关闭容易只吐思考或超时。
 * 设计意图：抽离纯函数启发式规则，不耦合任何宿主存储；宿主如需持久化探测结果，直接复用 `thinkingCapabilityKey`。
 */

export type ThinkingDisableSupport = 'supported' | 'unsupported' | 'unknown'

export interface ThinkingCapabilityEntry {
  thinkingDisable: ThinkingDisableSupport
  probedAt?: number
  note?: string
}

export const THINKING_DISABLE_BASE_URL_PATTERNS: readonly RegExp[] = [
  /deepseek\.com/i,
  /moonshot\.cn|moonshot\.ai/i,
  /bigmodel\.cn/i,
  /dashscope\.aliyuncs\.com/i,
]

export const THINKING_DISABLE_MODEL_MARKERS = ['deepseek', 'reasoner', 'r1', 'v4', 'qwq'] as const

export function normalizeBaseUrl(baseUrl: string): string {
  return (baseUrl || '').trim().replace(/\/+$/, '').toLowerCase()
}

export function thinkingCapabilityKey(baseUrl: string, model: string): string {
  return `${normalizeBaseUrl(baseUrl)}|${(model || '').trim().toLowerCase()}`
}

/**
 * 判断该端点/模型在辅助或低延迟场景下是否支持并适合传递 `thinking: { type: 'disabled' }`。
 */
export function prefersThinkingDisabledByHeuristic(baseUrl: string, model?: string): boolean {
  const base = normalizeBaseUrl(baseUrl)
  if (THINKING_DISABLE_BASE_URL_PATTERNS.some((pattern) => pattern.test(base))) return true
  const normalizedModel = (model || '').toLowerCase()
  if (
    normalizedModel.includes('deepseek')
    && (normalizedModel.includes('v4') || normalizedModel.includes('reasoner') || normalizedModel.includes('r1'))
  ) {
    return true
  }
  return false
}
