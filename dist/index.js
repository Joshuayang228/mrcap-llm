// src/presets.ts
var RAW_PRESETS = [
  // 海外直连
  {
    providerId: "openai",
    key: "provider-preset:openai",
    group: "\u6D77\u5916\u76F4\u8FDE",
    label: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    provider: "openai",
    suggestedModel: "gpt-4o-mini",
    quickAccess: true
  },
  {
    providerId: "anthropic",
    key: "provider-preset:anthropic",
    group: "\u6D77\u5916\u76F4\u8FDE",
    label: "Anthropic Claude",
    baseUrl: "https://api.anthropic.com",
    provider: "anthropic",
    suggestedModel: "claude-sonnet-4-20250514",
    quickAccess: false
  },
  {
    providerId: "google",
    key: "provider-preset:google",
    group: "\u6D77\u5916\u76F4\u8FDE",
    label: "Google Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    provider: "gemini",
    suggestedModel: "gemini-2.5-flash",
    quickAccess: false
  },
  {
    providerId: "xai",
    key: "provider-preset:xai",
    group: "\u6D77\u5916\u76F4\u8FDE",
    label: "xAI Grok",
    baseUrl: "https://api.x.ai/v1",
    provider: "openai",
    quickAccess: false
  },
  // 国内服务商
  {
    providerId: "deepseek",
    key: "provider-preset:deepseek",
    group: "\u56FD\u5185\u670D\u52A1\u5546",
    label: "DeepSeek",
    baseUrl: "https://api.deepseek.com",
    provider: "openai",
    suggestedModel: "deepseek-chat",
    quickAccess: true
  },
  {
    providerId: "moonshot",
    key: "provider-preset:moonshot",
    group: "\u56FD\u5185\u670D\u52A1\u5546",
    label: "Kimi / Moonshot",
    baseUrl: "https://api.moonshot.cn/v1",
    provider: "openai",
    suggestedModel: "moonshot-v1-8k",
    quickAccess: false
  },
  {
    providerId: "minimax",
    key: "provider-preset:minimax",
    group: "\u56FD\u5185\u670D\u52A1\u5546",
    label: "MiniMax",
    baseUrl: "https://api.minimaxi.com/v1",
    provider: "openai",
    quickAccess: false
  },
  {
    providerId: "zhipu",
    key: "provider-preset:zhipu",
    group: "\u56FD\u5185\u670D\u52A1\u5546",
    label: "\u667A\u8C31 AI",
    baseUrl: "https://open.bigmodel.cn/api/paas/v4",
    provider: "openai",
    suggestedModel: "glm-4-flash",
    quickAccess: false
  },
  {
    providerId: "xiaomi",
    key: "provider-preset:xiaomi",
    group: "\u56FD\u5185\u670D\u52A1\u5546",
    label: "\u5C0F\u7C73 MiMo",
    baseUrl: "https://api.xiaomimimo.com/v1",
    provider: "openai",
    quickAccess: false
  },
  {
    providerId: "volces",
    key: "provider-preset:volces",
    group: "\u56FD\u5185\u670D\u52A1\u5546",
    label: "\u706B\u5C71\u5F15\u64CE Ark",
    baseUrl: "https://ark.cn-beijing.volces.com/api/v3",
    provider: "openai",
    quickAccess: false
  },
  // 编程套餐
  {
    providerId: "kimi_coding",
    key: "provider-preset:kimi-coding",
    group: "\u7F16\u7A0B\u5957\u9910",
    label: "Kimi Code Plan",
    baseUrl: "https://api.kimi.com/coding/v1",
    provider: "openai",
    quickAccess: false
  },
  {
    providerId: "aliyun_coding",
    key: "provider-preset:aliyun-coding",
    group: "\u7F16\u7A0B\u5957\u9910",
    label: "\u963F\u91CC\u4E91 Coding Plan",
    baseUrl: "https://coding.dashscope.aliyuncs.com/v1",
    provider: "openai",
    quickAccess: false
  },
  {
    providerId: "minimax_coding",
    key: "provider-preset:minimax-coding",
    group: "\u7F16\u7A0B\u5957\u9910",
    label: "MiniMax Token Plan",
    baseUrl: "https://api.minimaxi.com/anthropic/v1",
    provider: "anthropic",
    quickAccess: false
  },
  {
    providerId: "zhipu_coding",
    key: "provider-preset:zhipu-coding",
    group: "\u7F16\u7A0B\u5957\u9910",
    label: "\u667A\u8C31 GLM Coding Plan",
    baseUrl: "https://open.bigmodel.cn/api/coding/paas/v4",
    provider: "openai",
    quickAccess: false
  },
  {
    providerId: "volces_coding",
    key: "provider-preset:volces-coding",
    group: "\u7F16\u7A0B\u5957\u9910",
    label: "\u706B\u5C71\u65B9\u821F Coding Plan",
    baseUrl: "https://ark.cn-beijing.volces.com/api/coding/v3",
    provider: "openai",
    quickAccess: false
  },
  {
    providerId: "xiaomi_coding",
    key: "provider-preset:xiaomi-coding",
    group: "\u7F16\u7A0B\u5957\u9910",
    label: "\u5C0F\u7C73 MiMo Token Plan",
    baseUrl: "https://token-plan-cn.xiaomimimo.com/v1",
    provider: "openai",
    quickAccess: false
  },
  // 聚合与代理
  {
    providerId: "dashscope",
    key: "provider-preset:dashscope",
    group: "\u805A\u5408\u4E0E\u4EE3\u7406",
    label: "\u963F\u91CC\u4E91\u767E\u70BC",
    baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    provider: "openai",
    suggestedModel: "qwen-plus",
    quickAccess: false
  },
  {
    providerId: "siliconflow",
    key: "provider-preset:siliconflow",
    group: "\u805A\u5408\u4E0E\u4EE3\u7406",
    label: "\u7845\u57FA\u6D41\u52A8",
    baseUrl: "https://api.siliconflow.cn/v1",
    provider: "openai",
    suggestedModel: "deepseek-ai/DeepSeek-V3",
    quickAccess: false
  },
  {
    providerId: "openrouter",
    key: "provider-preset:openrouter",
    group: "\u805A\u5408\u4E0E\u4EE3\u7406",
    label: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    provider: "openai",
    quickAccess: false
  },
  // 本地 / 自定义
  {
    providerId: "ollama",
    key: "provider-preset:local:ollama",
    group: "\u672C\u5730 / \u81EA\u5B9A\u4E49",
    label: "Ollama \u672C\u5730\u670D\u52A1",
    baseUrl: "http://127.0.0.1:11434/v1",
    provider: "openai",
    suggestedModel: "qwen2.5:7b",
    quickAccess: false
  },
  {
    providerId: "lmstudio",
    key: "provider-preset:local:lm-studio",
    group: "\u672C\u5730 / \u81EA\u5B9A\u4E49",
    label: "LM Studio",
    baseUrl: "http://127.0.0.1:1234/v1",
    provider: "openai",
    quickAccess: false
  }
];
var PROVIDER_PRESETS = RAW_PRESETS.map((preset) => ({
  ...preset,
  id: preset.providerId
}));
var PROVIDER_PRESET_GROUP_ORDER = [
  "\u6D77\u5916\u76F4\u8FDE",
  "\u56FD\u5185\u670D\u52A1\u5546",
  "\u7F16\u7A0B\u5957\u9910",
  "\u805A\u5408\u4E0E\u4EE3\u7406",
  "\u672C\u5730 / \u81EA\u5B9A\u4E49"
];
var PROVIDER_PRESET_GROUPS = PROVIDER_PRESET_GROUP_ORDER.map((group) => ({
  group,
  items: PROVIDER_PRESETS.filter((preset) => preset.group === group)
}));
var QUICK_PROVIDER_ENTRIES = PROVIDER_PRESETS.filter((preset) => preset.quickAccess);
function normalizeUrlForMatch(url) {
  return url.trim().replace(/\/+$/, "").replace(/^http:\/\/localhost(?=[:/]|$)/i, "http://127.0.0.1").toLowerCase();
}
function detectPresetIdFromBaseUrl(baseUrl) {
  const normalized = normalizeUrlForMatch(baseUrl);
  if (!normalized) return "custom";
  const withoutV1 = normalized.replace(/\/v1$/, "");
  const matched = PROVIDER_PRESETS.find((preset) => {
    const presetNorm = normalizeUrlForMatch(preset.baseUrl);
    return presetNorm === normalized || presetNorm.replace(/\/v1$/, "") === withoutV1;
  });
  return matched ? matched.providerId : "custom";
}
function findProviderPreset(providerId) {
  return PROVIDER_PRESETS.find((preset) => preset.providerId === providerId);
}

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
function hasLLMAuthentication(config) {
  if (!config) return false;
  const authenticated = (target) => Boolean(target.apiKey?.trim() || allowsKeylessConnection(target));
  return authenticated(config) || Boolean(
    config.fallbackModels?.some(
      (target) => authenticated({
        baseUrl: target.baseUrl ?? config.baseUrl,
        provider: target.provider ?? config.provider,
        apiKey: target.apiKey ?? config.apiKey
      })
    )
  );
}
function sameConnectionEndpoint(a, b) {
  return typeof a.baseUrl === "string" && typeof b.baseUrl === "string" && a.baseUrl.trim().replace(/\/+$/, "") === b.baseUrl.trim().replace(/\/+$/, "") && (a.provider || "auto") === (b.provider || "auto");
}
function maskSecret(secret) {
  const trimmed = secret.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 8) return "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022";
  return `${trimmed.slice(0, 4)}\u2022\u2022\u2022\u2022${trimmed.slice(-4)}`;
}

// src/errors.ts
var STREAM_CONNECT_TIMEOUT_MS = 45e3;
var STREAM_IDLE_TIMEOUT_MS = 9e4;
var MAX_RETRY_AFTER_MS = 6e4;
var LLMError = class extends Error {
  code;
  status;
  retryAfterMs;
  retryable;
  constructor(options) {
    super(options.message, options.cause !== void 0 ? { cause: options.cause } : void 0);
    this.name = "LLMError";
    this.status = options.status;
    this.retryAfterMs = options.retryAfterMs;
    this.code = options.code ?? inferErrorCode(options.status, options.message);
    this.retryable = options.retryable ?? inferRetryable(this.code, this.status);
  }
};
function isContextLengthError(err) {
  if (err instanceof LLMError && (err.code === "context_length" || err.status === 413)) return true;
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return msg.includes("context_length_exceeded") || msg.includes("prompt is too long") || msg.includes("maximum context length") || msg.includes("request too large") || msg.includes("request entity too large") || msg.includes("too many tokens") || msg.includes("context_window");
}
function inferErrorCode(status, message = "") {
  if (isContextLengthError(message)) return "context_length";
  if (status === 401 || status === 403) return "auth";
  if (status === 408 || status === 504) return "timeout";
  if (status === 413) return "context_length";
  if (status === 429) return "rate_limit";
  if (status === 400 || status === 404 || status === 422) return "bad_request";
  if (status !== void 0 && status >= 500) return "server";
  return "unknown";
}
function inferRetryable(code, status) {
  if (code === "rate_limit" || code === "timeout" || code === "network" || code === "server") return true;
  if (status === 408 || status === 429 || status === 529 || status !== void 0 && status >= 500) return true;
  return false;
}
function isAbortError(err) {
  return err instanceof Error && err.name === "AbortError";
}
function isRetryableLLMError(err) {
  if (isAbortError(err) || isContextLengthError(err)) return false;
  if (err instanceof LLMError) return err.retryable;
  if (err instanceof TypeError) return true;
  const name = err instanceof Error ? err.name : "";
  return name === "TimeoutError";
}
function parseRetryAfterMs(response) {
  const raw = response.headers.get("retry-after");
  if (!raw) return void 0;
  const asSeconds = Number(raw);
  if (Number.isFinite(asSeconds) && asSeconds > 0) {
    return Math.min(Math.round(asSeconds * 1e3), MAX_RETRY_AFTER_MS);
  }
  const asDate = Date.parse(raw);
  if (Number.isFinite(asDate)) {
    const delta = asDate - Date.now();
    return delta > 0 ? Math.min(delta, MAX_RETRY_AFTER_MS) : void 0;
  }
  return void 0;
}
function classifyLLMError(err) {
  if (isAbortError(err)) {
    return { code: "aborted", message: "\u8BF7\u6C42\u5DF2\u53D6\u6D88", retryable: false };
  }
  if (err instanceof LLMError) {
    const friendlyByCode = {
      missing_key: "\u8BF7\u5148\u914D\u7F6E\u6A21\u578B API Key",
      auth: "API Key \u65E0\u6548\u6216\u6CA1\u6709\u6743\u9650",
      rate_limit: "\u6A21\u578B\u8BF7\u6C42\u8FC7\u4E8E\u9891\u7E41\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5",
      context_length: "\u8F93\u5165\u5185\u5BB9\u8D85\u51FA\u6A21\u578B\u4E0A\u4E0B\u6587\u957F\u5EA6\u4E0A\u9650",
      timeout: "\u6A21\u578B\u54CD\u5E94\u8D85\u65F6\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5",
      server: `\u6A21\u578B\u670D\u52A1\u6682\u65F6\u4E0D\u53EF\u7528${err.status ? `\uFF08HTTP ${err.status}\uFF09` : ""}`,
      network: "\u65E0\u6CD5\u8FDE\u63A5\u5230\u6A21\u578B\u670D\u52A1\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u6216 Base URL"
    };
    return {
      code: err.code,
      message: friendlyByCode[err.code] ?? err.message,
      status: err.status,
      retryable: err.retryable
    };
  }
  const name = err instanceof Error ? err.name : "";
  const rawMsg = err instanceof Error ? err.message : String(err);
  if (name === "TimeoutError" || /timeout|timed out/i.test(rawMsg)) {
    return { code: "timeout", message: "\u6A21\u578B\u54CD\u5E94\u8D85\u65F6\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5", retryable: true };
  }
  if (isContextLengthError(rawMsg)) {
    return { code: "context_length", message: "\u8F93\u5165\u5185\u5BB9\u8D85\u51FA\u6A21\u578B\u4E0A\u4E0B\u6587\u957F\u5EA6\u4E0A\u9650", retryable: false };
  }
  if (err instanceof TypeError || /fetch failed|network|econnrefused|enotfound/i.test(rawMsg)) {
    return { code: "network", message: "\u65E0\u6CD5\u8FDE\u63A5\u5230\u6A21\u578B\u670D\u52A1\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u6216 Base URL", retryable: true };
  }
  return { code: "unknown", message: "\u6A21\u578B\u8C03\u7528\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5", retryable: false };
}
function createHttpLLMError(providerLabel, status, rawBody, retryAfterMs) {
  const code = inferErrorCode(status, rawBody.slice(0, 300));
  return new LLMError({
    message: `${providerLabel} API error (${status})`,
    code,
    status,
    retryAfterMs
  });
}

// src/thinking.ts
var THINKING_DISABLE_BASE_URL_PATTERNS = [
  /deepseek\.com/i,
  /moonshot\.cn|moonshot\.ai/i,
  /bigmodel\.cn/i,
  /dashscope\.aliyuncs\.com/i
];
var THINKING_DISABLE_MODEL_MARKERS = ["deepseek", "reasoner", "r1", "v4", "qwq"];
function normalizeBaseUrl(baseUrl) {
  return (baseUrl || "").trim().replace(/\/+$/, "").toLowerCase();
}
function thinkingCapabilityKey(baseUrl, model) {
  return `${normalizeBaseUrl(baseUrl)}|${(model || "").trim().toLowerCase()}`;
}
function prefersThinkingDisabledByHeuristic(baseUrl, model) {
  const base = normalizeBaseUrl(baseUrl);
  if (THINKING_DISABLE_BASE_URL_PATTERNS.some((pattern) => pattern.test(base))) return true;
  const normalizedModel = (model || "").toLowerCase();
  if (normalizedModel.includes("deepseek") && (normalizedModel.includes("v4") || normalizedModel.includes("reasoner") || normalizedModel.includes("r1"))) {
    return true;
  }
  return false;
}

// src/context-window.ts
var DEFAULT_MAX_CONTEXT_TOKENS = 12e4;
var OUTPUT_RESERVE_TOKENS = 8e3;
var MIN_EFFECTIVE_CONTEXT_TOKENS = 16e3;
var MODEL_CONTEXT_WINDOWS = [
  { prefix: "claude-", window: 2e5 },
  { prefix: "gemini-", window: 1e6 }
];
function getEffectiveContextWindow(model, configuredWindow) {
  if (configuredWindow !== void 0 && Number.isFinite(configuredWindow) && configuredWindow > 0) {
    return Math.max(Math.floor(configuredWindow) - OUTPUT_RESERVE_TOKENS, MIN_EFFECTIVE_CONTEXT_TOKENS);
  }
  if (!model) return DEFAULT_MAX_CONTEXT_TOKENS;
  const normalized = model.toLowerCase();
  for (const { prefix, window } of MODEL_CONTEXT_WINDOWS) {
    if (normalized.includes(prefix)) {
      return Math.max(window - OUTPUT_RESERVE_TOKENS, MIN_EFFECTIVE_CONTEXT_TOKENS);
    }
  }
  return DEFAULT_MAX_CONTEXT_TOKENS;
}

// src/vision.ts
var VISION_RELATED_ERROR_MARKERS = [
  "image_url",
  "unknown variant",
  "invalid content type",
  "does not support image",
  "multimodal",
  "vision"
];
var visionDenyCache = /* @__PURE__ */ new Set();
function getVisionCacheKey(config) {
  return `${config.baseUrl.trim().replace(/\/+$/, "").toLowerCase()}::${config.model.trim().toLowerCase()}`;
}
function isVisionDenied(config) {
  return visionDenyCache.has(getVisionCacheKey(config));
}
function markVisionDenied(config) {
  visionDenyCache.add(getVisionCacheKey(config));
}
function clearVisionDenyCache() {
  visionDenyCache.clear();
}
function isVisionRelatedError(errorText) {
  const lower = errorText.toLowerCase();
  return VISION_RELATED_ERROR_MARKERS.some((marker) => lower.includes(marker));
}
function hasImages(messages) {
  return messages.some((message) => Boolean(message.images && message.images.length > 0));
}

// src/failover.ts
var SEQUENTIAL_FAILOVER_POLICY = {
  mode: "sequential",
  primaryFirst: true,
  overrideFields: ["model", "baseUrl", "apiKey", "provider"],
  inheritedFields: ["temperature", "topP", "maxTokens", "connectTimeoutMs", "idleTimeoutMs"],
  optionalOverrideFields: ["thinking"],
  stopOnAbort: true,
  stopOnContextLength: true,
  stopAfterModelOutput: true,
  recursiveFallbackDisabled: true
};
function buildFallbackConfig(primary, fallback) {
  return {
    ...primary,
    model: fallback.model,
    baseUrl: fallback.baseUrl ?? primary.baseUrl,
    apiKey: fallback.apiKey ?? primary.apiKey,
    provider: fallback.provider ?? primary.provider,
    ..."thinking" in fallback ? { thinking: fallback.thinking } : {},
    fallbackModels: void 0
  };
}

// src/request-builders.ts
function safeParseToolArgs(raw) {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return raw;
  }
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed;
      }
    } catch {
      return {};
    }
  }
  return {};
}
function parseDataUrl(url) {
  const match = /^data:([^;]+);base64,(.+)$/.exec(url);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}
function buildOpenAICompatibleMessages(messages, opts) {
  const result = [];
  const stripImages = opts?.stripImages ?? false;
  const includeAnthropicThinking = opts?.includeAnthropicThinking ?? false;
  const pendingToolPreviewImages = [];
  const flushToolPreviewImages = () => {
    if (pendingToolPreviewImages.length === 0) return;
    const batch = pendingToolPreviewImages.splice(0, pendingToolPreviewImages.length);
    if (stripImages) return;
    const labels = batch.map((img) => img.fileName || "generated.png").join("\u3001");
    const contentParts = [
      { type: "text", text: `[\u5DE5\u5177\u751F\u6210\u56FE\u7247\u9884\u89C8: ${labels}]` }
    ];
    for (const img of batch) {
      contentParts.push({
        type: "image_url",
        image_url: { url: img.dataUrl, detail: "auto" }
      });
    }
    result.push({ role: "user", content: contentParts });
  };
  for (const msg of messages) {
    if (msg.role !== "tool") {
      flushToolPreviewImages();
    }
    if (msg.role === "user" || msg.role === "system") {
      if (msg.images && msg.images.length > 0) {
        if (stripImages) {
          const placeholders = msg.images.map((img) => `[\u56FE\u7247: ${img.fileName || "\u9644\u4EF6"}\uFF08\u5F53\u524D\u6A21\u578B\u4E0D\u652F\u6301\u89C6\u89C9\u8BC6\u522B\uFF0C\u65E0\u6CD5\u76F4\u63A5\u67E5\u770B\u56FE\u7247\u5185\u5BB9\uFF09]`).join(" ");
          const text = [msg.content, placeholders].filter(Boolean).join("\n");
          result.push({ role: msg.role, content: text });
        } else {
          const contentParts = [];
          if (msg.content) contentParts.push({ type: "text", text: msg.content });
          for (const img of msg.images) {
            contentParts.push({
              type: "image_url",
              image_url: { url: img.dataUrl, detail: "auto" }
            });
          }
          result.push({ role: msg.role, content: contentParts });
        }
      } else {
        result.push({ role: msg.role, content: msg.content });
      }
    } else if (msg.role === "assistant") {
      if (!msg.content && (!msg.toolCalls || msg.toolCalls.length === 0)) continue;
      const apiMsg = { role: "assistant" };
      if (msg.content) apiMsg.content = msg.content;
      if (msg.toolCalls && msg.toolCalls.length > 0) {
        if (msg.reasoning) apiMsg.reasoning_content = msg.reasoning;
        if (includeAnthropicThinking && msg.thinkingBlocks && msg.thinkingBlocks.length > 0) {
          apiMsg._thinkingBlocks = msg.thinkingBlocks;
        }
        apiMsg.tool_calls = msg.toolCalls.map((tc) => ({
          id: tc.id,
          type: "function",
          function: { name: tc.name, arguments: tc.arguments || "{}" }
        }));
      }
      result.push(apiMsg);
    } else if (msg.role === "tool") {
      result.push({
        role: "tool",
        tool_call_id: msg.toolCallId,
        ...msg.name ? { name: msg.name } : {},
        content: msg.content
      });
      if (msg.images && msg.images.length > 0) {
        for (const img of msg.images) {
          pendingToolPreviewImages.push({ dataUrl: img.dataUrl, fileName: img.fileName });
        }
      }
    }
  }
  flushToolPreviewImages();
  return result;
}
function appendExamplesToDescription(tool) {
  if (!tool.inputExamples || tool.inputExamples.length === 0) return tool.description;
  const examples = tool.inputExamples.map((example, index) => `\u793A\u4F8B ${index + 1}\uFF1A${JSON.stringify(example)}`).join("\n");
  return `${tool.description}

\u8F93\u5165\u793A\u4F8B\uFF1A
${examples}`;
}
function toOpenAITool(tool) {
  return {
    type: "function",
    function: {
      name: tool.name,
      description: appendExamplesToDescription(tool),
      parameters: tool.parameters
    }
  };
}
function buildToolResultMessages(results) {
  return results.map((r) => ({
    role: "tool",
    toolCallId: r.callId,
    content: r.content
  }));
}
function buildOpenAIRequest(input) {
  const { config, messages, tools, responseFormat, stream = true, includeStreamOptions = true } = input;
  const body = {
    model: config.model,
    messages: buildOpenAICompatibleMessages(messages, { stripImages: input.stripImages }),
    stream,
    ...stream && includeStreamOptions ? { stream_options: { include_usage: true } } : {}
  };
  if (config.temperature !== void 0) body.temperature = config.temperature;
  if (config.topP !== void 0) body.top_p = config.topP;
  if (config.maxTokens !== void 0) body.max_tokens = config.maxTokens;
  if (config.thinking) body.thinking = config.thinking;
  if (responseFormat && responseFormat.type !== "text") body.response_format = responseFormat;
  if (tools && tools.length > 0) body.tools = tools.map(toOpenAITool);
  return {
    url: appendApiPath(config.baseUrl, "chat/completions"),
    headers: {
      "Content-Type": "application/json",
      ...config.apiKey.trim() ? { Authorization: `Bearer ${config.apiKey}` } : {}
    },
    body
  };
}
function convertContentForAnthropic(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return content ?? "";
  return content.map((part) => {
    if (!part || typeof part !== "object") return part;
    const p = part;
    if (p.type === "text") {
      return { type: "text", text: String(p.text ?? "") };
    }
    if (p.type === "image_url") {
      const imgUrl = p.image_url?.url;
      if (typeof imgUrl === "string") {
        const parsed = parseDataUrl(imgUrl);
        if (parsed) {
          return {
            type: "image",
            source: { type: "base64", media_type: parsed.mimeType, data: parsed.data }
          };
        }
        return {
          type: "image",
          source: { type: "url", url: imgUrl }
        };
      }
    }
    return p;
  });
}
function toAnthropicBlocks(content) {
  if (Array.isArray(content)) return content;
  if (typeof content === "string" && content) return [{ type: "text", text: content }];
  return [];
}
function pushAnthropicMessage(apiMessages, role, content) {
  const last = apiMessages[apiMessages.length - 1];
  if (last && last.role === role) {
    last.content = [...toAnthropicBlocks(last.content), ...toAnthropicBlocks(content)];
    return;
  }
  apiMessages.push({ role, content });
}
function buildAnthropicRequest(input) {
  const { config, tools, enablePromptCache = false, stripImages = false, stream = true } = input;
  const intermediate = buildOpenAICompatibleMessages(input.messages, {
    stripImages,
    includeAnthropicThinking: true
  });
  const openaiTools = tools ? tools.map(toOpenAITool) : void 0;
  const systemMessages = intermediate.filter((m) => m.role === "system");
  const nonSystemMessages = intermediate.filter((m) => m.role !== "system");
  const apiMessages = [];
  for (const m of nonSystemMessages) {
    if (m.role === "assistant" && m.tool_calls) {
      const toolUse = m.tool_calls.map((tc) => {
        const fn = tc.function;
        return {
          type: "tool_use",
          id: tc.id,
          name: fn?.name,
          input: safeParseToolArgs(fn?.arguments)
        };
      });
      const content = [];
      if (Array.isArray(m._thinkingBlocks)) {
        for (const tb of m._thinkingBlocks) {
          if (tb?.type === "thinking" && typeof tb.thinking === "string" && typeof tb.signature === "string" && tb.signature) {
            content.push({ type: "thinking", thinking: tb.thinking, signature: tb.signature });
          } else if (tb?.type === "redacted_thinking" && typeof tb.data === "string" && tb.data) {
            content.push({ type: "redacted_thinking", data: tb.data });
          }
        }
      }
      if (typeof m.content === "string" && m.content) {
        content.push({ type: "text", text: m.content });
      } else if (Array.isArray(m.content)) {
        const converted2 = convertContentForAnthropic(m.content);
        if (Array.isArray(converted2)) content.push(...converted2);
      }
      content.push(...toolUse);
      pushAnthropicMessage(apiMessages, "assistant", content);
      continue;
    }
    if (m.role === "tool") {
      const toolResultBlock = {
        type: "tool_result",
        tool_use_id: m.tool_call_id,
        content: typeof m.content === "string" ? m.content : JSON.stringify(m.content ?? "")
      };
      pushAnthropicMessage(apiMessages, "user", [toolResultBlock]);
      continue;
    }
    const role = m.role === "assistant" ? "assistant" : "user";
    const converted = convertContentForAnthropic(m.content);
    if (role === "assistant" && (converted === "" || Array.isArray(converted) && converted.length === 0)) {
      continue;
    }
    pushAnthropicMessage(apiMessages, role, converted);
  }
  if (apiMessages.length > 0 && apiMessages[0].role === "assistant") {
    apiMessages.unshift({ role: "user", content: "." });
  }
  if (enablePromptCache && apiMessages.length >= 2) {
    const targetMsg = apiMessages[apiMessages.length - 2];
    if (typeof targetMsg.content === "string") {
      targetMsg.content = [{ type: "text", text: targetMsg.content, cache_control: { type: "ephemeral" } }];
    } else if (Array.isArray(targetMsg.content) && targetMsg.content.length > 0) {
      const blocks = targetMsg.content.map(
        (block) => block && typeof block === "object" ? { ...block } : block
      );
      const lastBlock = blocks[blocks.length - 1];
      if (lastBlock && typeof lastBlock === "object") {
        lastBlock.cache_control = { type: "ephemeral" };
      }
      targetMsg.content = blocks;
    }
  }
  const body = {
    model: config.model,
    messages: apiMessages,
    max_tokens: config.maxTokens || 4096,
    stream
  };
  if (systemMessages.length > 0) {
    const systemText = systemMessages.map((m) => m.content).join("\n\n");
    body.system = enablePromptCache ? [{ type: "text", text: systemText, cache_control: { type: "ephemeral" } }] : systemText;
  }
  if (config.temperature !== void 0) body.temperature = config.temperature;
  if (config.topP !== void 0) body.top_p = config.topP;
  if (config.thinking?.type === "enabled") {
    body.thinking = {
      type: "enabled",
      ...config.thinking.budget_tokens ? { budget_tokens: config.thinking.budget_tokens } : {}
    };
  }
  if (openaiTools && openaiTools.length > 0) {
    const mapped = openaiTools.map((t) => {
      const fn = t.function;
      return {
        name: fn.name,
        description: fn.description,
        input_schema: fn.parameters
      };
    });
    if (enablePromptCache && mapped.length > 0) {
      mapped[mapped.length - 1].cache_control = { type: "ephemeral" };
    }
    body.tools = mapped;
  }
  const headers = {
    "Content-Type": "application/json",
    "x-api-key": config.apiKey,
    "anthropic-version": "2023-06-01"
  };
  if (enablePromptCache) {
    headers["anthropic-beta"] = "prompt-caching-2024-07-31";
  }
  return {
    url: appendApiPath(config.baseUrl, "v1/messages", config.exactBaseUrl),
    headers,
    body
  };
}
function convertContentToGeminiParts(content) {
  if (typeof content === "string") {
    return content ? [{ text: content }] : [];
  }
  if (!Array.isArray(content)) return [];
  const parts = [];
  for (const part of content) {
    if (!part || typeof part !== "object") continue;
    const p = part;
    if (p.type === "text" && typeof p.text === "string") {
      parts.push({ text: p.text });
    } else if (p.type === "image_url") {
      const imgUrl = p.image_url?.url;
      if (typeof imgUrl === "string") {
        const parsed = parseDataUrl(imgUrl);
        if (parsed) {
          parts.push({ inlineData: { mimeType: parsed.mimeType, data: parsed.data } });
        }
      }
    }
  }
  return parts;
}
function buildGeminiRequest(input) {
  const { config, tools, responseFormat, stripImages = false, stream = true } = input;
  const intermediate = buildOpenAICompatibleMessages(input.messages, { stripImages });
  const openaiTools = tools ? tools.map(toOpenAITool) : void 0;
  const systemInstruction = intermediate.filter((m) => m.role === "system").map((m) => String(m.content ?? "")).filter(Boolean).join("\n\n");
  const toolCallNameById = /* @__PURE__ */ new Map();
  const contents = [];
  const pushGeminiContent = (role, parts) => {
    const safeParts = parts.length > 0 ? parts : [{ text: "" }];
    const last = contents[contents.length - 1];
    if (last && last.role === role) {
      last.parts.push(...safeParts);
    } else {
      contents.push({ role, parts: safeParts });
    }
  };
  for (const m of intermediate) {
    if (m.role === "system") continue;
    if (m.role === "assistant") {
      const parts = convertContentToGeminiParts(m.content);
      if (Array.isArray(m.tool_calls)) {
        for (const tc of m.tool_calls) {
          const fn = tc.function;
          const name = typeof fn?.name === "string" ? fn.name : "";
          if (tc.id && name) toolCallNameById.set(String(tc.id), name);
          parts.push({
            functionCall: {
              name,
              args: safeParseToolArgs(fn?.arguments)
            }
          });
        }
      }
      pushGeminiContent("model", parts);
      continue;
    }
    if (m.role === "tool") {
      const toolName = (m.tool_call_id ? toolCallNameById.get(String(m.tool_call_id)) : void 0) || (typeof m.name === "string" && m.name ? m.name : "tool");
      pushGeminiContent("user", [{
        functionResponse: {
          name: toolName,
          response: {
            result: typeof m.content === "string" ? m.content : JSON.stringify(m.content ?? "")
          }
        }
      }]);
      continue;
    }
    pushGeminiContent("user", convertContentToGeminiParts(m.content));
  }
  const generationConfig = {
    ...config.temperature !== void 0 ? { temperature: config.temperature } : {},
    ...config.topP !== void 0 ? { topP: config.topP } : {},
    ...config.maxTokens !== void 0 ? { maxOutputTokens: config.maxTokens } : {},
    ...responseFormat && responseFormat.type !== "text" ? { responseMimeType: "application/json" } : {}
  };
  const body = {
    contents,
    ...Object.keys(generationConfig).length ? { generationConfig } : {}
  };
  if (systemInstruction) {
    body.systemInstruction = { parts: [{ text: systemInstruction }] };
  }
  if (openaiTools && openaiTools.length > 0) {
    body.tools = [{
      functionDeclarations: openaiTools.map((t) => {
        const fn = t.function;
        return {
          name: fn.name,
          description: fn.description,
          parameters: fn.parameters
        };
      })
    }];
  }
  const model = encodeURIComponent(config.model || "gemini-2.5-flash");
  const action = stream ? "streamGenerateContent" : "generateContent";
  const suffix = stream ? "?alt=sse" : "";
  return {
    url: `${appendApiPath(config.baseUrl, `v1beta/models/${model}:${action}`, config.exactBaseUrl)}${suffix}`,
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": config.apiKey
    },
    body
  };
}

// src/stream.ts
function extractOpenAICacheTokens(u) {
  const details = u.prompt_tokens_details && typeof u.prompt_tokens_details === "object" ? u.prompt_tokens_details : void 0;
  const rawRead = details?.cached_tokens ?? u.prompt_cache_hit_tokens ?? u.cache_read_input_tokens;
  const rawCreation = u.cache_creation_input_tokens ?? details?.cache_creation_tokens;
  const cacheReadTokens = typeof rawRead === "number" && Number.isFinite(rawRead) && rawRead > 0 ? rawRead : void 0;
  const cacheCreationTokens = typeof rawCreation === "number" && Number.isFinite(rawCreation) && rawCreation > 0 ? rawCreation : void 0;
  return {
    ...cacheReadTokens !== void 0 ? { cacheReadTokens } : {},
    ...cacheCreationTokens !== void 0 ? { cacheCreationTokens } : {}
  };
}
async function sleepWithSignal(ms, signal) {
  if (ms <= 0) return;
  if (signal?.aborted) {
    const err = new Error("The operation was aborted");
    err.name = "AbortError";
    throw err;
  }
  await new Promise((resolve, reject) => {
    let settled = false;
    const onAbort = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const err = new Error("The operation was aborted");
      err.name = "AbortError";
      reject(err);
    };
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
async function fetchWithConnectTimeout(fetchImpl, url, init, userSignal, timeoutMs = STREAM_CONNECT_TIMEOUT_MS) {
  const timeoutController = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    timeoutController.abort();
  }, timeoutMs);
  const onUserAbort = () => timeoutController.abort();
  if (userSignal) {
    if (userSignal.aborted) {
      clearTimeout(timer);
      timeoutController.abort();
    } else {
      userSignal.addEventListener("abort", onUserAbort, { once: true });
    }
  }
  try {
    timeoutController.signal.throwIfAborted();
    return await fetchImpl(url, { ...init, signal: timeoutController.signal });
  } catch (err) {
    if (timedOut && !userSignal?.aborted) {
      throw new LLMError({
        message: `LLM stream connect timed out after ${timeoutMs}ms`,
        code: "timeout",
        status: 504,
        retryable: true,
        cause: err
      });
    }
    throw err;
  } finally {
    clearTimeout(timer);
    userSignal?.removeEventListener("abort", onUserAbort);
  }
}
async function readChunkWithIdleTimeout(reader, userSignal, idleTimeoutMs = STREAM_IDLE_TIMEOUT_MS) {
  if (userSignal?.aborted) {
    const abortErr = new Error("The operation was aborted");
    abortErr.name = "AbortError";
    throw abortErr;
  }
  let timer;
  let onAbort;
  try {
    return await Promise.race([
      reader.read(),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(new LLMError({
            message: `LLM stream stalled (no chunk for ${idleTimeoutMs}ms)`,
            code: "timeout",
            status: 504,
            retryable: true
          }));
        }, idleTimeoutMs);
        if (userSignal) {
          onAbort = () => {
            const abortErr = new Error("The operation was aborted");
            abortErr.name = "AbortError";
            reject(abortErr);
          };
          userSignal.addEventListener("abort", onAbort, { once: true });
        }
      })
    ]);
  } finally {
    if (timer) clearTimeout(timer);
    if (userSignal && onAbort) userSignal.removeEventListener("abort", onAbort);
  }
}
var streamOptionsDenyCache = /* @__PURE__ */ new Set();
function streamOptionsCacheKey(config) {
  return `${config.baseUrl.trim().replace(/\/+$/, "").toLowerCase()}::${config.model.trim().toLowerCase()}`;
}
function clearStreamOptionsDenyCache() {
  streamOptionsDenyCache.clear();
}
function isStreamOptionsUnsupportedError(status, errorBody) {
  if (status !== 400 && status !== 422) return false;
  const lower = errorBody.toLowerCase();
  return lower.includes("stream_options") || lower.includes("include_usage");
}
async function* streamOpenAIOnce(options, fetchImpl) {
  const { config, messages, tools, responseFormat, signal } = options;
  const connectTimeoutMs = config.connectTimeoutMs ?? STREAM_CONNECT_TIMEOUT_MS;
  const idleTimeoutMs = config.idleTimeoutMs ?? STREAM_IDLE_TIMEOUT_MS;
  let stripImages = isVisionDenied(config) || !hasImages(messages);
  let includeStreamOptions = !streamOptionsDenyCache.has(streamOptionsCacheKey(config));
  const doFetch = () => {
    const req = buildOpenAIRequest({
      config,
      messages,
      tools,
      responseFormat,
      stripImages,
      stream: true,
      includeStreamOptions
    });
    return fetchWithConnectTimeout(
      fetchImpl,
      req.url,
      { method: "POST", headers: req.headers, body: JSON.stringify(req.body) },
      signal,
      connectTimeoutMs
    );
  };
  let response = await doFetch();
  for (let downgrade = 0; downgrade < 2 && !response.ok; downgrade += 1) {
    const errorBody = await response.text();
    if (includeStreamOptions && isStreamOptionsUnsupportedError(response.status, errorBody)) {
      streamOptionsDenyCache.add(streamOptionsCacheKey(config));
      includeStreamOptions = false;
      response = await doFetch();
      continue;
    }
    if (!stripImages && hasImages(messages) && isVisionRelatedError(errorBody)) {
      markVisionDenied(config);
      stripImages = true;
      response = await doFetch();
      continue;
    }
    throw createHttpLLMError("OpenAI", response.status, errorBody, parseRetryAfterMs(response));
  }
  if (!response.ok) {
    const errorBody = await response.text();
    throw createHttpLLMError("OpenAI", response.status, errorBody, parseRetryAfterMs(response));
  }
  const reader = response.body?.getReader();
  if (!reader) {
    throw new LLMError({ message: "\u6A21\u578B\u54CD\u5E94\u6D41\u4E0D\u53EF\u8BFB", code: "network", retryable: true });
  }
  const decoder = new TextDecoder();
  let buffer = "";
  let contentAcc = "";
  let reasoningAcc = "";
  const toolCallsAcc = /* @__PURE__ */ new Map();
  let usage = null;
  let stopReason;
  try {
    stream: while (true) {
      const { done, value } = await readChunkWithIdleTimeout(reader, signal, idleTimeoutMs);
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = done ? "" : lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith("data:")) continue;
        const data = trimmed.slice(5).trimStart();
        if (data === "[DONE]") {
          stopReason ??= toolCallsAcc.size ? "tool_calls" : "stop";
          break stream;
        }
        if (!data) continue;
        const parsed = parseFrame(data);
        const u = parsed.usage;
        if (u) {
          const prev = usage;
          const promptNum = typeof u.prompt_tokens === "number" ? u.prompt_tokens : 0;
          const completionNum = typeof u.completion_tokens === "number" ? u.completion_tokens : 0;
          const cache = extractOpenAICacheTokens(u);
          const nextCacheRead = cache.cacheReadTokens ?? prev?.cacheReadTokens;
          const nextCacheCreation = cache.cacheCreationTokens ?? prev?.cacheCreationTokens;
          usage = {
            promptTokens: promptNum > 0 ? promptNum : prev?.promptTokens ?? 0,
            completionTokens: completionNum > 0 ? completionNum : prev?.completionTokens ?? 0,
            ...nextCacheRead !== void 0 ? { cacheReadTokens: nextCacheRead } : {},
            ...nextCacheCreation !== void 0 ? { cacheCreationTokens: nextCacheCreation } : {}
          };
        }
        const choices = parsed.choices;
        if (!choices || choices.length === 0) continue;
        const finishReason = choices[0].finish_reason;
        if (finishReason) stopReason = finishReason;
        const delta = choices[0].delta;
        if (!delta) continue;
        const textContent = delta.content;
        if (textContent) {
          contentAcc += textContent;
          yield { type: "text", content: textContent };
        }
        const reasoning = delta.reasoning_content;
        if (reasoning) {
          reasoningAcc += reasoning;
          yield { type: "thinking", content: reasoning };
        }
        const tcDeltas = delta.tool_calls;
        if (tcDeltas) {
          for (const tcDelta of tcDeltas) {
            const index = Number(tcDelta.index ?? 0);
            const fn = tcDelta.function;
            const existing = toolCallsAcc.get(index);
            const idChunk = tcDelta.id || "";
            const nameChunk = fn?.name || "";
            const argChunk = fn?.arguments || "";
            if (!existing) {
              toolCallsAcc.set(index, { id: idChunk, name: nameChunk, arguments: argChunk });
              yield {
                type: "tool_call_delta",
                index,
                ...idChunk ? { id: idChunk } : {},
                ...nameChunk ? { name: nameChunk } : {},
                argumentsDelta: argChunk
              };
            } else {
              if (idChunk && !existing.id) existing.id = idChunk;
              if (nameChunk && !existing.name) existing.name = nameChunk;
              if (argChunk) existing.arguments += argChunk;
              if (idChunk || nameChunk || argChunk) {
                yield {
                  type: "tool_call_delta",
                  index,
                  ...idChunk ? { id: idChunk } : {},
                  ...nameChunk ? { name: nameChunk } : {},
                  argumentsDelta: argChunk
                };
              }
            }
          }
        }
      }
      if (done) break stream;
    }
    if (!stopReason) throw new LLMError({ message: "\u6A21\u578B\u54CD\u5E94\u6D41\u63D0\u524D\u7ED3\u675F", code: "network", retryable: true });
  } finally {
    await reader.cancel().catch(() => {
    });
    reader.releaseLock();
  }
  if (usage) yield { type: "usage", usage };
  const toolCalls = Array.from(toolCallsAcc.entries()).sort(([a], [b]) => a - b).map(([, tc]) => ({ id: tc.id, name: tc.name, arguments: tc.arguments || "{}" }));
  return {
    content: contentAcc || null,
    toolCalls,
    usage,
    reasoning: reasoningAcc || void 0,
    stopReason
  };
}
async function* streamAnthropicOnce(options, fetchImpl) {
  const { config, messages, tools, enablePromptCache, signal } = options;
  const connectTimeoutMs = config.connectTimeoutMs ?? STREAM_CONNECT_TIMEOUT_MS;
  const idleTimeoutMs = config.idleTimeoutMs ?? STREAM_IDLE_TIMEOUT_MS;
  const stripImages = isVisionDenied(config) || !hasImages(messages);
  const req = buildAnthropicRequest({
    config,
    messages,
    tools,
    enablePromptCache,
    stripImages,
    stream: true
  });
  const response = await fetchWithConnectTimeout(
    fetchImpl,
    req.url,
    { method: "POST", headers: req.headers, body: JSON.stringify(req.body) },
    signal,
    connectTimeoutMs
  );
  if (!response.ok) {
    const errorBody = await response.text();
    throw createHttpLLMError("Anthropic", response.status, errorBody, parseRetryAfterMs(response));
  }
  const reader = response.body?.getReader();
  if (!reader) {
    throw new LLMError({ message: "\u6A21\u578B\u54CD\u5E94\u6D41\u4E0D\u53EF\u8BFB", code: "network", retryable: true });
  }
  const decoder = new TextDecoder();
  let buffer = "";
  let contentAcc = "";
  let reasoningAcc = "";
  const thinkingBlocksAcc = /* @__PURE__ */ new Map();
  const toolCallsAcc = /* @__PURE__ */ new Map();
  let usage = null;
  let stopReason;
  try {
    stream: while (true) {
      const { done, value } = await readChunkWithIdleTimeout(reader, signal, idleTimeoutMs);
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = done ? "" : lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith("data:")) continue;
        const data = trimmed.slice(5).trimStart();
        if (!data) continue;
        const parsed = parseFrame(data, true);
        const eventType = parsed.type;
        if (eventType === "message_stop") {
          stopReason ??= toolCallsAcc.size ? "tool_calls" : "stop";
          break stream;
        }
        if (eventType === "error") {
          const errObj = parsed.error;
          const errType = typeof errObj?.type === "string" ? errObj.type : "api_error";
          const errMsg = typeof errObj?.message === "string" ? errObj.message : "Anthropic stream error";
          const status = errType === "overloaded_error" ? 529 : errType === "rate_limit_error" ? 429 : 500;
          throw new LLMError({
            message: `Anthropic stream error (${errType}): ${errMsg}`,
            status
          });
        }
        if (eventType === "content_block_start") {
          const contentBlock = parsed.content_block;
          const blockIdx = typeof parsed.index === "number" ? parsed.index : Number(parsed.index);
          if (contentBlock?.type === "thinking") {
            thinkingBlocksAcc.set(blockIdx, {
              type: "thinking",
              thinking: typeof contentBlock.thinking === "string" ? contentBlock.thinking : "",
              ...typeof contentBlock.signature === "string" ? { signature: contentBlock.signature } : {}
            });
          } else if (contentBlock?.type === "redacted_thinking" && typeof contentBlock.data === "string") {
            thinkingBlocksAcc.set(blockIdx, { type: "redacted_thinking", data: contentBlock.data });
          }
          if (contentBlock?.type === "tool_use") {
            const idx = String(parsed.index);
            const initialArgs = contentBlock.input && typeof contentBlock.input === "object" && Object.keys(contentBlock.input).length > 0 ? JSON.stringify(contentBlock.input) : "";
            toolCallsAcc.set(idx, {
              id: contentBlock.id,
              name: contentBlock.name,
              arguments: initialArgs
            });
            yield {
              type: "tool_call_delta",
              index: Number(idx),
              id: contentBlock.id,
              name: contentBlock.name,
              argumentsDelta: initialArgs
            };
          }
        }
        if (eventType === "content_block_delta") {
          const delta = parsed.delta;
          if (delta?.type === "text_delta" && typeof delta.text === "string") {
            contentAcc += delta.text;
            yield { type: "text", content: delta.text };
          }
          if (delta?.type === "thinking_delta" && typeof delta.thinking === "string" && delta.thinking) {
            reasoningAcc += delta.thinking;
            const blockIdx = typeof parsed.index === "number" ? parsed.index : Number(parsed.index);
            const existing = thinkingBlocksAcc.get(blockIdx);
            if (existing && existing.type === "thinking") {
              existing.thinking += delta.thinking;
            } else {
              thinkingBlocksAcc.set(blockIdx, { type: "thinking", thinking: delta.thinking });
            }
            yield { type: "thinking", content: delta.thinking };
          }
          if (delta?.type === "signature_delta" && typeof delta.signature === "string" && delta.signature) {
            const blockIdx = typeof parsed.index === "number" ? parsed.index : Number(parsed.index);
            const existing = thinkingBlocksAcc.get(blockIdx);
            if (existing && existing.type === "thinking") {
              existing.signature = (existing.signature ?? "") + delta.signature;
            }
          }
          if (delta?.type === "input_json_delta") {
            const partial = delta.partial_json || "";
            const toolIdx = String(parsed.index);
            const existing = toolCallsAcc.get(toolIdx);
            if (existing) {
              existing.arguments += partial;
              yield { type: "tool_call_delta", index: Number(toolIdx), argumentsDelta: partial };
            }
          }
        }
        if (eventType === "message_start") {
          const msg = parsed.message;
          const u = msg?.usage;
          if (u) {
            const cacheRead = u.cache_read_input_tokens ?? 0;
            const cacheCreate = u.cache_creation_input_tokens ?? 0;
            usage = {
              promptTokens: (u.input_tokens ?? 0) + cacheRead + cacheCreate,
              completionTokens: u.output_tokens ?? 0,
              ...u.cache_read_input_tokens !== void 0 ? { cacheReadTokens: u.cache_read_input_tokens } : {},
              ...u.cache_creation_input_tokens !== void 0 ? { cacheCreationTokens: u.cache_creation_input_tokens } : {}
            };
          }
        }
        if (eventType === "message_delta") {
          const delta = parsed.delta;
          if (typeof delta?.stop_reason === "string") stopReason = delta.stop_reason;
          const u = parsed.usage;
          if (u) {
            const prev = usage;
            usage = {
              ...prev ?? { promptTokens: 0, completionTokens: 0 },
              completionTokens: u.output_tokens > 0 ? u.output_tokens : prev?.completionTokens ?? 0
            };
          }
        }
        if (eventType === "message_stop") {
          stopReason ??= toolCallsAcc.size ? "tool_calls" : "stop";
          break stream;
        }
      }
      if (done) break stream;
    }
    if (!stopReason) throw new LLMError({ message: "\u6A21\u578B\u54CD\u5E94\u6D41\u63D0\u524D\u7ED3\u675F", code: "network", retryable: true });
  } finally {
    await reader.cancel().catch(() => {
    });
    reader.releaseLock();
  }
  if (usage) yield { type: "usage", usage };
  const toolCalls = Array.from(toolCallsAcc.values()).map((tc) => ({
    id: tc.id,
    name: tc.name,
    arguments: tc.arguments || "{}"
  }));
  const thinkingBlocks = Array.from(thinkingBlocksAcc.entries()).sort(([a], [b]) => a - b).map(([, block]) => block);
  return {
    content: contentAcc || null,
    toolCalls,
    usage,
    reasoning: reasoningAcc || void 0,
    ...thinkingBlocks.length > 0 ? { thinkingBlocks } : {},
    stopReason
  };
}
async function* streamGeminiOnce(options, fetchImpl) {
  const { config, messages, tools, responseFormat, signal } = options;
  const connectTimeoutMs = config.connectTimeoutMs ?? STREAM_CONNECT_TIMEOUT_MS;
  const idleTimeoutMs = config.idleTimeoutMs ?? STREAM_IDLE_TIMEOUT_MS;
  const stripImages = isVisionDenied(config) || !hasImages(messages);
  const req = buildGeminiRequest({
    config,
    messages,
    tools,
    responseFormat,
    stripImages,
    stream: true
  });
  const response = await fetchWithConnectTimeout(
    fetchImpl,
    req.url,
    { method: "POST", headers: req.headers, body: JSON.stringify(req.body) },
    signal,
    connectTimeoutMs
  );
  if (!response.ok) {
    const errorBody = await response.text();
    throw createHttpLLMError("Gemini", response.status, errorBody, parseRetryAfterMs(response));
  }
  const reader = response.body?.getReader();
  if (!reader) {
    throw new LLMError({ message: "\u6A21\u578B\u54CD\u5E94\u6D41\u4E0D\u53EF\u8BFB", code: "network", retryable: true });
  }
  const decoder = new TextDecoder();
  let buffer = "";
  let contentAcc = "";
  let reasoningAcc = "";
  const toolCallsAcc = /* @__PURE__ */ new Map();
  let usage = null;
  let stopReason;
  try {
    stream: while (true) {
      const { done, value } = await readChunkWithIdleTimeout(reader, signal, idleTimeoutMs);
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = done ? "" : lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith("data:")) continue;
        const data = trimmed.slice(5).trimStart();
        if (!data) continue;
        const parsed = parseFrame(data);
        const candidates = parsed.candidates;
        if (candidates && candidates.length > 0) {
          const finishReason = candidates[0].finishReason;
          if (finishReason) {
            stopReason = finishReason === "MAX_TOKENS" ? "max_tokens" : finishReason.toLowerCase();
          }
          const content = candidates[0].content;
          const parts = content?.parts;
          if (parts) {
            for (const part of parts) {
              if (typeof part.text === "string" && part.text) {
                if (part.thought === true) {
                  reasoningAcc += part.text;
                  yield { type: "thinking", content: part.text };
                } else {
                  contentAcc += part.text;
                  yield { type: "text", content: part.text };
                }
              }
              if (part.functionCall) {
                const fc = part.functionCall;
                const idx = toolCallsAcc.size;
                const id = `gemini_call_${idx}`;
                const name = String(fc.name ?? "");
                const fnArgs = JSON.stringify(fc.args ?? {});
                toolCallsAcc.set(idx, { id, name, arguments: fnArgs });
                yield { type: "tool_call_delta", index: idx, id, name, argumentsDelta: fnArgs };
              }
            }
          }
        }
        const usageMeta = parsed.usageMetadata;
        if (usageMeta) usage = extractGeminiUsage(usageMeta) ?? usage;
      }
      if (done) break stream;
    }
    if (!stopReason) throw new LLMError({ message: "\u6A21\u578B\u54CD\u5E94\u6D41\u63D0\u524D\u7ED3\u675F", code: "network", retryable: true });
  } finally {
    await reader.cancel().catch(() => {
    });
    reader.releaseLock();
  }
  if (usage) yield { type: "usage", usage };
  const toolCalls = Array.from(toolCallsAcc.values()).map((tc) => ({
    id: tc.id,
    name: tc.name,
    arguments: tc.arguments || "{}"
  }));
  return {
    content: contentAcc || null,
    toolCalls,
    usage,
    reasoning: reasoningAcc || void 0,
    stopReason
  };
}
function resolveRetryPolicy(policy) {
  if (policy === false) return { maxRetries: 0, baseDelayMs: 0, maxDelayMs: 0 };
  return {
    maxRetries: policy?.maxRetries ?? 2,
    baseDelayMs: policy?.baseDelayMs ?? 400,
    maxDelayMs: policy?.maxDelayMs ?? 1e4
  };
}
function parseFrame(data, anthropic = false) {
  let frame;
  try {
    frame = JSON.parse(data);
  } catch {
    throw new LLMError({ message: "\u6A21\u578B\u54CD\u5E94\u4E8B\u4EF6\u683C\u5F0F\u9519\u8BEF", code: "invalid_json", retryable: false });
  }
  if (!frame || typeof frame !== "object" || Array.isArray(frame)) {
    throw new LLMError({ message: "\u6A21\u578B\u54CD\u5E94\u4E8B\u4EF6\u7ED3\u6784\u9519\u8BEF", code: "invalid_json", retryable: false });
  }
  const parsed = frame;
  if ((parsed.error || parsed.type === "error") && !(anthropic && parsed.type === "error")) {
    throw new LLMError({ message: "\u6A21\u578B\u670D\u52A1\u8FD4\u56DE\u6D41\u5185\u9519\u8BEF", code: "server", retryable: true });
  }
  return parsed;
}
async function* streamChat(options) {
  return yield* runChat(options, false);
}
async function* runChat(options, requireText) {
  let reported = false;
  const report = (event) => {
    try {
      reported = true;
      void Promise.resolve(options.onUsage?.({ ...event, vendor: detectServiceVendor(lastAttemptedConfig.baseUrl) })).catch(() => {
      });
    } catch {
    }
  };
  const fetchImpl = options.fetchImpl ?? fetch;
  const retryPolicy = resolveRetryPolicy(options.retry);
  const fallbacks = options.config.fallbackModels ?? [];
  const candidates = [
    { ...options.config, fallbackModels: void 0 },
    ...fallbacks.map((fb) => buildFallbackConfig(options.config, fb))
  ];
  const totalStartedAt = Date.now();
  let modelOutputStarted = false;
  let lastAttemptedConfig = candidates[0];
  const cannotRecover = (err) => modelOutputStarted || options.signal?.aborted || isAbortError(err) || isContextLengthError(err);
  async function* runSingleConfigWithRetry(activeConfig) {
    const provider = detectProvider(activeConfig);
    let firstTokenMs;
    for (let attempt = 0; attempt <= retryPolicy.maxRetries; attempt += 1) {
      options.signal?.throwIfAborted();
      if (!hasLLMAuthentication({ ...activeConfig, fallbackModels: void 0 })) {
        throw new LLMError({
          message: "\u8BF7\u5148\u914D\u7F6E\u6A21\u578B API Key",
          code: "missing_key",
          retryable: false
        });
      }
      const attemptStartedAt = Date.now();
      firstTokenMs = void 0;
      const attemptOptions = { ...options, config: activeConfig };
      const gen = provider === "anthropic" ? streamAnthropicOnce(attemptOptions, fetchImpl) : provider === "gemini" ? streamGeminiOnce(attemptOptions, fetchImpl) : streamOpenAIOnce(attemptOptions, fetchImpl);
      try {
        while (true) {
          const next = await gen.next();
          if (next.done) {
            return {
              ...next.value,
              provider,
              model: activeConfig.model,
              durationMs: Math.max(0, Date.now() - attemptStartedAt),
              ...firstTokenMs !== void 0 ? { firstTokenMs } : {}
            };
          }
          modelOutputStarted = true;
          if (firstTokenMs === void 0 && (next.value.type === "text" || next.value.type === "thinking" || next.value.type === "tool_call_delta")) {
            firstTokenMs = Math.max(0, Date.now() - attemptStartedAt);
          }
          yield next.value;
        }
      } catch (err) {
        const shouldRetry = !cannotRecover(err) && isRetryableLLMError(err) && attempt < retryPolicy.maxRetries;
        if (!shouldRetry) throw err;
        const retryAfter = err instanceof LLMError ? err.retryAfterMs : void 0;
        const backoff = Math.min(retryPolicy.maxDelayMs, retryPolicy.baseDelayMs * 2 ** attempt);
        await sleepWithSignal(retryAfter ?? backoff, options.signal);
      } finally {
        await gen.return(void 0).catch(() => {
        });
      }
    }
    throw new LLMError({ message: "\u6A21\u578B\u8C03\u7528\u91CD\u8BD5\u8017\u5C3D", code: "unknown", retryable: false });
  }
  try {
    for (let idx = 0; idx < candidates.length; idx += 1) {
      const candidate = candidates[idx];
      lastAttemptedConfig = candidate;
      try {
        const result = yield* runSingleConfigWithRetry(candidate);
        if (!result.content?.trim() && (requireText || !result.toolCalls?.length)) {
          throw new LLMError({ message: "\u6A21\u578B\u8FD4\u56DE\u5185\u5BB9\u4E3A\u7A7A", code: "empty_response", retryable: false });
        }
        report({
          caller: options.caller,
          provider: result.provider,
          model: result.model,
          usage: result.usage,
          durationMs: Math.max(0, Date.now() - totalStartedAt),
          firstTokenMs: result.firstTokenMs,
          ok: true,
          failoverUsed: idx > 0
        });
        return result;
      } catch (err) {
        const hasNext = idx < candidates.length - 1;
        if (!hasNext || cannotRecover(err)) {
          throw err;
        }
        const classified = classifyLLMError(err);
        const nextCandidate = candidates[idx + 1];
        yield {
          type: "failover",
          fromModel: candidate.model,
          toModel: nextCandidate.model,
          attempt: idx + 1,
          reason: classified.message
        };
      }
    }
    throw new LLMError({ message: "\u6240\u6709\u6A21\u578B\u5747\u8C03\u7528\u5931\u8D25", code: "unknown", retryable: false });
  } catch (err) {
    const classified = classifyLLMError(err);
    report({
      caller: options.caller,
      provider: detectProvider(lastAttemptedConfig),
      model: lastAttemptedConfig.model,
      usage: null,
      durationMs: Math.max(0, Date.now() - totalStartedAt),
      ok: false,
      errorCode: classified.code,
      failoverUsed: lastAttemptedConfig !== candidates[0]
    });
    throw err;
  } finally {
    if (!reported) report({
      caller: options.caller,
      provider: detectProvider(lastAttemptedConfig),
      model: lastAttemptedConfig.model,
      durationMs: Math.max(0, Date.now() - totalStartedAt),
      usage: null,
      ok: false,
      errorCode: "aborted",
      failoverUsed: lastAttemptedConfig !== candidates[0]
    });
  }
}
async function chatComplete(options) {
  const {
    config,
    temperature,
    maxTokens,
    timeoutMs = 6e4,
    signal,
    ...rest
  } = options;
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const combinedSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;
  const mergedConfig = {
    ...config,
    ...temperature !== void 0 ? { temperature } : {},
    ...maxTokens !== void 0 ? { maxTokens } : {}
  };
  const gen = runChat({
    ...rest,
    config: mergedConfig,
    signal: combinedSignal
  }, true);
  let result;
  while (true) {
    const next = await gen.next();
    if (next.done) {
      result = next.value;
      break;
    }
  }
  return result.content?.trim() ?? "";
}
function extractGeminiUsage(raw) {
  const count = (n) => typeof n === "number" && Number.isSafeInteger(n) && n >= 0 ? n : void 0;
  const input = count(raw.promptTokenCount);
  const output = count(raw.candidatesTokenCount);
  const thoughts = count(raw.thoughtsTokenCount);
  const cached = count(raw.cachedContentTokenCount);
  if (input === void 0 || output === void 0 && thoughts === void 0) return null;
  return {
    promptTokens: input + (count(raw.toolUsePromptTokenCount) ?? 0),
    completionTokens: (output ?? 0) + (thoughts ?? 0),
    ...cached !== void 0 && { cacheReadTokens: cached }
  };
}

// src/json.ts
function extractJsonString(raw, expected) {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const content = fenced?.[1]?.trim() || trimmed;
  const source = expected === "object" ? content.replace(/^[^[{]*(?:\[(?:注|备注|说明|\d+)\]\s*(?:[:：]\s*)?)+(?=\{)/u, "") : content;
  const start = source.search(/[\[{]/);
  if (start < 0) return source;
  const stack = [];
  let quoted = false;
  for (let i = start; i < source.length; i++) {
    const char = source[i];
    if (quoted && char === "\\") {
      i++;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (!quoted) {
      if (char === "{" || char === "[") stack.push(char === "{" ? "}" : "]");
      if (char === "}" || char === "]") {
        if (stack.pop() !== char) return source;
        if (!stack.length) return source.slice(start, i + 1);
      }
    }
  }
  return source;
}
function isSafeParseSchema(schema) {
  return Boolean(schema && typeof schema === "object" && typeof schema.safeParse === "function");
}
function formatValidationIssue(error) {
  if (error && typeof error === "object" && "issues" in error && Array.isArray(error.issues)) {
    return JSON.stringify(error.issues).slice(0, 400);
  }
  return error instanceof Error ? error.message.slice(0, 400) : String(error).slice(0, 400);
}
async function chatJson(options) {
  const { schema, normalize, repairAttempts = 0, messages, ...rest } = options;
  const workingMessages = [...messages];
  const maxAttempts = Math.max(1, 1 + repairAttempts);
  let lastError;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const raw = await chatComplete({
      ...rest,
      messages: workingMessages,
      responseFormat: { type: "json_object" }
    });
    const extracted = extractJsonString(raw, "object");
    let parsed;
    try {
      parsed = JSON.parse(extracted);
    } catch (parseErr) {
      lastError = new LLMError({
        message: "\u6A21\u578B\u8FD4\u56DE\u7684 JSON \u683C\u5F0F\u65E0\u6CD5\u89E3\u6790\uFF0C\u8BF7\u91CD\u8BD5",
        code: "invalid_json",
        retryable: false,
        cause: parseErr
      });
      if (attempt < maxAttempts - 1) {
        workingMessages.push(
          { role: "assistant", content: raw },
          {
            role: "user",
            content: "\u4F60\u4E0A\u4E00\u6B21\u8FD4\u56DE\u7684\u5185\u5BB9\u4E0D\u662F\u5408\u6CD5 JSON\u3002\u8BF7\u53EA\u8F93\u51FA\u7EAF\u5408\u6CD5 JSON\uFF0C\u4E0D\u8981\u9644\u5E26\u4EFB\u4F55\u89E3\u91CA\u6216 Markdown \u6807\u8BB0\u3002"
          }
        );
        continue;
      }
      throw lastError;
    }
    const candidate = normalize ? normalize(parsed) : parsed;
    if (!schema) {
      return candidate;
    }
    if (isSafeParseSchema(schema)) {
      const checked = schema.safeParse(candidate);
      if (checked.success) return checked.data;
      const detail = formatValidationIssue(checked.error);
      lastError = new LLMError({
        message: "\u6A21\u578B\u8FD4\u56DE\u7ED3\u6784\u4E0D\u5B8C\u6574\uFF0C\u8BF7\u91CD\u8BD5\u4E00\u6B21",
        code: "schema_mismatch",
        retryable: false,
        cause: checked.error
      });
      if (attempt < maxAttempts - 1) {
        workingMessages.push(
          { role: "assistant", content: extracted },
          {
            role: "user",
            content: `\u4F60\u4E0A\u4E00\u6B21\u8FD4\u56DE\u7684 JSON \u5B57\u6BB5\u4E0D\u7B26\u5408\u7ED3\u6784\u8981\u6C42\uFF08${detail}\uFF09\u3002\u8BF7\u4FEE\u6B63\u540E\u53EA\u8F93\u51FA\u5B8C\u6574\u5408\u6CD5\u7684 JSON\u3002`
          }
        );
        continue;
      }
      throw lastError;
    }
    try {
      return schema(candidate);
    } catch (validatorErr) {
      const detail = formatValidationIssue(validatorErr);
      lastError = new LLMError({
        message: "\u6A21\u578B\u8FD4\u56DE\u7ED3\u6784\u4E0D\u5B8C\u6574\uFF0C\u8BF7\u91CD\u8BD5\u4E00\u6B21",
        code: "schema_mismatch",
        retryable: false,
        cause: validatorErr
      });
      if (attempt < maxAttempts - 1) {
        workingMessages.push(
          { role: "assistant", content: extracted },
          {
            role: "user",
            content: `\u4F60\u4E0A\u4E00\u6B21\u8FD4\u56DE\u7684 JSON \u6821\u9A8C\u672A\u901A\u8FC7\uFF08${detail}\uFF09\u3002\u8BF7\u4FEE\u6B63\u540E\u53EA\u8F93\u51FA\u5B8C\u6574\u5408\u6CD5\u7684 JSON\u3002`
          }
        );
        continue;
      }
      throw lastError;
    }
  }
  throw lastError ?? new LLMError({ message: "\u7ED3\u6784\u5316\u8F93\u51FA\u8C03\u7528\u5931\u8D25", code: "invalid_json", retryable: false });
}

// src/discovery.ts
var MODEL_FETCH_TIMEOUT_MS = 15e3;
var CONNECTION_TEST_TIMEOUT_MS = 25e3;
var CONNECTION_TEST_MESSAGES = [
  { role: "system", content: "\u4F60\u6B63\u5728\u8FDB\u884C\u6A21\u578B\u8FDE\u63A5\u6D4B\u8BD5\u3002\u8BF7\u53EA\u56DE\u590D\u201C\u8FDE\u63A5\u6210\u529F\u201D\uFF0C\u4E0D\u8981\u8C03\u7528\u5DE5\u5177\u3002" },
  { role: "user", content: "\u8BF7\u56DE\u590D\uFF1A\u8FDE\u63A5\u6210\u529F" }
];
var MODEL_FETCH_MESSAGES = {
  missingKey: "\u8BF7\u5148\u586B\u5199 API Key",
  missingBaseUrl: "\u8BF7\u5148\u586B\u5199 Base URL",
  invalidBaseUrl: "Base URL \u683C\u5F0F\u4E0D\u6B63\u786E",
  unsupportedProtocol: "Base URL \u5FC5\u987B\u4EE5 http:// \u6216 https:// \u5F00\u5934",
  unsupported: "\u8FD9\u4E2A\u8FDE\u63A5\u6682\u4E0D\u63D0\u4F9B\u6A21\u578B\u5217\u8868\uFF1B\u8BF7\u624B\u52A8\u6DFB\u52A0\u6A21\u578B ID\u3002",
  auth: "API Key \u65E0\u6548\u6216\u6CA1\u6709\u6743\u9650",
  notFound: "\u8FD9\u4E2A\u5730\u5740\u4E0D\u63D0\u4F9B\u6A21\u578B\u5217\u8868\uFF1B\u8BF7\u624B\u52A8\u6DFB\u52A0\u6A21\u578B ID\u3002",
  timeout: "\u83B7\u53D6\u6A21\u578B\u8D85\u65F6\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\uFF1B\u4ECD\u53EF\u624B\u52A8\u6DFB\u52A0\u6A21\u578B ID\u3002",
  network: "\u65E0\u6CD5\u8FDE\u63A5\u6A21\u578B\u670D\u52A1\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u548C Base URL\uFF1B\u4ECD\u53EF\u624B\u52A8\u6DFB\u52A0\u6A21\u578B ID\u3002",
  invalidResponse: "\u6A21\u578B\u5217\u8868\u683C\u5F0F\u65E0\u6CD5\u8BC6\u522B\uFF1B\u8BF7\u624B\u52A8\u6DFB\u52A0\u6A21\u578B ID\u3002"
};
function normalizeBaseUrl2(value) {
  return value.trim().replace(/\/+$/, "");
}
function validateConnectionTestInput(input) {
  if (!input || typeof input !== "object") return { ok: false, error: "\u8FDE\u63A5\u6D4B\u8BD5\u53C2\u6570\u65E0\u6548" };
  const raw = input;
  const apiKey = typeof raw.apiKey === "string" ? raw.apiKey.trim() : "";
  const useStoredApiKey = raw.useStoredApiKey === true;
  const connectionId = typeof raw.connectionId === "string" ? raw.connectionId.trim() : "";
  const baseUrl = typeof raw.baseUrl === "string" ? normalizeBaseUrl2(raw.baseUrl) : "";
  const model = typeof raw.model === "string" ? raw.model.trim() : "";
  if (raw.provider !== void 0 && !["openai", "anthropic", "gemini", "auto"].includes(raw.provider)) {
    return { ok: false, error: "\u8BF7\u9009\u62E9\u6709\u6548\u7684\u8FDE\u63A5\u9002\u914D\u5668" };
  }
  if (!apiKey && !useStoredApiKey && !allowsKeylessConnection({ baseUrl, provider: raw.provider })) {
    return { ok: false, error: "\u8BF7\u5148\u586B\u5199 API Key" };
  }
  if (!baseUrl) return { ok: false, error: "\u8BF7\u5148\u586B\u5199 Base URL" };
  if (!model) return { ok: false, error: "\u8BF7\u5148\u586B\u5199\u6A21\u578B\u540D" };
  try {
    const url = new URL(baseUrl);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return { ok: false, error: "Base URL \u5FC5\u987B\u4EE5 http:// \u6216 https:// \u5F00\u5934" };
    }
  } catch {
    return { ok: false, error: "Base URL \u683C\u5F0F\u4E0D\u6B63\u786E" };
  }
  return {
    ok: true,
    value: {
      ...apiKey ? { apiKey } : {},
      ...useStoredApiKey ? { useStoredApiKey: true } : {},
      ...connectionId ? { connectionId } : {},
      baseUrl,
      model,
      ...raw.provider ? { provider: raw.provider } : {}
    }
  };
}
function validateModelFetchInput(input) {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "\u6A21\u578B\u83B7\u53D6\u53C2\u6570\u65E0\u6548", reason: "network" };
  }
  const raw = input;
  const apiKey = typeof raw.apiKey === "string" ? raw.apiKey.trim() : "";
  const useStoredApiKey = raw.useStoredApiKey === true;
  const connectionId = typeof raw.connectionId === "string" ? raw.connectionId.trim() : "";
  const baseUrl = typeof raw.baseUrl === "string" ? normalizeBaseUrl2(raw.baseUrl) : "";
  const provider = raw.provider === "openai" || raw.provider === "anthropic" || raw.provider === "gemini" || raw.provider === "auto" ? raw.provider : void 0;
  if (raw.provider !== void 0 && !provider) {
    return { ok: false, error: "\u8BF7\u9009\u62E9\u6709\u6548\u7684\u8FDE\u63A5\u9002\u914D\u5668", reason: "network" };
  }
  if (!apiKey && !useStoredApiKey && !allowsKeylessConnection({ baseUrl, provider })) {
    return { ok: false, error: MODEL_FETCH_MESSAGES.missingKey, reason: "missing-key" };
  }
  if (!baseUrl) return { ok: false, error: MODEL_FETCH_MESSAGES.missingBaseUrl, reason: "network" };
  try {
    const url = new URL(baseUrl);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return { ok: false, error: MODEL_FETCH_MESSAGES.unsupportedProtocol, reason: "network" };
    }
  } catch {
    return { ok: false, error: MODEL_FETCH_MESSAGES.invalidBaseUrl, reason: "network" };
  }
  return {
    ok: true,
    value: {
      ...apiKey ? { apiKey } : {},
      ...useStoredApiKey ? { useStoredApiKey: true } : {},
      ...connectionId ? { connectionId } : {},
      ...provider ? { provider } : {},
      baseUrl
    }
  };
}
function parseRemoteModelList(payload) {
  if (!payload || typeof payload !== "object") return [];
  const raw = payload;
  const source = Array.isArray(raw.data) ? raw.data : Array.isArray(raw.models) ? raw.models : [];
  const seen = /* @__PURE__ */ new Set();
  const models = [];
  for (const item of source) {
    const rawId = typeof item === "string" ? item : item && typeof item === "object" ? String(
      item.id ?? item.model ?? item.name ?? ""
    ) : "";
    const id = rawId.replace(/^models\//, "").trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    models.push(id);
  }
  return models;
}
function positiveNumber(value) {
  const num = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : NaN;
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : void 0;
}
function parseRemoteModelCapabilities(payload) {
  if (!payload || typeof payload !== "object") return {};
  const raw = payload;
  const source = Array.isArray(raw.data) ? raw.data : Array.isArray(raw.models) ? raw.models : [];
  const result = {};
  for (const item of source) {
    if (!item || typeof item !== "object") continue;
    const value = item;
    const id = String(value.id ?? value.model ?? value.name ?? "").replace(/^models\//, "").trim();
    if (!id) continue;
    const contextWindow = positiveNumber(
      value.contextWindow ?? value.context_window ?? value.context_length ?? value.max_input_tokens ?? value.inputTokenLimit
    );
    const maxOutputTokens = positiveNumber(
      value.maxOutputTokens ?? value.max_output_tokens ?? value.max_tokens ?? value.maxTokens ?? value.outputTokenLimit
    );
    if (contextWindow !== void 0 || maxOutputTokens !== void 0) {
      result[id] = { contextWindow, maxOutputTokens };
    }
  }
  return result;
}
function classifyHttpStatus(status) {
  if (status === 401 || status === 403) return { error: MODEL_FETCH_MESSAGES.auth, reason: "auth", retryable: true };
  if (status === 404 || status === 405) return { error: MODEL_FETCH_MESSAGES.notFound, reason: "not-found", retryable: false };
  if (status === 429) return { error: "\u83B7\u53D6\u6A21\u578B\u5217\u8868\u8FC7\u4E8E\u9891\u7E41\uFF08HTTP 429\uFF09\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002", reason: "rate-limit", retryable: true };
  if (status >= 500) return { error: `\u6A21\u578B\u670D\u52A1\u6682\u65F6\u4E0D\u53EF\u7528\uFF08HTTP ${status}\uFF09\u3002`, reason: "server", retryable: true };
  return { error: `\u83B7\u53D6\u6A21\u578B\u5217\u8868\u5931\u8D25\uFF08HTTP ${status}\uFF09\u3002`, reason: "http", retryable: status === 408 };
}
async function listModels(config, options) {
  if (!config.baseUrl.trim()) {
    return { ok: false, error: MODEL_FETCH_MESSAGES.missingBaseUrl, reason: "network", retryable: false };
  }
  if (!hasLLMAuthentication(config)) {
    return { ok: false, error: MODEL_FETCH_MESSAGES.missingKey, reason: "missing-key", retryable: false };
  }
  const provider = detectProvider(config);
  let url;
  let headers;
  if (provider === "gemini") {
    url = appendApiPath(config.baseUrl, "v1beta/models", config.exactBaseUrl);
    headers = {
      "x-goog-api-key": config.apiKey
    };
  } else if (provider === "anthropic") {
    url = appendApiPath(config.baseUrl, "v1/models", config.exactBaseUrl);
    headers = {
      ...options?.anthropicBearer ? { Authorization: `Bearer ${config.apiKey}` } : {},
      "x-api-key": config.apiKey,
      "anthropic-version": "2023-06-01"
    };
  } else {
    url = appendApiPath(config.baseUrl, "v1/models", config.exactBaseUrl);
    headers = {
      ...config.apiKey.trim() ? { Authorization: `Bearer ${config.apiKey}` } : {}
    };
  }
  const timeoutMs = options?.timeoutMs ?? MODEL_FETCH_TIMEOUT_MS;
  const fetchImpl = options?.fetchImpl ?? fetch;
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const combinedSignal = options?.signal ? AbortSignal.any([options.signal, timeoutSignal]) : timeoutSignal;
  try {
    options?.signal?.throwIfAborted();
    const response = await fetchImpl(url, { method: "GET", headers, signal: combinedSignal });
    if (!response.ok) {
      return { ok: false, ...classifyHttpStatus(response.status) };
    }
    let payload;
    try {
      payload = await response.json();
    } catch {
      return { ok: false, error: MODEL_FETCH_MESSAGES.invalidResponse, reason: "invalid-response", retryable: false };
    }
    const models = parseRemoteModelList(payload);
    const capabilities = parseRemoteModelCapabilities(payload);
    return { ok: true, models, capabilities };
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    const message = err instanceof Error ? err.message : String(err);
    if (name === "TimeoutError" || name === "AbortError" || /timeout|timed out|aborted/i.test(message)) {
      return { ok: false, error: MODEL_FETCH_MESSAGES.timeout, reason: "timeout", retryable: true };
    }
    return { ok: false, error: MODEL_FETCH_MESSAGES.network, reason: "network", retryable: true };
  }
}
async function testConnection(config, options) {
  const startedAt = Date.now();
  const validated = validateConnectionTestInput(config);
  if (!validated.ok) {
    return {
      ok: false,
      error: validated.error,
      code: validated.error.includes("API Key") ? "missing_key" : "bad_request",
      latencyMs: 0
    };
  }
  const provider = detectProvider(config);
  try {
    const reply = await chatComplete({
      config: { ...config, maxTokens: config.maxTokens ?? 32, temperature: 0 },
      messages: CONNECTION_TEST_MESSAGES,
      timeoutMs: options?.timeoutMs ?? CONNECTION_TEST_TIMEOUT_MS,
      retry: false,
      fetchImpl: options?.fetchImpl,
      signal: options?.signal,
      caller: "connection-test"
    });
    return {
      ok: true,
      latencyMs: Math.max(0, Date.now() - startedAt),
      provider,
      model: config.model,
      reply
    };
  } catch (err) {
    const classified = classifyLLMError(err);
    return {
      ok: false,
      error: classified.message,
      code: classified.code,
      ...classified.status !== void 0 ? { status: classified.status } : {},
      latencyMs: Math.max(0, Date.now() - startedAt)
    };
  }
}

// src/portable.ts
function readUsage(provider, raw) {
  if (!raw) return null;
  if (provider === "gemini") return extractGeminiUsage(raw);
  const count = (value) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : void 0;
  const input = count(provider === "anthropic" ? raw.input_tokens : raw.prompt_tokens);
  const output = count(provider === "anthropic" ? raw.output_tokens : raw.completion_tokens);
  if (input === void 0 || output === void 0) return null;
  const cache = extractOpenAICacheTokens(raw);
  const read = count(cache.cacheReadTokens);
  const created = count(cache.cacheCreationTokens);
  return {
    promptTokens: provider === "anthropic" ? input + (read ?? 0) + (created ?? 0) : input,
    completionTokens: output,
    ...read !== void 0 && { cacheReadTokens: read },
    ...created !== void 0 && { cacheCreationTokens: created }
  };
}
async function chatBuffered(options) {
  const { config, messages, responseFormat, signal } = options;
  const provider = detectProvider(config);
  const started = Date.now();
  let usage = null;
  let errorCode;
  try {
    if (!hasLLMAuthentication({ ...config, fallbackModels: [] })) throw new LLMError({ code: "missing_key", message: "\u8BF7\u5148\u5728\u8BBE\u7F6E\u4E2D\u914D\u7F6E\u6A21\u578B API Key" });
    const input = { config, messages, responseFormat, stream: false };
    const request = provider === "gemini" ? buildGeminiRequest(input) : provider === "anthropic" ? buildAnthropicRequest(input) : buildOpenAIRequest(input);
    const res = await (options.fetchImpl ?? fetch)(request.url, {
      method: "POST",
      headers: request.headers,
      body: JSON.stringify(request.body),
      signal
    });
    if (!res.ok) {
      const detail = [400, 422].includes(res.status) ? await res.text().catch(() => "") : "";
      const failure = createHttpLLMError(provider, res.status, detail);
      const friendly = classifyLLMError(failure);
      throw new LLMError({
        code: failure.code,
        status: res.status,
        message: friendly.message === failure.message ? `\u6A21\u578B\u670D\u52A1\u8FD4\u56DE\u5F02\u5E38\uFF08HTTP ${res.status}\uFF09` : friendly.message
      });
    }
    const data = await res.json();
    usage = readUsage(provider, provider === "gemini" ? data?.usageMetadata : data?.usage);
    const parts = provider === "gemini" ? data?.candidates?.[0]?.content?.parts : data?.content;
    const result = provider === "openai" ? data?.choices?.[0]?.message?.content : Array.isArray(parts) && parts.filter((p) => typeof p?.text === "string" && (provider === "gemini" ? !p.thought : p.type === "text")).map((p) => p.text).join("");
    if (typeof result !== "string" || !result.trim()) throw new LLMError({ code: "empty_response", message: "\u6A21\u578B\u8FD4\u56DE\u5185\u5BB9\u4E3A\u7A7A" });
    return result.trim();
  } catch (error) {
    errorCode = classifyLLMError(error).code;
    throw error;
  } finally {
    try {
      await options.onUsage?.({
        caller: options.caller,
        provider,
        vendor: detectServiceVendor(config.baseUrl),
        model: config.model,
        usage,
        durationMs: Math.max(0, Date.now() - started),
        ok: !errorCode,
        errorCode,
        failoverUsed: false
      });
    } catch {
    }
  }
}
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
export {
  CONNECTION_TEST_MESSAGES,
  CONNECTION_TEST_TIMEOUT_MS,
  DEFAULT_MAX_CONTEXT_TOKENS,
  LLMError,
  MAX_RETRY_AFTER_MS,
  MIN_EFFECTIVE_CONTEXT_TOKENS,
  MODEL_CONTEXT_WINDOWS,
  MODEL_FETCH_MESSAGES,
  MODEL_FETCH_TIMEOUT_MS,
  OUTPUT_RESERVE_TOKENS,
  PROVIDER_DETECTION_RULES,
  PROVIDER_PRESETS,
  PROVIDER_PRESET_GROUPS,
  PROVIDER_PRESET_GROUP_ORDER,
  QUICK_PROVIDER_ENTRIES,
  SEQUENTIAL_FAILOVER_POLICY,
  STREAM_CONNECT_TIMEOUT_MS,
  STREAM_IDLE_TIMEOUT_MS,
  THINKING_DISABLE_BASE_URL_PATTERNS,
  THINKING_DISABLE_MODEL_MARKERS,
  VISION_RELATED_ERROR_MARKERS,
  allowsKeylessConnection,
  appendApiPath,
  appendExamplesToDescription,
  buildAnthropicRequest,
  buildFallbackConfig,
  buildGeminiRequest,
  buildOpenAICompatibleMessages,
  buildOpenAIRequest,
  buildSpeechRequest,
  buildToolResultMessages,
  buildTranscriptionRequest,
  chatBuffered,
  chatComplete,
  chatJson,
  classifyLLMError,
  clearStreamOptionsDenyCache,
  clearVisionDenyCache,
  createHttpLLMError,
  detectPresetIdFromBaseUrl,
  detectProvider,
  detectProviderFromBaseUrl,
  detectServiceVendor,
  extractGeminiUsage,
  extractJsonString,
  extractOpenAICacheTokens,
  findProviderPreset,
  getEffectiveContextWindow,
  hasImages,
  hasLLMAuthentication,
  isAbortError,
  isContextLengthError,
  isDeepSeekMediaEndpoint,
  isRetryableLLMError,
  isVisionDenied,
  isVisionRelatedError,
  listModels,
  markVisionDenied,
  maskSecret,
  normalizeBaseUrl,
  parseRemoteModelCapabilities,
  parseRemoteModelList,
  parseRetryAfterMs,
  patchStreamingWavBytes,
  prefersThinkingDisabledByHeuristic,
  sameConnectionEndpoint,
  streamChat,
  testConnection,
  thinkingCapabilityKey,
  toOpenAITool,
  trackSpeechUsage,
  validateConnectionTestInput,
  validateModelFetchInput
};
//# sourceMappingURL=index.js.map