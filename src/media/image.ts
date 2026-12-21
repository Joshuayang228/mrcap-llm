import { allowsKeylessConnection, appendApiPath, detectProvider } from '../detection'
import type { GeneratedImageBytes, GenerateImageOptions, ImageAspectRatio, MediaConnectionConfig } from './types'

export const MAX_GENERATED_IMAGE_BYTES = 8 * 1024 * 1024
export const MAX_IMAGE_REFERENCE_COUNT = 9
const DEFAULT_IMAGE_TIMEOUT_MS = 180_000

export class MediaGenerationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'MediaGenerationError'
  }
}

/**
 * 进程级 OpenAI `/images/edits` 能力熔断缓存（提纯自 OpenMigo 生产实践）。
 * 仅在明确返回 404/405/501 或 unsupported 文本时缓存 `${origin}|${model}` 并平滑降级纯文生图；
 * 绝不缓存 401/403/429/5xx，也不在超时后静默重试（防止重复计费）。
 */
const unsupportedOpenAIEditEndpoints = new Set<string>()

export function resetImageEditCapabilityCache(): void {
  unsupportedOpenAIEditEndpoints.clear()
}

function invalidImageResult(): never {
  throw new MediaGenerationError('生成服务未返回有效图片，请检查模型是否支持生图。')
}

function asRecord(val: unknown): Record<string, unknown> {
  return val !== null && typeof val === 'object' && !Array.isArray(val) ? (val as Record<string, unknown>) : {}
}

/**
 * 基于文件头魔数校验光栅图片（PNG / JPEG / WEBP，且严格有界 ≤ 8MB），防止错误 HTML/文本伪装图片。
 */
export function inspectImageBytes(bytes: Buffer): GeneratedImageBytes {
  if (!bytes.length || bytes.length > MAX_GENERATED_IMAGE_BYTES) invalidImageResult()
  if (bytes.length >= 24 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    return { bytes, mimeType: 'image/png' }
  }
  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { bytes, mimeType: 'image/jpeg' }
  }
  if (bytes.length >= 16 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') {
    return { bytes, mimeType: 'image/webp' }
  }
  return invalidImageResult()
}

function decodeBase64Image(value: unknown): GeneratedImageBytes {
  if (typeof value !== 'string' || !value || value.length > Math.ceil(MAX_GENERATED_IMAGE_BYTES / 3) * 4 + 4) {
    invalidImageResult()
  }
  const bytes = Buffer.from(value, 'base64')
  return inspectImageBytes(bytes)
}

function mapAspectRatioToOpenAISize(aspectRatio?: ImageAspectRatio): string | undefined {
  if (aspectRatio === '16:9' || aspectRatio === '4:3') return '1536x1024'
  if (aspectRatio === '3:4' || aspectRatio === '9:16') return '1024x1536'
  if (aspectRatio === '1:1') return '1024x1024'
  return undefined
}

function buildOpenAIEditMultipart(
  model: string,
  prompt: string,
  refs: ReadonlyArray<GeneratedImageBytes>,
  fieldName: 'image' | 'image[]',
  size?: string,
): { contentType: string; body: Buffer } {
  const boundary = `----MrcapImgEdit${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
  const chunks: Buffer[] = []
  const pushField = (name: string, value: string): void => {
    chunks.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`, 'utf8'))
  }
  pushField('model', model)
  pushField('prompt', prompt)
  pushField('n', '1')
  if (size) pushField('size', size)
  refs.forEach((img, index) => {
    const ext = img.mimeType === 'image/jpeg' ? 'jpg' : img.mimeType === 'image/webp' ? 'webp' : 'png'
    chunks.push(Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="${fieldName}"; filename="ref${index + 1}.${ext}"\r\nContent-Type: ${img.mimeType}\r\n\r\n`,
      'utf8',
    ))
    chunks.push(img.bytes)
    chunks.push(Buffer.from('\r\n', 'utf8'))
  })
  chunks.push(Buffer.from(`--${boundary}--\r\n`, 'utf8'))
  return {
    contentType: `multipart/form-data; boundary=${boundary}`,
    body: Buffer.concat(chunks),
  }
}

/**
 * 统一生图原语（适配 OpenAI Images / Edits 垫图降级与 Gemini inlineData 协议）。
 */
export async function generateImage(
  config: MediaConnectionConfig,
  prompt: string,
  options: GenerateImageOptions = {},
): Promise<GeneratedImageBytes> {
  const trimmedPrompt = prompt.trim()
  if (!trimmedPrompt) throw new MediaGenerationError('生图提示词不能为空。')
  if (!config.baseUrl?.trim() || !config.model?.trim()) {
    throw new MediaGenerationError('请先配置生图服务地址与模型名。')
  }

  const provider = detectProvider({ baseUrl: config.baseUrl, provider: config.provider })
  if (provider !== 'openai' && provider !== 'gemini') {
    throw new MediaGenerationError('当前连接协议不支持生图，请选择 OpenAI 兼容或 Gemini 连接。')
  }

  const base = new URL(config.baseUrl)
  if (!config.apiKey?.trim() && !allowsKeylessConnection({ baseUrl: config.baseUrl, provider: config.provider })) {
    throw new MediaGenerationError('请先为生图连接配置 API Key。')
  }

  const fetchImpl = options.fetchImpl ?? fetch
  const timeoutMs = config.timeoutMs ?? DEFAULT_IMAGE_TIMEOUT_MS
  const bounded = AbortSignal.any([AbortSignal.timeout(timeoutMs), ...(options.signal ? [options.signal] : [])])
  const validRefs = (options.referenceImages ?? [])
    .filter((img) => Buffer.isBuffer(img.bytes) && img.bytes.length > 0 && img.bytes.length <= 4 * 1024 * 1024)
    .slice(0, MAX_IMAGE_REFERENCE_COUNT)
  const openaiSize = mapAspectRatioToOpenAISize(options.aspectRatio)

  try {
    let response: Response

    if (provider === 'gemini') {
      const url = appendApiPath(base.href, `v1beta/models/${encodeURIComponent(config.model)}:generateContent`)
      const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' }
      if (config.apiKey?.trim()) headers['x-goog-api-key'] = config.apiKey.trim()
      const refParts = validRefs.map((img) => ({
        inlineData: { mimeType: img.mimeType, data: img.bytes.toString('base64') },
      }))
      const body = {
        contents: [{ role: 'user', parts: [...refParts, { text: trimmedPrompt }] }],
        generationConfig: {
          responseModalities: ['IMAGE'],
          ...(options.aspectRatio ? { imageConfig: { aspectRatio: options.aspectRatio } } : {}),
        },
      }
      response = await fetchImpl(url, { method: 'POST', headers, body: JSON.stringify(body), signal: bounded })
    } else {
      const editCacheKey = `${base.origin}|${config.model}`
      const shouldTryEdit = validRefs.length > 0 && !unsupportedOpenAIEditEndpoints.has(editCacheKey)
      const jsonHeaders: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' }
      const authHeaders: Record<string, string> = { Accept: 'application/json' }
      if (config.apiKey?.trim()) {
        jsonHeaders.Authorization = `Bearer ${config.apiKey.trim()}`
        authHeaders.Authorization = `Bearer ${config.apiKey.trim()}`
      }
      const generationsUrl = appendApiPath(base.href, 'v1/images/generations')
      const generationsBody = JSON.stringify({
        model: config.model,
        prompt: trimmedPrompt,
        n: 1,
        ...(openaiSize ? { size: openaiSize } : {}),
      })

      if (shouldTryEdit) {
        const editsUrl = appendApiPath(base.href, 'v1/images/edits')
        const firstPayload = buildOpenAIEditMultipart(config.model, trimmedPrompt, validRefs, 'image', openaiSize)
        response = await fetchImpl(editsUrl, {
          method: 'POST',
          headers: { ...authHeaders, 'Content-Type': firstPayload.contentType },
          body: firstPayload.body as unknown as BodyInit,
          signal: bounded,
        })
        if (!response.ok && (response.status === 404 || response.status === 405 || response.status === 501)) {
          unsupportedOpenAIEditEndpoints.add(editCacheKey)
          response = await fetchImpl(generationsUrl, { method: 'POST', headers: jsonHeaders, body: generationsBody, signal: bounded })
        } else if (!response.ok && (response.status === 400 || response.status === 422)) {
          const errText = await response.text().catch(() => '')
          if (/not.?support|unsupport|unknown.?endpoint/i.test(errText)) {
            unsupportedOpenAIEditEndpoints.add(editCacheKey)
            response = await fetchImpl(generationsUrl, { method: 'POST', headers: jsonHeaders, body: generationsBody, signal: bounded })
          } else {
            const retryRefs = validRefs.length > 3 ? validRefs.slice(0, 3) : validRefs
            const retryPayload = buildOpenAIEditMultipart(config.model, trimmedPrompt, retryRefs, 'image[]', openaiSize)
            response = await fetchImpl(editsUrl, {
              method: 'POST',
              headers: { ...authHeaders, 'Content-Type': retryPayload.contentType },
              body: retryPayload.body as unknown as BodyInit,
              signal: bounded,
            })
          }
        }
      } else {
        response = await fetchImpl(generationsUrl, { method: 'POST', headers: jsonHeaders, body: generationsBody, signal: bounded })
      }
    }

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new MediaGenerationError('生图服务拒绝认证，请检查 API Key 与模型权限。')
      }
      if (response.status === 429) {
        throw new MediaGenerationError('生图服务触发限流或额度不足，请稍后重试。')
      }
      throw new MediaGenerationError(`生图请求失败（HTTP ${response.status}）；为避免重复计费未自动重试。`)
    }

    const payload = asRecord(await response.json())
    if (provider === 'gemini') {
      const candidates = payload.candidates
      if (!Array.isArray(candidates) || candidates.length === 0) invalidImageResult()
      const parts = asRecord(asRecord(candidates[0]).content).parts
      if (!Array.isArray(parts)) invalidImageResult()
      const imagePart = parts.map((p) => asRecord(p).inlineData).find((v) => v !== undefined)
      if (!imagePart) invalidImageResult()
      const imgRec = asRecord(imagePart)
      return decodeBase64Image(imgRec.data)
    }

    if (!Array.isArray(payload.data) || payload.data.length === 0) invalidImageResult()
    const item = asRecord(payload.data[0])
    if (item.b64_json !== undefined) return decodeBase64Image(item.b64_json)
    if (typeof item.url !== 'string') invalidImageResult()

    // 外部下载链接绝不携带上游服务 API Key
    const download = await fetchImpl(item.url, { headers: { Accept: 'image/png,image/jpeg,image/webp' }, signal: bounded })
    if (!download.ok) {
      throw new MediaGenerationError('图片已生成但下载失败，请检查服务端记录避免重复计费。')
    }
    return inspectImageBytes(Buffer.from(await download.arrayBuffer()))
  } catch (err) {
    if (err instanceof MediaGenerationError) throw err
    if (options.signal?.aborted) throw new MediaGenerationError('已取消生图；服务端可能仍在处理。')
    if (bounded.aborted) throw new MediaGenerationError('生图等待超时，请先核查服务端记录再决定是否重试。')
    throw new MediaGenerationError('无法完成生图请求，请检查服务地址、网络或返回格式。')
  }
}
