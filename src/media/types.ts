import type { LLMProvider } from '../types'
import type { SpeechProtocol, SpeechUsageOptions } from '../portable'

export type ImageAspectRatio = '1:1' | '3:4' | '4:3' | '16:9' | '9:16'
export type SupportedImageMime = 'image/png' | 'image/jpeg' | 'image/webp'

export interface GeneratedImageBytes {
  bytes: Buffer
  mimeType: SupportedImageMime
}

export interface MediaConnectionConfig {
  provider?: LLMProvider
  /** 已配置完整前缀的代理不再自动追加 v1 或 v1beta。 */
  exactBaseUrl?: boolean
  baseUrl: string
  apiKey?: string
  model: string
  timeoutMs?: number
}

export interface GenerateImageOptions {
  /** 可选参考垫图（最多 9 张，单张不超过 4MB）；Gemini 附 inlineData，OpenAI 走 /images/edits 并在不支持时自动降级纯文生图。 */
  referenceImages?: ReadonlyArray<GeneratedImageBytes>
  aspectRatio?: ImageAspectRatio
  signal?: AbortSignal
  fetchImpl?: typeof fetch
}

export interface SynthesizeSpeechConfig extends MediaConnectionConfig {
  speechProtocol?: SpeechProtocol
  voice?: string
  format?: 'mp3' | 'wav'
}

export interface SynthesizeSpeechInput extends SpeechUsageOptions {
  text: string
  voice?: string
  format?: 'mp3' | 'wav'
  signal?: AbortSignal
  fetchImpl?: typeof fetch
}

export interface SynthesizeSpeechResult {
  bytes: Buffer
  format: 'mp3' | 'wav'
  mimeType: 'audio/mpeg' | 'audio/wav'
  cacheKey: string
  voice: string
}

export interface TranscribeAudioConfig extends MediaConnectionConfig {
  speechProtocol?: SpeechProtocol
  language?: string
}

export interface TranscribeAudioInput extends SpeechUsageOptions {
  bytes: Buffer
  mimeType: string
  fileName?: string
  language?: string
  signal?: AbortSignal
  fetchImpl?: typeof fetch
}

export interface TranscribeAudioResult {
  text: string
}
