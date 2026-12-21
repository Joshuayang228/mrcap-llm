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

function normalizeDeclaredImageMime(raw: unknown): GeneratedImageBytes['mimeType'] | null {
  if (typeof raw !== 'string') return null
  const lower = raw.trim().toLowerCase()
  if (lower === 'image/png') return 'image/png'
  if (lower === 'image/jpeg' || lower === 'image/jpg') return 'image/jpeg'
  if (lower === 'image/webp') return 'image/webp'
  return null
}

function decodeBase64Image(value: unknown, expectedMimeType?: GeneratedImageBytes['mimeType']): GeneratedImageBytes {
  if (typeof value !== 'string') invalidImageResult()
  const compact = value.replace(/\s+/g, '')
  if (
    !compact ||
    compact.length % 4 !== 0 ||
    compact.length > Math.ceil(MAX_GENERATED_IMAGE_BYTES / 3) * 4 + 4 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(compact)
  ) {
    invalidImageResult()
  }
  const bytes = Buffer.from(compact, 'base64')
  const inspected = inspectImageBytes(bytes)
  if (expectedMimeType && inspected.mimeType !== expectedMimeType) {
    invalidImageResult()
  }
  return inspected
}

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, '').toLowerCase()
  if (!host) return true
  if (host === 'localhost' || host.endsWith('.localhost') || host === '::1' || host === '::') return true

  // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1 / ::ffff:7f00:1)
  if (host.startsWith('::ffff:')) {
    const tail = host.slice('::ffff:'.length)
    if (tail.includes('.')) return isPrivateOrLoopbackHost(tail)
    const hexParts = tail.split(':')
    if (hexParts.length === 2) {
      const hi = Number.parseInt(hexParts[0] || '', 16)
      const lo = Number.parseInt(hexParts[1] || '', 16)
      if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
        const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`
        return isPrivateOrLoopbackHost(ipv4)
      }
    }
    return true
  }

  // IPv6 ULA (fc00::/7) 与链路本地 (fe80::/10)
  if (host.includes(':')) {
    return /^(fc|fd|fe[89ab])/.test(host)
  }

  // IPv4 字面量检查（拒绝环回、未指定、链路本地/云元数据、RFC1918 与 CGNAT）
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host)
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])]
    if (a === 0 || a === 10 || a === 127) return true
    if (a === 169 && b === 254) return true
    if (a === 172 && b >= 16 && b <= 31) return true
    if (a === 192 && b === 168) return true
    if (a === 100 && b >= 64 && b <= 127) return true
  }

  return false
}

/**
 * 校验模型返回的外部图片下载 URL，防止恶意中转把请求引导到内网/环回/云元数据地址（SSRF）。
 * 允许同源地址（适配本地自建生图服务）；跨源下载强制 HTTPS 且拦截内网 IP 字面量与凭据段。
 */
function assertSafeExternalDownloadUrl(rawUrl: string, baseOrigin: string): string {
  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    throw new MediaGenerationError('生图服务返回了非法的图片下载链接。')
  }
  if (parsed.username || parsed.password) {
    throw new MediaGenerationError('生图下载链接不允许包含认证信息。')
  }
  const sameOrigin = parsed.origin === baseOrigin
  if (!sameOrigin) {
    if (parsed.protocol !== 'https:') {
      throw new MediaGenerationError('外部图片下载链接必须使用 HTTPS 协议。')
    }
    if (isPrivateOrLoopbackHost(parsed.hostname)) {
      throw new MediaGenerationError('已拦截指向本地或内网地址的图片下载链接。')
    }
  } else if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new MediaGenerationError('生图下载链接协议不受支持。')
  }
  return parsed.href
}

/**
 * 有界流式读取响应体，先检查 Content-Length 并在逐块累加时强制不超过 maxBytes，防超大响应 OOM。
 */
async function readResponseBytesBounded(response: Response, maxBytes: number): Promise<Buffer> {
  const declaredLen = Number(response.headers.get('content-length'))
  if (Number.isFinite(declaredLen) && declaredLen > maxBytes) {
    throw new MediaGenerationError('生成的图片体积超出安全上限（8MB）。')
  }
  if (!response.body) {
    const buf = Buffer.from(await response.arrayBuffer())
    if (buf.byteLength > maxBytes) {
      throw new MediaGenerationError('生成的图片体积超出安全上限（8MB）。')
    }
    return buf
  }
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (!value) continue
      total += value.byteLength
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined)
        throw new MediaGenerationError('生成的图片体积超出安全上限（8MB）。')
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  return Buffer.concat(chunks, total)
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

  let base: URL
  try {
    base = new URL(config.baseUrl)
  } catch {
    throw new MediaGenerationError('生图服务地址格式无效，请输入完整的 http/https 地址。')
  }
  if (
    (base.protocol !== 'http:' && base.protocol !== 'https:') ||
    base.search ||
    base.hash ||
    base.username ||
    base.password
  ) {
    throw new MediaGenerationError('生图服务地址不允许包含查询参数、片段或内嵌凭据。')
  }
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
        } else if (!response.ok && (response.status === 400 || response.status === 413 || response.status === 422)) {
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
            if (!response.ok && (response.status === 404 || response.status === 405 || response.status === 501)) {
              unsupportedOpenAIEditEndpoints.add(editCacheKey)
              response = await fetchImpl(generationsUrl, { method: 'POST', headers: jsonHeaders, body: generationsBody, signal: bounded })
            } else if (!response.ok && (response.status === 400 || response.status === 422)) {
              const retryErr = await response.text().catch(() => '')
              if (/not.?support|unsupport|unknown.?endpoint/i.test(retryErr)) {
                unsupportedOpenAIEditEndpoints.add(editCacheKey)
                response = await fetchImpl(generationsUrl, { method: 'POST', headers: jsonHeaders, body: generationsBody, signal: bounded })
              }
            }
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
      const declaredMime = normalizeDeclaredImageMime(imgRec.mimeType)
      if (imgRec.mimeType !== undefined && !declaredMime) invalidImageResult()
      return decodeBase64Image(imgRec.data, declaredMime ?? undefined)
    }

    if (!Array.isArray(payload.data) || payload.data.length === 0) invalidImageResult()
    const item = asRecord(payload.data[0])
    if (item.b64_json !== undefined) return decodeBase64Image(item.b64_json)
    if (typeof item.url !== 'string') invalidImageResult()

    // 外部下载链接绝不携带上游服务 API Key，禁止重定向并拦截 SSRF 与超大体积响应
    const safeDownloadUrl = assertSafeExternalDownloadUrl(item.url, base.origin)
    const download = await fetchImpl(safeDownloadUrl, {
      headers: { Accept: 'image/png,image/jpeg,image/webp' },
      redirect: 'error',
      signal: bounded,
    })
    if (!download.ok) {
      throw new MediaGenerationError('图片已生成但下载失败，请检查服务端记录避免重复计费。')
    }
    return inspectImageBytes(await readResponseBytesBounded(download, MAX_GENERATED_IMAGE_BYTES))
  } catch (err) {
    if (err instanceof MediaGenerationError) throw err
    if (options.signal?.aborted) throw new MediaGenerationError('已取消生图；服务端可能仍在处理。')
    if (bounded.aborted) throw new MediaGenerationError('生图等待超时，请先核查服务端记录再决定是否重试。')
    throw new MediaGenerationError('无法完成生图请求，请检查服务地址、网络或返回格式。')
  }
}
