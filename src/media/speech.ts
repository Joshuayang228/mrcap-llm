import { buildSpeechRequest, buildTranscriptionRequest, patchStreamingWavBytes, trackSpeechUsage } from '../portable'
import { createHash } from 'node:crypto'
import { allowsKeylessConnection } from '../detection'
import { MediaGenerationError } from './image'
import type {
  SynthesizeSpeechConfig,
  SynthesizeSpeechInput,
  SynthesizeSpeechResult,
  TranscribeAudioConfig,
  TranscribeAudioInput,
  TranscribeAudioResult,
} from './types'

const DEFAULT_SPEECH_TIMEOUT_MS = 45_000

export { isDeepSeekMediaEndpoint } from '../portable'

export function patchStreamingWavHeader(buffer: Buffer): Buffer {
  const bytes = patchStreamingWavBytes(buffer)
  return bytes === buffer ? buffer : Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length)
}

export function buildTtsCacheKey(input: {
  text: string
  model: string
  voice: string
  format: 'wav' | 'mp3'
}): string {
  const normalized = `v2|${input.text.trim()}|${input.model}|${input.voice}|${input.format}`
  return createHash('sha256').update(normalized).digest('hex').slice(0, 24)
}

/**
 * 统一确定性 TTS 语音合成原语（自动适配 DeepSeek `/tools/tts` 与 OpenAI 兼容 `/v1/audio/speech`）。
 */
export async function synthesizeSpeech(
  config: SynthesizeSpeechConfig,
  input: SynthesizeSpeechInput,
): Promise<SynthesizeSpeechResult> {
  const text = input.text.trim()
  if (!text) throw new MediaGenerationError('配音文本不能为空。')
  if (!config.baseUrl?.trim()) throw new MediaGenerationError('请先配置 TTS 服务地址。')
  if (!config.apiKey?.trim() && !allowsKeylessConnection({ baseUrl: config.baseUrl, provider: config.provider })) {
    throw new MediaGenerationError('请先配置 TTS API Key。')
  }

  const { url: endpoint, format, voice, model: modelName, body } = buildSpeechRequest({
    ...config, voice: input.voice ?? config.voice, format: input.format ?? config.format,
  }, text)

  const fetchImpl = input.fetchImpl ?? fetch
  const bounded = AbortSignal.any([
    AbortSignal.timeout(config.timeoutMs ?? DEFAULT_SPEECH_TIMEOUT_MS),
    ...(input.signal ? [input.signal] : []),
  ])

  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (config.apiKey?.trim()) headers.Authorization = `Bearer ${config.apiKey.trim()}`

  return trackSpeechUsage(config, { kind: 'tts', text }, input, async () => {
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: bounded,
    })
    if (!res.ok) {
      throw new MediaGenerationError(`TTS 语音合成失败（HTTP ${res.status}）。`)
    }

    const rawBytes = Buffer.from(await res.arrayBuffer())
    if (!rawBytes.byteLength) {
      throw new MediaGenerationError('TTS 服务返回空音频数据。')
    }
    const bytes = format === 'wav' ? patchStreamingWavHeader(rawBytes) : rawBytes

    return {
      bytes,
      format,
      mimeType: format === 'wav' ? 'audio/wav' : 'audio/mpeg',
      cacheKey: buildTtsCacheKey({ text, model: modelName, voice, format }),
      voice,
    }
  })
}

/**
 * 统一确定性 STT 语音转写原语（自动适配 DeepSeek `/tools/asr` 与 OpenAI 兼容 `/v1/audio/transcriptions`）。
 */
export async function transcribeAudio(
  config: TranscribeAudioConfig,
  input: TranscribeAudioInput,
): Promise<TranscribeAudioResult> {
  if (!input.bytes || input.bytes.byteLength === 0) {
    throw new MediaGenerationError('未检测到有效录音数据。')
  }
  if (!config.baseUrl?.trim()) throw new MediaGenerationError('请先配置 STT 服务地址。')
  if (!config.apiKey?.trim() && !allowsKeylessConnection({ baseUrl: config.baseUrl, provider: config.provider })) {
    throw new MediaGenerationError('请先配置 STT API Key。')
  }

  const isWav = input.mimeType.includes('wav') || (input.fileName ?? '').endsWith('.wav')
  const fileName = isWav ? 'speech.wav' : (input.fileName || 'speech.webm')
  const audio = new Blob([new Uint8Array(input.bytes)], { type: isWav ? 'audio/wav' : (input.mimeType || 'audio/webm') })
  const { url: endpoint, form } = buildTranscriptionRequest(config, audio, fileName, input.language ?? config.language)

  const fetchImpl = input.fetchImpl ?? fetch
  const bounded = AbortSignal.any([
    AbortSignal.timeout(config.timeoutMs ?? DEFAULT_SPEECH_TIMEOUT_MS),
    ...(input.signal ? [input.signal] : []),
  ])

  const headers: Record<string, string> = {}
  if (config.apiKey?.trim()) headers.Authorization = `Bearer ${config.apiKey.trim()}`

  return trackSpeechUsage(config, { kind: 'stt', bytes: input.bytes.byteLength }, input, async () => {
    const res = await fetchImpl(endpoint, { method: 'POST', headers, body: form, signal: bounded })
    if (!res.ok) {
      throw new MediaGenerationError(`STT 语音识别失败（HTTP ${res.status}）。`)
    }
    const payload = (await res.json()) as { text?: string }
    const text = payload.text?.trim() ?? ''
    if (!text) {
      throw new MediaGenerationError('未能识别出有效语音内容。')
    }
    return { text }
  })
}
