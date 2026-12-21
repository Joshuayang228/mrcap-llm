// src/detection.ts
var PROVIDER_DETECTION_RULES = [
  // Anthropic 协议也可能由中转或编程套餐的路径指定（如 /anthropic/v1），不能只检查域名。
  { pattern: /anthropic\.com|claude\.ai|\/anthropic(?:\/|$)/i, provider: "anthropic" },
  { pattern: /googleapis\.com|generativelanguage/i, provider: "gemini" },
  { pattern: /openai\.com|deepseek\.com|api\.openai|together\.xyz|groq\.com|openrouter\.ai/i, provider: "openai" }
];
function detectProviderFromBaseUrl(baseUrl) {
  for (const { pattern, provider } of PROVIDER_DETECTION_RULES) {
    if (pattern.test(baseUrl)) return provider;
  }
  return "openai";
}
function detectProvider(config) {
  if (config.provider && config.provider !== "auto") return config.provider;
  return detectProviderFromBaseUrl(config.baseUrl);
}
function appendApiPath(baseUrl, path) {
  const base = baseUrl.trim().replace(/\/+$/, "");
  const normalizedPath = path.replace(/^\/+/, "");
  const basePath = (base.match(/^https?:\/\/[^/]+(\/.*)?$/i)?.[1] ?? "").replace(/\/+$/, "");
  if (/\/v\d+$/i.test(basePath) && /^v1\//i.test(normalizedPath)) {
    return `${base}/${normalizedPath.replace(/^v1\//i, "")}`;
  }
  if (/\/v1beta$/i.test(basePath) && /^v1beta\//i.test(normalizedPath)) {
    return `${base}/${normalizedPath.replace(/^v1beta\//i, "")}`;
  }
  return `${base}/${normalizedPath}`;
}
function allowsKeylessConnection(config) {
  if (!config.baseUrl) return false;
  try {
    const url = new URL(config.baseUrl);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return false;
    const local = url.hostname === "localhost" || url.hostname === "[::1]" || /^127(?:\.\d{1,3}){3}$/.test(url.hostname);
    const provider = config.provider && config.provider !== "auto" ? config.provider : detectProviderFromBaseUrl(config.baseUrl);
    return local && provider === "openai";
  } catch {
    return false;
  }
}

// src/media/image.ts
var MAX_GENERATED_IMAGE_BYTES = 8 * 1024 * 1024;
var MAX_IMAGE_REFERENCE_COUNT = 9;
var DEFAULT_IMAGE_TIMEOUT_MS = 18e4;
var MediaGenerationError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "MediaGenerationError";
  }
};
var unsupportedOpenAIEditEndpoints = /* @__PURE__ */ new Set();
function resetImageEditCapabilityCache() {
  unsupportedOpenAIEditEndpoints.clear();
}
function invalidImageResult() {
  throw new MediaGenerationError("\u751F\u6210\u670D\u52A1\u672A\u8FD4\u56DE\u6709\u6548\u56FE\u7247\uFF0C\u8BF7\u68C0\u67E5\u6A21\u578B\u662F\u5426\u652F\u6301\u751F\u56FE\u3002");
}
function asRecord(val) {
  return val !== null && typeof val === "object" && !Array.isArray(val) ? val : {};
}
function inspectImageBytes(bytes) {
  if (!bytes.length || bytes.length > MAX_GENERATED_IMAGE_BYTES) invalidImageResult();
  if (bytes.length >= 24 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    return { bytes, mimeType: "image/png" };
  }
  if (bytes.length >= 4 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) {
    return { bytes, mimeType: "image/jpeg" };
  }
  if (bytes.length >= 16 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") {
    return { bytes, mimeType: "image/webp" };
  }
  return invalidImageResult();
}
function decodeBase64Image(value) {
  if (typeof value !== "string" || !value || value.length > Math.ceil(MAX_GENERATED_IMAGE_BYTES / 3) * 4 + 4) {
    invalidImageResult();
  }
  const bytes = Buffer.from(value, "base64");
  return inspectImageBytes(bytes);
}
function mapAspectRatioToOpenAISize(aspectRatio) {
  if (aspectRatio === "16:9" || aspectRatio === "4:3") return "1536x1024";
  if (aspectRatio === "3:4" || aspectRatio === "9:16") return "1024x1536";
  if (aspectRatio === "1:1") return "1024x1024";
  return void 0;
}
function buildOpenAIEditMultipart(model, prompt, refs, fieldName, size) {
  const boundary = `----MrcapImgEdit${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  const chunks = [];
  const pushField = (name, value) => {
    chunks.push(Buffer.from(`--${boundary}\r
Content-Disposition: form-data; name="${name}"\r
\r
${value}\r
`, "utf8"));
  };
  pushField("model", model);
  pushField("prompt", prompt);
  pushField("n", "1");
  if (size) pushField("size", size);
  refs.forEach((img, index) => {
    const ext = img.mimeType === "image/jpeg" ? "jpg" : img.mimeType === "image/webp" ? "webp" : "png";
    chunks.push(Buffer.from(
      `--${boundary}\r
Content-Disposition: form-data; name="${fieldName}"; filename="ref${index + 1}.${ext}"\r
Content-Type: ${img.mimeType}\r
\r
`,
      "utf8"
    ));
    chunks.push(img.bytes);
    chunks.push(Buffer.from("\r\n", "utf8"));
  });
  chunks.push(Buffer.from(`--${boundary}--\r
`, "utf8"));
  return {
    contentType: `multipart/form-data; boundary=${boundary}`,
    body: Buffer.concat(chunks)
  };
}
async function generateImage(config, prompt, options = {}) {
  const trimmedPrompt = prompt.trim();
  if (!trimmedPrompt) throw new MediaGenerationError("\u751F\u56FE\u63D0\u793A\u8BCD\u4E0D\u80FD\u4E3A\u7A7A\u3002");
  if (!config.baseUrl?.trim() || !config.model?.trim()) {
    throw new MediaGenerationError("\u8BF7\u5148\u914D\u7F6E\u751F\u56FE\u670D\u52A1\u5730\u5740\u4E0E\u6A21\u578B\u540D\u3002");
  }
  const provider = detectProvider({ baseUrl: config.baseUrl, provider: config.provider });
  if (provider !== "openai" && provider !== "gemini") {
    throw new MediaGenerationError("\u5F53\u524D\u8FDE\u63A5\u534F\u8BAE\u4E0D\u652F\u6301\u751F\u56FE\uFF0C\u8BF7\u9009\u62E9 OpenAI \u517C\u5BB9\u6216 Gemini \u8FDE\u63A5\u3002");
  }
  const base = new URL(config.baseUrl);
  if (!config.apiKey?.trim() && !allowsKeylessConnection({ baseUrl: config.baseUrl, provider: config.provider })) {
    throw new MediaGenerationError("\u8BF7\u5148\u4E3A\u751F\u56FE\u8FDE\u63A5\u914D\u7F6E API Key\u3002");
  }
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = config.timeoutMs ?? DEFAULT_IMAGE_TIMEOUT_MS;
  const bounded = AbortSignal.any([AbortSignal.timeout(timeoutMs), ...options.signal ? [options.signal] : []]);
  const validRefs = (options.referenceImages ?? []).filter((img) => Buffer.isBuffer(img.bytes) && img.bytes.length > 0 && img.bytes.length <= 4 * 1024 * 1024).slice(0, MAX_IMAGE_REFERENCE_COUNT);
  const openaiSize = mapAspectRatioToOpenAISize(options.aspectRatio);
  try {
    let response;
    if (provider === "gemini") {
      const url = appendApiPath(base.href, `v1beta/models/${encodeURIComponent(config.model)}:generateContent`);
      const headers = { "Content-Type": "application/json", Accept: "application/json" };
      if (config.apiKey?.trim()) headers["x-goog-api-key"] = config.apiKey.trim();
      const refParts = validRefs.map((img) => ({
        inlineData: { mimeType: img.mimeType, data: img.bytes.toString("base64") }
      }));
      const body = {
        contents: [{ role: "user", parts: [...refParts, { text: trimmedPrompt }] }],
        generationConfig: {
          responseModalities: ["IMAGE"],
          ...options.aspectRatio ? { imageConfig: { aspectRatio: options.aspectRatio } } : {}
        }
      };
      response = await fetchImpl(url, { method: "POST", headers, body: JSON.stringify(body), signal: bounded });
    } else {
      const editCacheKey = `${base.origin}|${config.model}`;
      const shouldTryEdit = validRefs.length > 0 && !unsupportedOpenAIEditEndpoints.has(editCacheKey);
      const jsonHeaders = { "Content-Type": "application/json", Accept: "application/json" };
      const authHeaders = { Accept: "application/json" };
      if (config.apiKey?.trim()) {
        jsonHeaders.Authorization = `Bearer ${config.apiKey.trim()}`;
        authHeaders.Authorization = `Bearer ${config.apiKey.trim()}`;
      }
      const generationsUrl = appendApiPath(base.href, "v1/images/generations");
      const generationsBody = JSON.stringify({
        model: config.model,
        prompt: trimmedPrompt,
        n: 1,
        ...openaiSize ? { size: openaiSize } : {}
      });
      if (shouldTryEdit) {
        const editsUrl = appendApiPath(base.href, "v1/images/edits");
        const firstPayload = buildOpenAIEditMultipart(config.model, trimmedPrompt, validRefs, "image", openaiSize);
        response = await fetchImpl(editsUrl, {
          method: "POST",
          headers: { ...authHeaders, "Content-Type": firstPayload.contentType },
          body: firstPayload.body,
          signal: bounded
        });
        if (!response.ok && (response.status === 404 || response.status === 405 || response.status === 501)) {
          unsupportedOpenAIEditEndpoints.add(editCacheKey);
          response = await fetchImpl(generationsUrl, { method: "POST", headers: jsonHeaders, body: generationsBody, signal: bounded });
        } else if (!response.ok && (response.status === 400 || response.status === 422)) {
          const errText = await response.text().catch(() => "");
          if (/not.?support|unsupport|unknown.?endpoint/i.test(errText)) {
            unsupportedOpenAIEditEndpoints.add(editCacheKey);
            response = await fetchImpl(generationsUrl, { method: "POST", headers: jsonHeaders, body: generationsBody, signal: bounded });
          } else {
            const retryRefs = validRefs.length > 3 ? validRefs.slice(0, 3) : validRefs;
            const retryPayload = buildOpenAIEditMultipart(config.model, trimmedPrompt, retryRefs, "image[]", openaiSize);
            response = await fetchImpl(editsUrl, {
              method: "POST",
              headers: { ...authHeaders, "Content-Type": retryPayload.contentType },
              body: retryPayload.body,
              signal: bounded
            });
          }
        }
      } else {
        response = await fetchImpl(generationsUrl, { method: "POST", headers: jsonHeaders, body: generationsBody, signal: bounded });
      }
    }
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new MediaGenerationError("\u751F\u56FE\u670D\u52A1\u62D2\u7EDD\u8BA4\u8BC1\uFF0C\u8BF7\u68C0\u67E5 API Key \u4E0E\u6A21\u578B\u6743\u9650\u3002");
      }
      if (response.status === 429) {
        throw new MediaGenerationError("\u751F\u56FE\u670D\u52A1\u89E6\u53D1\u9650\u6D41\u6216\u989D\u5EA6\u4E0D\u8DB3\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002");
      }
      throw new MediaGenerationError(`\u751F\u56FE\u8BF7\u6C42\u5931\u8D25\uFF08HTTP ${response.status}\uFF09\uFF1B\u4E3A\u907F\u514D\u91CD\u590D\u8BA1\u8D39\u672A\u81EA\u52A8\u91CD\u8BD5\u3002`);
    }
    const payload = asRecord(await response.json());
    if (provider === "gemini") {
      const candidates = payload.candidates;
      if (!Array.isArray(candidates) || candidates.length === 0) invalidImageResult();
      const parts = asRecord(asRecord(candidates[0]).content).parts;
      if (!Array.isArray(parts)) invalidImageResult();
      const imagePart = parts.map((p) => asRecord(p).inlineData).find((v) => v !== void 0);
      if (!imagePart) invalidImageResult();
      const imgRec = asRecord(imagePart);
      return decodeBase64Image(imgRec.data);
    }
    if (!Array.isArray(payload.data) || payload.data.length === 0) invalidImageResult();
    const item = asRecord(payload.data[0]);
    if (item.b64_json !== void 0) return decodeBase64Image(item.b64_json);
    if (typeof item.url !== "string") invalidImageResult();
    const download = await fetchImpl(item.url, { headers: { Accept: "image/png,image/jpeg,image/webp" }, signal: bounded });
    if (!download.ok) {
      throw new MediaGenerationError("\u56FE\u7247\u5DF2\u751F\u6210\u4F46\u4E0B\u8F7D\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u670D\u52A1\u7AEF\u8BB0\u5F55\u907F\u514D\u91CD\u590D\u8BA1\u8D39\u3002");
    }
    return inspectImageBytes(Buffer.from(await download.arrayBuffer()));
  } catch (err) {
    if (err instanceof MediaGenerationError) throw err;
    if (options.signal?.aborted) throw new MediaGenerationError("\u5DF2\u53D6\u6D88\u751F\u56FE\uFF1B\u670D\u52A1\u7AEF\u53EF\u80FD\u4ECD\u5728\u5904\u7406\u3002");
    if (bounded.aborted) throw new MediaGenerationError("\u751F\u56FE\u7B49\u5F85\u8D85\u65F6\uFF0C\u8BF7\u5148\u6838\u67E5\u670D\u52A1\u7AEF\u8BB0\u5F55\u518D\u51B3\u5B9A\u662F\u5426\u91CD\u8BD5\u3002");
    throw new MediaGenerationError("\u65E0\u6CD5\u5B8C\u6210\u751F\u56FE\u8BF7\u6C42\uFF0C\u8BF7\u68C0\u67E5\u670D\u52A1\u5730\u5740\u3001\u7F51\u7EDC\u6216\u8FD4\u56DE\u683C\u5F0F\u3002");
  }
}

// src/media/speech.ts
import { createHash } from "crypto";
var DEFAULT_SPEECH_TIMEOUT_MS = 45e3;
function isDeepSeekMediaEndpoint(baseUrl) {
  return baseUrl.toLowerCase().includes("deepseek.com");
}
function patchStreamingWavHeader(buffer) {
  if (buffer.byteLength < 44) return buffer;
  if (buffer.toString("ascii", 0, 4) !== "RIFF" || buffer.toString("ascii", 8, 12) !== "WAVE") {
    return buffer;
  }
  const patched = Buffer.from(buffer);
  patched.writeUInt32LE(patched.byteLength - 8, 4);
  let offset = 12;
  while (offset + 8 <= patched.byteLength) {
    const chunkId = patched.toString("ascii", offset, offset + 4);
    if (chunkId === "data") {
      patched.writeUInt32LE(patched.byteLength - (offset + 8), offset + 4);
      break;
    }
    const chunkSize = patched.readUInt32LE(offset + 4);
    if (chunkSize === 4294967295 || offset + 8 + chunkSize > patched.byteLength) {
      break;
    }
    offset += 8 + chunkSize + chunkSize % 2;
  }
  return patched;
}
function buildTtsCacheKey(input) {
  const normalized = `v2|${input.text.trim()}|${input.model}|${input.voice}|${input.format}`;
  return createHash("sha256").update(normalized).digest("hex").slice(0, 24);
}
async function synthesizeSpeech(config, input) {
  const text = input.text.trim();
  if (!text) throw new MediaGenerationError("\u914D\u97F3\u6587\u672C\u4E0D\u80FD\u4E3A\u7A7A\u3002");
  if (!config.baseUrl?.trim()) throw new MediaGenerationError("\u8BF7\u5148\u914D\u7F6E TTS \u670D\u52A1\u5730\u5740\u3002");
  if (!config.apiKey?.trim() && !allowsKeylessConnection({ baseUrl: config.baseUrl, provider: config.provider })) {
    throw new MediaGenerationError("\u8BF7\u5148\u914D\u7F6E TTS API Key\u3002");
  }
  const useDeepSeek = isDeepSeekMediaEndpoint(config.baseUrl);
  const format = useDeepSeek ? "wav" : input.format ?? config.format ?? "mp3";
  const voice = useDeepSeek ? (input.voice ?? config.voice) === "tide" ? "tide" : "stella" : input.voice ?? config.voice ?? "alloy";
  const modelName = useDeepSeek ? "deepseek-tts" : config.model || "tts-1";
  const endpoint = useDeepSeek ? appendApiPath(config.baseUrl, "v1/tools/tts") : appendApiPath(config.baseUrl, "v1/audio/speech");
  const body = useDeepSeek ? { text, voice_id: voice, format: "wav", filter_markdown: true } : { model: modelName, input: text, voice, response_format: format };
  const fetchImpl = input.fetchImpl ?? fetch;
  const bounded = AbortSignal.any([
    AbortSignal.timeout(config.timeoutMs ?? DEFAULT_SPEECH_TIMEOUT_MS),
    ...input.signal ? [input.signal] : []
  ]);
  const headers = { "Content-Type": "application/json" };
  if (config.apiKey?.trim()) headers.Authorization = `Bearer ${config.apiKey.trim()}`;
  const res = await fetchImpl(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal: bounded
  });
  if (!res.ok) {
    throw new MediaGenerationError(`TTS \u8BED\u97F3\u5408\u6210\u5931\u8D25\uFF08HTTP ${res.status}\uFF09\u3002`);
  }
  const rawBytes = Buffer.from(await res.arrayBuffer());
  if (!rawBytes.byteLength) {
    throw new MediaGenerationError("TTS \u670D\u52A1\u8FD4\u56DE\u7A7A\u97F3\u9891\u6570\u636E\u3002");
  }
  const bytes = format === "wav" ? patchStreamingWavHeader(rawBytes) : rawBytes;
  return {
    bytes,
    format,
    mimeType: format === "wav" ? "audio/wav" : "audio/mpeg",
    cacheKey: buildTtsCacheKey({ text, model: modelName, voice, format }),
    voice
  };
}
async function transcribeAudio(config, input) {
  if (!input.bytes || input.bytes.byteLength === 0) {
    throw new MediaGenerationError("\u672A\u68C0\u6D4B\u5230\u6709\u6548\u5F55\u97F3\u6570\u636E\u3002");
  }
  if (!config.baseUrl?.trim()) throw new MediaGenerationError("\u8BF7\u5148\u914D\u7F6E STT \u670D\u52A1\u5730\u5740\u3002");
  if (!config.apiKey?.trim() && !allowsKeylessConnection({ baseUrl: config.baseUrl, provider: config.provider })) {
    throw new MediaGenerationError("\u8BF7\u5148\u914D\u7F6E STT API Key\u3002");
  }
  const useDeepSeek = isDeepSeekMediaEndpoint(config.baseUrl);
  const isWav = input.mimeType.includes("wav") || (input.fileName ?? "").endsWith(".wav");
  const fileName = isWav ? "speech.wav" : input.fileName || "speech.webm";
  const form = new FormData();
  form.append(
    "file",
    new Blob([new Uint8Array(input.bytes)], { type: isWav ? "audio/wav" : input.mimeType || "audio/webm" }),
    fileName
  );
  if (!useDeepSeek) {
    form.append("model", config.model || "whisper-1");
    const lang = input.language ?? config.language;
    if (lang) form.append("language", lang);
  }
  const endpoint = useDeepSeek ? appendApiPath(config.baseUrl, "v1/tools/asr") : appendApiPath(config.baseUrl, "v1/audio/transcriptions");
  const fetchImpl = input.fetchImpl ?? fetch;
  const bounded = AbortSignal.any([
    AbortSignal.timeout(config.timeoutMs ?? DEFAULT_SPEECH_TIMEOUT_MS),
    ...input.signal ? [input.signal] : []
  ]);
  const headers = {};
  if (config.apiKey?.trim()) headers.Authorization = `Bearer ${config.apiKey.trim()}`;
  const res = await fetchImpl(endpoint, { method: "POST", headers, body: form, signal: bounded });
  if (!res.ok) {
    throw new MediaGenerationError(`STT \u8BED\u97F3\u8BC6\u522B\u5931\u8D25\uFF08HTTP ${res.status}\uFF09\u3002`);
  }
  const payload = await res.json();
  const text = payload.text?.trim() ?? "";
  if (!text) {
    throw new MediaGenerationError("\u672A\u80FD\u8BC6\u522B\u51FA\u6709\u6548\u8BED\u97F3\u5185\u5BB9\u3002");
  }
  return { text };
}
export {
  MAX_GENERATED_IMAGE_BYTES,
  MAX_IMAGE_REFERENCE_COUNT,
  MediaGenerationError,
  buildTtsCacheKey,
  generateImage,
  inspectImageBytes,
  isDeepSeekMediaEndpoint,
  patchStreamingWavHeader,
  resetImageEditCapabilityCache,
  synthesizeSpeech,
  transcribeAudio
};
//# sourceMappingURL=media.js.map