// src/detection.ts
function detectServiceVendor(baseUrl) {
  try {
    switch (new URL(baseUrl).hostname) {
      case "api.deepseek.com":
        return "DeepSeek";
      case "api.openai.com":
        return "OpenAI";
      case "generativelanguage.googleapis.com":
        return "Google";
      case "api.anthropic.com":
        return "Anthropic";
    }
  } catch {
  }
  return "custom";
}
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
function appendApiPath(baseUrl, path, exactBaseUrl = false) {
  const base = baseUrl.trim().replace(/\/+$/, "");
  const normalizedPath = path.replace(/^\/+/, "");
  if (exactBaseUrl) return base + "/" + normalizedPath.replace(/^v1(?:beta)?\//i, "");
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
function normalizeDeclaredImageMime(raw) {
  if (typeof raw !== "string") return null;
  const lower = raw.trim().toLowerCase();
  if (lower === "image/png") return "image/png";
  if (lower === "image/jpeg" || lower === "image/jpg") return "image/jpeg";
  if (lower === "image/webp") return "image/webp";
  return null;
}
function decodeBase64Image(value, expectedMimeType) {
  if (typeof value !== "string") invalidImageResult();
  const compact = value.replace(/\s+/g, "");
  if (!compact || compact.length % 4 !== 0 || compact.length > Math.ceil(MAX_GENERATED_IMAGE_BYTES / 3) * 4 + 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(compact)) {
    invalidImageResult();
  }
  const bytes = Buffer.from(compact, "base64");
  const inspected = inspectImageBytes(bytes);
  if (expectedMimeType && inspected.mimeType !== expectedMimeType) {
    invalidImageResult();
  }
  return inspected;
}
function isPrivateOrLoopbackHost(hostname) {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!host) return true;
  if (host === "localhost" || host.endsWith(".localhost") || host === "::1" || host === "::") return true;
  if (host.startsWith("::ffff:")) {
    const tail = host.slice("::ffff:".length);
    if (tail.includes(".")) return isPrivateOrLoopbackHost(tail);
    const hexParts = tail.split(":");
    if (hexParts.length === 2) {
      const hi = Number.parseInt(hexParts[0] || "", 16);
      const lo = Number.parseInt(hexParts[1] || "", 16);
      if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
        const ipv4 = `${hi >> 8 & 255}.${hi & 255}.${lo >> 8 & 255}.${lo & 255}`;
        return isPrivateOrLoopbackHost(ipv4);
      }
    }
    return true;
  }
  if (host.includes(":")) {
    return /^(fc|fd|fe[89ab])/.test(host);
  }
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  return false;
}
function assertSafeExternalDownloadUrl(rawUrl, baseOrigin) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new MediaGenerationError("\u751F\u56FE\u670D\u52A1\u8FD4\u56DE\u4E86\u975E\u6CD5\u7684\u56FE\u7247\u4E0B\u8F7D\u94FE\u63A5\u3002");
  }
  if (parsed.username || parsed.password) {
    throw new MediaGenerationError("\u751F\u56FE\u4E0B\u8F7D\u94FE\u63A5\u4E0D\u5141\u8BB8\u5305\u542B\u8BA4\u8BC1\u4FE1\u606F\u3002");
  }
  const sameOrigin = parsed.origin === baseOrigin;
  if (!sameOrigin) {
    if (parsed.protocol !== "https:") {
      throw new MediaGenerationError("\u5916\u90E8\u56FE\u7247\u4E0B\u8F7D\u94FE\u63A5\u5FC5\u987B\u4F7F\u7528 HTTPS \u534F\u8BAE\u3002");
    }
    if (isPrivateOrLoopbackHost(parsed.hostname)) {
      throw new MediaGenerationError("\u5DF2\u62E6\u622A\u6307\u5411\u672C\u5730\u6216\u5185\u7F51\u5730\u5740\u7684\u56FE\u7247\u4E0B\u8F7D\u94FE\u63A5\u3002");
    }
  } else if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new MediaGenerationError("\u751F\u56FE\u4E0B\u8F7D\u94FE\u63A5\u534F\u8BAE\u4E0D\u53D7\u652F\u6301\u3002");
  }
  return parsed.href;
}
async function readResponseBytesBounded(response, maxBytes) {
  const declaredLen = Number(response.headers.get("content-length"));
  if (Number.isFinite(declaredLen) && declaredLen > maxBytes) {
    throw new MediaGenerationError("\u751F\u6210\u7684\u56FE\u7247\u4F53\u79EF\u8D85\u51FA\u5B89\u5168\u4E0A\u9650\uFF088MB\uFF09\u3002");
  }
  if (!response.body) {
    const buf = Buffer.from(await response.arrayBuffer());
    if (buf.byteLength > maxBytes) {
      throw new MediaGenerationError("\u751F\u6210\u7684\u56FE\u7247\u4F53\u79EF\u8D85\u51FA\u5B89\u5168\u4E0A\u9650\uFF088MB\uFF09\u3002");
    }
    return buf;
  }
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => void 0);
        throw new MediaGenerationError("\u751F\u6210\u7684\u56FE\u7247\u4F53\u79EF\u8D85\u51FA\u5B89\u5168\u4E0A\u9650\uFF088MB\uFF09\u3002");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, total);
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
  let base;
  try {
    base = new URL(config.baseUrl);
  } catch {
    throw new MediaGenerationError("\u751F\u56FE\u670D\u52A1\u5730\u5740\u683C\u5F0F\u65E0\u6548\uFF0C\u8BF7\u8F93\u5165\u5B8C\u6574\u7684 http/https \u5730\u5740\u3002");
  }
  if (base.protocol !== "http:" && base.protocol !== "https:" || base.search || base.hash || base.username || base.password) {
    throw new MediaGenerationError("\u751F\u56FE\u670D\u52A1\u5730\u5740\u4E0D\u5141\u8BB8\u5305\u542B\u67E5\u8BE2\u53C2\u6570\u3001\u7247\u6BB5\u6216\u5185\u5D4C\u51ED\u636E\u3002");
  }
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
        } else if (!response.ok && (response.status === 400 || response.status === 413 || response.status === 422)) {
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
            if (!response.ok && (response.status === 404 || response.status === 405 || response.status === 501)) {
              unsupportedOpenAIEditEndpoints.add(editCacheKey);
              response = await fetchImpl(generationsUrl, { method: "POST", headers: jsonHeaders, body: generationsBody, signal: bounded });
            } else if (!response.ok && (response.status === 400 || response.status === 422)) {
              const retryErr = await response.text().catch(() => "");
              if (/not.?support|unsupport|unknown.?endpoint/i.test(retryErr)) {
                unsupportedOpenAIEditEndpoints.add(editCacheKey);
                response = await fetchImpl(generationsUrl, { method: "POST", headers: jsonHeaders, body: generationsBody, signal: bounded });
              }
            }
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
      const declaredMime = normalizeDeclaredImageMime(imgRec.mimeType);
      if (imgRec.mimeType !== void 0 && !declaredMime) invalidImageResult();
      return decodeBase64Image(imgRec.data, declaredMime ?? void 0);
    }
    if (!Array.isArray(payload.data) || payload.data.length === 0) invalidImageResult();
    const item = asRecord(payload.data[0]);
    if (item.b64_json !== void 0) return decodeBase64Image(item.b64_json);
    if (typeof item.url !== "string") invalidImageResult();
    const safeDownloadUrl = assertSafeExternalDownloadUrl(item.url, base.origin);
    const download = await fetchImpl(safeDownloadUrl, {
      headers: { Accept: "image/png,image/jpeg,image/webp" },
      redirect: "error",
      signal: bounded
    });
    if (!download.ok) {
      throw new MediaGenerationError("\u56FE\u7247\u5DF2\u751F\u6210\u4F46\u4E0B\u8F7D\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u670D\u52A1\u7AEF\u8BB0\u5F55\u907F\u514D\u91CD\u590D\u8BA1\u8D39\u3002");
    }
    return inspectImageBytes(await readResponseBytesBounded(download, MAX_GENERATED_IMAGE_BYTES));
  } catch (err) {
    if (err instanceof MediaGenerationError) throw err;
    if (options.signal?.aborted) throw new MediaGenerationError("\u5DF2\u53D6\u6D88\u751F\u56FE\uFF1B\u670D\u52A1\u7AEF\u53EF\u80FD\u4ECD\u5728\u5904\u7406\u3002");
    if (bounded.aborted) throw new MediaGenerationError("\u751F\u56FE\u7B49\u5F85\u8D85\u65F6\uFF0C\u8BF7\u5148\u6838\u67E5\u670D\u52A1\u7AEF\u8BB0\u5F55\u518D\u51B3\u5B9A\u662F\u5426\u91CD\u8BD5\u3002");
    throw new MediaGenerationError("\u65E0\u6CD5\u5B8C\u6210\u751F\u56FE\u8BF7\u6C42\uFF0C\u8BF7\u68C0\u67E5\u670D\u52A1\u5730\u5740\u3001\u7F51\u7EDC\u6216\u8FD4\u56DE\u683C\u5F0F\u3002");
  }
}

// src/portable.ts
function speechModel(model, deep, kind) {
  if (deep) return kind === "tts" ? "deepseek-tts" : "DeepSeek ASR";
  return model.trim() || (kind === "tts" ? "tts-1" : "whisper-1");
}
async function trackSpeechUsage(config, input, options, request) {
  if (!options.onUsage) return request();
  const deep = isDeepSeekMediaEndpoint(config.baseUrl, config.speechProtocol);
  const start = Date.now();
  let ok = false;
  try {
    const result = await request();
    ok = true;
    return result;
  } finally {
    try {
      const tts = input.kind === "tts";
      await options.onUsage({
        caller: options.caller,
        vendor: detectServiceVendor(config.baseUrl),
        provider: deep ? "deepseek" : "openai",
        model: speechModel(config.model, deep, input.kind),
        media: tts ? { kind: "tts", characters: Array.from(input.text.trim()).length } : { kind: "stt", bytes: input.bytes },
        durationMs: Math.max(0, Date.now() - start),
        ok,
        usage: null,
        failoverUsed: false
      });
    } catch {
    }
  }
}
function isDeepSeekMediaEndpoint(baseUrl, protocol = "auto") {
  if (protocol !== "auto") return protocol === "deepseek";
  try {
    const host = new URL(baseUrl).hostname;
    return host === "deepseek.com" || host.endsWith(".deepseek.com");
  } catch {
    return false;
  }
}
function buildSpeechRequest(config, text) {
  const deep = isDeepSeekMediaEndpoint(config.baseUrl, config.speechProtocol);
  const format = deep ? "wav" : config.format ?? "mp3";
  const voice = deep ? config.voice === "tide" ? "tide" : "stella" : config.voice || "alloy";
  const model = speechModel(config.model, deep, "tts");
  const url = appendApiPath(config.baseUrl, deep ? "v1/tools/tts" : "v1/audio/speech", config.exactBaseUrl);
  const body = deep ? { text: text.trim(), voice_id: voice, format: "wav", filter_markdown: true } : { model, input: text.trim(), voice, response_format: format };
  return { url, body, format, model, voice };
}
function buildTranscriptionRequest(config, audio, fileName, language) {
  const deep = isDeepSeekMediaEndpoint(config.baseUrl, config.speechProtocol);
  const form = new FormData();
  form.append("file", audio, fileName);
  if (!deep) {
    form.append("model", speechModel(config.model, deep, "stt"));
    if (language) form.append("language", language);
  }
  return { url: appendApiPath(config.baseUrl, deep ? "v1/tools/asr" : "v1/audio/transcriptions", config.exactBaseUrl), form };
}
function patchStreamingWavBytes(bytes) {
  if (bytes.length < 44) return bytes;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0) !== 1380533830 || view.getUint32(8) !== 1463899717) return bytes;
  const copy = new Uint8Array(bytes);
  const out = new DataView(copy.buffer);
  out.setUint32(4, copy.length - 8, true);
  for (let pos = 12; pos + 8 <= copy.length; ) {
    if (view.getUint32(pos) === 1684108385) {
      out.setUint32(pos + 4, copy.length - pos - 8, true);
      break;
    }
    const size = view.getUint32(pos + 4, true);
    pos += 8 + size + size % 2;
  }
  return copy;
}

// src/media/speech.ts
import { createHash } from "crypto";
var DEFAULT_SPEECH_TIMEOUT_MS = 45e3;
function patchStreamingWavHeader(buffer) {
  const bytes = patchStreamingWavBytes(buffer);
  return bytes === buffer ? buffer : Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length);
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
  const { url: endpoint, format, voice, model: modelName, body } = buildSpeechRequest({
    ...config,
    voice: input.voice ?? config.voice,
    format: input.format ?? config.format
  }, text);
  const fetchImpl = input.fetchImpl ?? fetch;
  const bounded = AbortSignal.any([
    AbortSignal.timeout(config.timeoutMs ?? DEFAULT_SPEECH_TIMEOUT_MS),
    ...input.signal ? [input.signal] : []
  ]);
  const headers = { "Content-Type": "application/json" };
  if (config.apiKey?.trim()) headers.Authorization = `Bearer ${config.apiKey.trim()}`;
  return trackSpeechUsage(config, { kind: "tts", text }, input, async () => {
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
  });
}
async function transcribeAudio(config, input) {
  if (!input.bytes || input.bytes.byteLength === 0) {
    throw new MediaGenerationError("\u672A\u68C0\u6D4B\u5230\u6709\u6548\u5F55\u97F3\u6570\u636E\u3002");
  }
  if (!config.baseUrl?.trim()) throw new MediaGenerationError("\u8BF7\u5148\u914D\u7F6E STT \u670D\u52A1\u5730\u5740\u3002");
  if (!config.apiKey?.trim() && !allowsKeylessConnection({ baseUrl: config.baseUrl, provider: config.provider })) {
    throw new MediaGenerationError("\u8BF7\u5148\u914D\u7F6E STT API Key\u3002");
  }
  const isWav = input.mimeType.includes("wav") || (input.fileName ?? "").endsWith(".wav");
  const fileName = isWav ? "speech.wav" : input.fileName || "speech.webm";
  const audio = new Blob([new Uint8Array(input.bytes)], { type: isWav ? "audio/wav" : input.mimeType || "audio/webm" });
  const { url: endpoint, form } = buildTranscriptionRequest(config, audio, fileName, input.language ?? config.language);
  const fetchImpl = input.fetchImpl ?? fetch;
  const bounded = AbortSignal.any([
    AbortSignal.timeout(config.timeoutMs ?? DEFAULT_SPEECH_TIMEOUT_MS),
    ...input.signal ? [input.signal] : []
  ]);
  const headers = {};
  if (config.apiKey?.trim()) headers.Authorization = `Bearer ${config.apiKey.trim()}`;
  return trackSpeechUsage(config, { kind: "stt", bytes: input.bytes.byteLength }, input, async () => {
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
  });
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