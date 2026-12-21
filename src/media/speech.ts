import { createHash } from 'node:crypto'
import { allowsKeylessConnection, appendApiPath } from '../detection'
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

export function isDeepSeekMediaEndpoint(baseUrl: string): boolean {
  return baseUrl.toLowerCase().includes('deepseek.com')
}

/**
 * 修复流式 WAV 头部的 0xFFFFFFFF 占位长度（提纯自 SceneSpeak 对 DeepSeek `/v1/tools/tts` 的实战修复）。
 */
export function patchStreamingWavHeader(buffer: Buffer): Buffer {
  if (buffer.byteLength < 44) return buffer
  if (buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') {
    return buffer
  }
  const patched = Buffer.from(buffer)
  patched.writeUInt32LE(patched.byteLength - 8, 4)

  let offset = 12
  while (offset + 8 <= patched.byteLength) {
    const chunkId = patched.toString('ascii', offset, offset + 4)
    if (chunkId === 'data') {
      patched.writeUInt32LE(patched.byteLength - (offset + 8), offset + 4)
      break
    }
    const chunkSize = patched.readUInt32LE(offset + 4)
    if (chunkSize === 0xffffffff || offset + 8 + chunkSize > patched.byteLength) {
      break
    }
    offset += 8 + chunkSize + (chunkSize % 2)
  }
  return patched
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

  const useDeepSeek = isDeepSeekMediaEndpoint(config.baseUrl)
  const format: 'wav' | 'mp3' = useDeepSeek ? 'wav' : (input.format ?? config.format ?? 'mp3')
  const voice = useDeepSeek
    ? (input.voice ?? config.voice) === 'tide' ? 'tide' : 'stella'
    : (input.voice ?? config.voice ?? 'alloy')
  const modelName = useDeepSeek ? 'deepseek-tts' : (config.model || 'tts-1')

  const endpoint = useDeepSeek
    ? appendApiPath(config.baseUrl, 'v1/tools/tts')
    : appendApiPath(config.baseUrl, 'v1/audio/speech')
  const body = useDeepSeek
    ? { text, voice_id: voice, format: 'wav', filter_markdown: true }
    : { model: modelName, input: text, voice, response_format: format }

  const fetchImpl = input.fetchImpl ?? fetch
  const bounded = AbortSignal.any([
    AbortSignal.timeout(config.timeoutMs ?? DEFAULT_SPEECH_TIMEOUT_MS),
    ...(input.signal ? [input.signal] : []),
  ])

  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (config.apiKey?.trim()) headers.Authorization = `Bearer ${config.apiKey.trim()}`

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

  const useDeepSeek = isDeepSeekMediaEndpoint(config.baseUrl)
  const isWav = input.mimeType.includes('wav') || (input.fileName ?? '').endsWith('.wav')
  const fileName = isWav ? 'speech.wav' : (input.fileName || 'speech.webm')
  const form = new FormData()
  form.append(
    'file',
    new Blob([new Uint8Array(input.bytes)], { type: isWav ? 'audio/wav' : (input.mimeType || 'audio/webm') }),
    fileName,
  )

  if (!useDeepSeek) {
    form.append('model', config.model || 'whisper-1')
    const lang = input.language ?? config.language
    if (lang) form.append('language', lang)
  }

  const endpoint = useDeepSeek
    ? appendApiPath(config.baseUrl, 'v1/tools/asr')
    : appendApiPath(config.baseUrl, 'v1/audio/transcriptions')

  const fetchImpl = input.fetchImpl ?? fetch
  const bounded = AbortSignal.any([
    AbortSignal.timeout(config.timeoutMs ?? DEFAULT_SPEECH_TIMEOUT_MS),
    ...(input.signal ? [input.signal] : []),
  ])

  const headers: Record<string, string> = {}
  if (config.apiKey?.trim()) headers.Authorization = `Bearer ${config.apiKey.trim()}`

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
}
