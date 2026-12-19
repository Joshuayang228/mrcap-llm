import type { ChatMessage, LLMConfig } from './types'

/**
 * Vision 乐观探测与进程内自动去图降级。
 *
 * 背景：大量 OpenAI 兼容端点对 image_url 支持不统一，首次带图失败时需自动降级为文件名占位重试。
 * 关键约束：仅缓存进程内 `baseUrl::model` 拒绝状态，不写入凭据，也不持久化到磁盘。
 */

export const VISION_RELATED_ERROR_MARKERS = [
  'image_url',
  'unknown variant',
  'invalid content type',
  'does not support image',
  'multimodal',
  'vision',
] as const

const visionDenyCache = new Set<string>()

function getVisionCacheKey(config: Pick<LLMConfig, 'baseUrl' | 'model'>): string {
  return `${config.baseUrl.trim().replace(/\/+$/, '').toLowerCase()}::${config.model.trim().toLowerCase()}`
}

export function isVisionDenied(config: Pick<LLMConfig, 'baseUrl' | 'model'>): boolean {
  return visionDenyCache.has(getVisionCacheKey(config))
}

export function markVisionDenied(config: Pick<LLMConfig, 'baseUrl' | 'model'>): void {
  visionDenyCache.add(getVisionCacheKey(config))
}

export function clearVisionDenyCache(): void {
  visionDenyCache.clear()
}

export function isVisionRelatedError(errorText: string): boolean {
  const lower = errorText.toLowerCase()
  return VISION_RELATED_ERROR_MARKERS.some((marker) => lower.includes(marker))
}

export function hasImages(messages: readonly ChatMessage[]): boolean {
  return messages.some((message) => Boolean(message.images && message.images.length > 0))
}
