/**
 * mrcap-llm 唯一共享类型契约。
 *
 * 背景：桌面 Agent、Web 工具 App 与服务端任务各自重复定义消息、工具调用、用量与错误类型。
 * 设计意图：提炼覆盖 OpenAI / Anthropic / Gemini 三协议的最小完备类型集，零宿主依赖。
 * 关键约束：不包含任何 Electron / React / 数据库专属字段；凭据字段绝不出现在回调日志快照中。
 */
type LLMProvider = 'auto' | 'openai' | 'anthropic' | 'gemini';
type ResolvedLLMProvider = Exclude<LLMProvider, 'auto'>;
interface LLMThinkingOption {
    type: 'enabled' | 'disabled';
    budget_tokens?: number;
}
interface FallbackModelConfig {
    model: string;
    baseUrl?: string;
    apiKey?: string;
    provider?: LLMProvider;
    thinking?: LLMThinkingOption;
}
interface LLMConfig {
    provider?: LLMProvider;
    /** 已配置完整前缀的代理不再自动追加 v1 或 v1beta。 */
    exactBaseUrl?: boolean;
    baseUrl: string;
    apiKey: string;
    model: string;
    temperature?: number;
    topP?: number;
    maxTokens?: number;
    thinking?: LLMThinkingOption;
    /** 建连/首响应超时（毫秒），默认 45_000 */
    connectTimeoutMs?: number;
    /** 流式单包空闲超时（毫秒），默认 90_000 */
    idleTimeoutMs?: number;
    /** 顺序故障切换备用模型列表（自动防递归嵌套） */
    fallbackModels?: FallbackModelConfig[];
}
interface ChatImageAttachment {
    /** Data URL（如 `data:image/png;base64,...`）或 HTTP(S) 图片 URL */
    dataUrl: string;
    mimeType?: string;
    fileName?: string;
}
interface ToolCall {
    id: string;
    name: string;
    /** JSON 字符串形式的工具参数 */
    arguments: string;
}
interface ToolResult {
    callId: string;
    content: string;
    isError?: boolean;
}
type ThinkingBlock = {
    type: 'thinking';
    thinking: string;
    signature?: string;
} | {
    type: 'redacted_thinking';
    data: string;
};
interface ChatMessage {
    role: 'system' | 'user' | 'assistant' | 'tool';
    content: string;
    images?: ChatImageAttachment[];
    toolCalls?: ToolCall[];
    toolCallId?: string;
    /** 部分工具协议（如 Gemini functionResponse）可附加工具名作为兜底 */
    name?: string;
    /** DeepSeek Reasoner 等模型在工具调用续推时需要回传的推理正文 */
    reasoning?: string;
    /** Anthropic Extended Thinking 在工具调用续推时需要回传的完整思考块 */
    thinkingBlocks?: ThinkingBlock[];
}
interface ToolDefinition {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
    inputExamples?: Array<Record<string, unknown>>;
}
type ResponseFormat = {
    type: 'text';
} | {
    type: 'json_object';
} | {
    type: 'json_schema';
    json_schema: Record<string, unknown>;
};
interface LLMUsage {
    promptTokens: number;
    completionTokens: number;
    cacheReadTokens?: number;
    cacheCreationTokens?: number;
}
type LLMStreamEvent = {
    type: 'text';
    content: string;
} | {
    type: 'thinking';
    content: string;
} | {
    type: 'tool_call_delta';
    index: number;
    id?: string;
    name?: string;
    argumentsDelta: string;
} | {
    type: 'usage';
    usage: LLMUsage;
} | {
    type: 'failover';
    fromModel: string;
    toModel: string;
    attempt: number;
    reason: string;
};
interface StreamChatResult {
    content: string | null;
    toolCalls: ToolCall[];
    usage: LLMUsage | null;
    reasoning?: string;
    thinkingBlocks?: ThinkingBlock[];
    stopReason?: string;
    provider: ResolvedLLMProvider;
    model: string;
    durationMs: number;
    firstTokenMs?: number;
}
interface LLMRetryPolicy {
    /** 单模型最大重试次数（不含首次请求），默认 2（共最多 3 次尝试） */
    maxRetries?: number;
    /** 指数退避基数毫秒，默认 400 */
    baseDelayMs?: number;
    /** 单次退避等待上限毫秒，默认 10_000 */
    maxDelayMs?: number;
}
type ServiceVendor = 'DeepSeek' | 'OpenAI' | 'Google' | 'Anthropic' | 'custom';
interface LLMUsageReport {
    /** 最终请求的服务商，provider 仍表示协议。 */
    vendor?: ServiceVendor;
    caller?: string;
    provider: ResolvedLLMProvider;
    model: string;
    usage: LLMUsage | null;
    durationMs: number;
    firstTokenMs?: number;
    ok: boolean;
    errorCode?: LLMErrorCode;
    failoverUsed: boolean;
}
type LLMErrorCode = 'missing_key' | 'auth' | 'rate_limit' | 'context_length' | 'vision_unsupported' | 'timeout' | 'network' | 'server' | 'bad_request' | 'empty_response' | 'invalid_json' | 'schema_mismatch' | 'aborted' | 'unknown';
interface StreamChatOptions {
    config: LLMConfig;
    messages: ChatMessage[];
    tools?: ToolDefinition[];
    responseFormat?: ResponseFormat;
    /** 启用 Prompt Caching（Anthropic 3 断点缓存） */
    enablePromptCache?: boolean;
    /** 外部中断信号 */
    signal?: AbortSignal;
    /** 调用方标签，仅用于回传给 onUsage 归因，不参与网络请求 */
    caller?: string;
    /** 重试策略（仅在尚未产生模型输出前生效） */
    retry?: LLMRetryPolicy | false;
    /** 可注入自定义 fetch（便于离线单测或代理封装） */
    fetchImpl?: typeof fetch;
    /** 每次请求完成（成功或失败）时的脱敏计量回调 */
    onUsage?: (report: LLMUsageReport) => void;
}
interface ChatCompleteOptions extends Omit<StreamChatOptions, 'tools'> {
    temperature?: number;
    maxTokens?: number;
    /** 整体请求超时（毫秒），默认 60_000 */
    timeoutMs?: number;
}
/** 兼容 Zod（v3 / v4）及其他支持 safeParse 的任意 Schema，不把 zod 绑定为硬依赖 */
interface SafeParseSchema<T> {
    safeParse(input: unknown): {
        success: true;
        data: T;
    } | {
        success: false;
        error: unknown;
    };
}
interface ChatJsonOptions<T> extends Omit<ChatCompleteOptions, 'responseFormat'> {
    /** 可选校验器：支持 Zod Schema（带 safeParse）或自定义断言函数 */
    schema?: SafeParseSchema<T> | ((raw: unknown) => T);
    /** 在校验前对解析出的对象做兼容性清洗 */
    normalize?: (raw: unknown) => unknown;
    /** JSON 解析或 Schema 校验失败时，把报错反馈给模型自动重修的最大次数，默认 0（建议 1） */
    repairAttempts?: number;
}
interface LLMConnectionTestInput {
    apiKey?: string;
    useStoredApiKey?: boolean;
    connectionId?: string;
    baseUrl: string;
    model: string;
    provider?: LLMProvider;
}
interface LLMModelFetchInput {
    apiKey?: string;
    useStoredApiKey?: boolean;
    connectionId?: string;
    baseUrl: string;
    provider?: LLMProvider;
}
type LLMModelFetchReason = 'rate-limit' | 'server' | 'http' | 'missing-key' | 'auth' | 'not-found' | 'unsupported' | 'timeout' | 'network' | 'invalid-response';
interface ModelCapability {
    contextWindow?: number;
    maxOutputTokens?: number;
}
type LLMModelFetchResult = {
    ok: true;
    models: string[];
    capabilities: Record<string, ModelCapability>;
} | {
    ok: false;
    error: string;
    reason: LLMModelFetchReason;
    retryable: boolean;
};
type LLMConnectionTestResult = {
    ok: true;
    latencyMs: number;
    provider: ResolvedLLMProvider;
    model: string;
    reply: string;
} | {
    ok: false;
    error: string;
    code: LLMErrorCode;
    status?: number;
    latencyMs: number;
};

/**
 * 内置模型 Provider 入口唯一注册表（合并自 OpenMigo 与 SceneSpeak）。
 *
 * 背景：各产品反复维护互相漂移的国内/海外/编程套餐/本地服务商 Base URL 清单。
 * 设计意图：注册表只描述稳定 Provider 身份与默认协议端点，不包含任何凭据或厂商承诺；
 *           `suggestedModel` 仅为引导占位，不替用户锁死具体模型。
 * 关键约束：严禁写入任何 API Key 或私有代理地址。
 */
type ProviderPresetGroup = '海外直连' | '国内服务商' | '编程套餐' | '聚合与代理' | '本地 / 自定义';
interface ProviderPreset {
    /** 稳定的 Provider 标识（与 OpenMigo 对齐，便于跨产品迁移） */
    providerId: string;
    /** 别名 id，等价于 providerId，方便消费端直接用作 select option value */
    id: string;
    /** 资产级稳定 key */
    key: string;
    group: ProviderPresetGroup;
    label: string;
    baseUrl: string;
    /** 默认建议的协议适配器 */
    provider: LLMProvider;
    /** 可选参考模型占位名（仅作表单 placeholder，不代表固定白名单） */
    suggestedModel?: string;
    /** 是否进入快捷切换列表 */
    quickAccess: boolean;
}
declare const PROVIDER_PRESETS: readonly ProviderPreset[];
declare const PROVIDER_PRESET_GROUP_ORDER: readonly ProviderPresetGroup[];
declare const PROVIDER_PRESET_GROUPS: {
    group: ProviderPresetGroup;
    items: ProviderPreset[];
}[];
declare const QUICK_PROVIDER_ENTRIES: ProviderPreset[];
/**
 * 根据 Base URL 反查匹配的预设 providerId；未命中则返回 `'custom'`。
 * 兼容 localhost 与 127.0.0.1，以及 DeepSeek / Anthropic 带或不带 `/v1` 的常见写法。
 */
declare function detectPresetIdFromBaseUrl(baseUrl: string): string;
declare function findProviderPreset(providerId: string): ProviderPreset | undefined;

/** 只认官方主机。代理路径和模型名无法证明上游归属，账本也不应暴露地址。 */
declare function detectServiceVendor(baseUrl: string): ServiceVendor;
declare const PROVIDER_DETECTION_RULES: ReadonlyArray<{
    pattern: RegExp;
    provider: ResolvedLLMProvider;
}>;
declare function detectProviderFromBaseUrl(baseUrl: string): ResolvedLLMProvider;
declare function detectProvider(config: Pick<LLMConfig, 'baseUrl' | 'provider'>): ResolvedLLMProvider;
/**
 * 将协议路径安全拼接到 Base URL。
 *
 * 背景：用户手填或预设中的 Base URL 有时已含版本前缀（`/v1`、`/v1beta`、`/api/v3`、`/api/paas/v4`），
 *       直接字符串拼接会导致 `/v1/v1/messages` 或 `/api/paas/v4/v1/models` 404。
 * 设计意图：当 Base URL 末尾已带版本段时，自动剥离 `path` 开头的 `v1/` 或 `v1beta/`，防止重复版本前缀。
 * 关键约束：保留 Base URL 原有前缀（如 `/compatible-mode/v1`、`/api/paas/v4`），不破坏中转站路径。
 */
declare function appendApiPath(baseUrl: string, path: string, exactBaseUrl?: boolean): string;
type ConnectionIdentity = {
    baseUrl?: string;
    provider?: LLMProvider;
};
/**
 * 判断连接是否允许免 API Key（仅限本机回环 OpenAI 兼容服务，如 Ollama / LM Studio）。
 *
 * 背景：不能简单用 `baseUrl.includes('localhost')` 放行，否则 `https://localhost.evil.com` 会绕过鉴权检查。
 * 设计意图：严格解析 URL 协议、主机名与适配器，拒绝带 userinfo、局域网地址和非 OpenAI 协议的免密放行。
 */
declare function allowsKeylessConnection(config: ConnectionIdentity): boolean;
/**
 * 检查主配置或其备用模型链是否具备有效鉴权。
 * 发单次请求前应去掉 fallbackModels 重新校验当前目标连接。
 */
declare function hasLLMAuthentication(config?: ConnectionIdentity & {
    apiKey?: string;
    fallbackModels?: Array<ConnectionIdentity & {
        apiKey?: string;
    }>;
}): boolean;
/** 判断两个连接是否指向同一端点与同一适配器（用于判断编辑连接时能否沿用旧密钥）。 */
declare function sameConnectionEndpoint(a: {
    baseUrl?: unknown;
    provider?: unknown;
}, b: {
    baseUrl?: unknown;
    provider?: unknown;
}): boolean;
/** 密钥脱敏展示（仅用于 UI 预览或日志摘要，绝不用于网络请求）。 */
declare function maskSecret(secret: string): string;

/** 流式请求建连/首响应超时（45 秒） */
declare const STREAM_CONNECT_TIMEOUT_MS = 45000;
/** 流式 SSE 单包空闲超时（90 秒，兼容深度思考模型长时间无 token 间隔） */
declare const STREAM_IDLE_TIMEOUT_MS = 90000;
/** retry-after 响应头最大采信上限（60 秒），防止异常大值卡死会话 */
declare const MAX_RETRY_AFTER_MS = 60000;
/**
 * 携带结构化错误码、HTTP 状态码与 retry-after 的统一 LLM 错误。
 *
 * 背景：纯字符串 Error 会丢失 429/503 的 retry-after 与 413 上下文超限语义，且容易把原始凭据或内部细节暴露给前端。
 * 设计意图：在错误源头完成分类与友好中文文案映射，保留 `status` / `retryAfterMs` 供重试与降级逻辑消费。
 * 关键约束：绝不在 `message` 或字段中包含 API Key 或完整 Authorization 头。
 */
declare class LLMError extends Error {
    readonly code: LLMErrorCode;
    readonly status?: number;
    readonly retryAfterMs?: number;
    readonly retryable: boolean;
    constructor(options: {
        message: string;
        code?: LLMErrorCode;
        status?: number;
        retryAfterMs?: number;
        retryable?: boolean;
        cause?: unknown;
    });
}
declare function isContextLengthError(err: unknown): boolean;
declare function isAbortError(err: unknown): boolean;
declare function isRetryableLLMError(err: unknown): boolean;
/**
 * 解析 HTTP `retry-after` 响应头（兼容整数秒与 HTTP 日期），并限制最大采信上限。
 */
declare function parseRetryAfterMs(response: Response): number | undefined;
/**
 * 将未知错误归类为面向用户的脱敏中文错误描述（不暴露凭据、URL 密钥或内部栈）。
 */
declare function classifyLLMError(err: unknown): {
    code: LLMErrorCode;
    message: string;
    status?: number;
    retryable: boolean;
};
/** 构造带 HTTP 状态码的 LLMError（保留脱敏截断后的上游错误摘要供诊断）。 */
declare function createHttpLLMError(providerLabel: string, status: number, rawBody: string, retryAfterMs?: number): LLMError;

/**
 * Thinking / Reasoning 开关启发式与能力缓存键工具。
 *
 * 背景：DeepSeek / 智谱 / 百炼 / Kimi 等部分模型默认开启思考模式且 reasoning 与 content 共享 max_tokens，
 *       低延迟/结构化辅助任务若不显式关闭容易只吐思考或超时。
 * 设计意图：抽离纯函数启发式规则，不耦合任何宿主存储；宿主如需持久化探测结果，直接复用 `thinkingCapabilityKey`。
 */
type ThinkingDisableSupport = 'supported' | 'unsupported' | 'unknown';
interface ThinkingCapabilityEntry {
    thinkingDisable: ThinkingDisableSupport;
    probedAt?: number;
    note?: string;
}
declare const THINKING_DISABLE_BASE_URL_PATTERNS: readonly RegExp[];
declare const THINKING_DISABLE_MODEL_MARKERS: readonly ["deepseek", "reasoner", "r1", "v4", "qwq"];
declare function normalizeBaseUrl(baseUrl: string): string;
declare function thinkingCapabilityKey(baseUrl: string, model: string): string;
/**
 * 判断该端点/模型在辅助或低延迟场景下是否支持并适合传递 `thinking: { type: 'disabled' }`。
 */
declare function prefersThinkingDisabledByHeuristic(baseUrl: string, model?: string): boolean;

/**
 * 模型有效上下文窗口的保守启发式（扣除输出预留，供摘要/压缩预算使用）。
 *
 * 背景：各厂商具体型号窗口频繁迭代，硬编码型号表极易过时；仅登记跨代际稳定的家族并在未知时保守回退 120K。
 * 关键约束：返回值已扣除 8K 输出预留并保底 16K，不是厂商宣传的原始窗口上限。
 */
declare const DEFAULT_MAX_CONTEXT_TOKENS = 120000;
declare const OUTPUT_RESERVE_TOKENS = 8000;
declare const MIN_EFFECTIVE_CONTEXT_TOKENS = 16000;
declare const MODEL_CONTEXT_WINDOWS: ReadonlyArray<{
    prefix: string;
    window: number;
}>;
declare function getEffectiveContextWindow(model?: string, configuredWindow?: number): number;

/**
 * Vision 乐观探测与进程内自动去图降级。
 *
 * 背景：大量 OpenAI 兼容端点对 image_url 支持不统一，首次带图失败时需自动降级为文件名占位重试。
 * 关键约束：仅缓存进程内 `baseUrl::model` 拒绝状态，不写入凭据，也不持久化到磁盘。
 */
declare const VISION_RELATED_ERROR_MARKERS: readonly ["image_url", "unknown variant", "invalid content type", "does not support image", "multimodal", "vision"];
declare function isVisionDenied(config: Pick<LLMConfig, 'baseUrl' | 'model'>): boolean;
declare function markVisionDenied(config: Pick<LLMConfig, 'baseUrl' | 'model'>): void;
declare function clearVisionDenyCache(): void;
declare function isVisionRelatedError(errorText: string): boolean;
declare function hasImages(messages: readonly ChatMessage[]): boolean;

/**
 * 顺序 Failover 的纯配置策略与字段继承。
 *
 * 背景：主模型在尚未输出内容前不可用时，按用户声明顺序切换备用模型，同时防止 fallbackModels 递归嵌套。
 * 关键约束：仅在 modelOutputStarted === false 且非 413/AbortError 时允许切换，禁止拼接两段模型输出。
 */
declare const SEQUENTIAL_FAILOVER_POLICY: {
    readonly mode: "sequential";
    readonly primaryFirst: true;
    readonly overrideFields: readonly ["model", "baseUrl", "apiKey", "provider"];
    readonly inheritedFields: readonly ["temperature", "topP", "maxTokens", "connectTimeoutMs", "idleTimeoutMs"];
    readonly optionalOverrideFields: readonly ["thinking"];
    readonly stopOnAbort: true;
    readonly stopOnContextLength: true;
    readonly stopAfterModelOutput: true;
    readonly recursiveFallbackDisabled: true;
};
declare function buildFallbackConfig(primary: LLMConfig, fallback: FallbackModelConfig): LLMConfig;

/** 将 ChatMessage[] 转为 OpenAI 兼容消息数组，作为三协议共享中间表示。 */
declare function buildOpenAICompatibleMessages(messages: readonly ChatMessage[], opts?: {
    stripImages?: boolean;
    includeAnthropicThinking?: boolean;
}): Record<string, unknown>[];
declare function appendExamplesToDescription(tool: ToolDefinition): string;
declare function toOpenAITool(tool: ToolDefinition): Record<string, unknown>;
declare function buildToolResultMessages(results: readonly ToolResult[]): ChatMessage[];
interface BuiltProviderRequest {
    url: string;
    headers: Record<string, string>;
    body: Record<string, unknown>;
}
declare function buildOpenAIRequest(input: {
    config: LLMConfig;
    messages: readonly ChatMessage[];
    tools?: readonly ToolDefinition[];
    responseFormat?: ResponseFormat;
    stripImages?: boolean;
    stream?: boolean;
    /** 默认 true；遇到不兼容 stream_options 的中转站时降级为 false */
    includeStreamOptions?: boolean;
}): BuiltProviderRequest;
declare function buildAnthropicRequest(input: {
    config: LLMConfig;
    messages: readonly ChatMessage[];
    tools?: readonly ToolDefinition[];
    enablePromptCache?: boolean;
    stripImages?: boolean;
    stream?: boolean;
}): BuiltProviderRequest;
declare function buildGeminiRequest(input: {
    config: LLMConfig;
    messages: readonly ChatMessage[];
    tools?: readonly ToolDefinition[];
    responseFormat?: ResponseFormat;
    stripImages?: boolean;
    stream?: boolean;
}): BuiltProviderRequest;

/**
 * 从 OpenAI 兼容协议（含 DeepSeek / 火山 / 代理透传）的 usage 提取 Prompt 缓存读写 Token。
 */
declare function extractOpenAICacheTokens(u: Record<string, unknown>): {
    cacheReadTokens?: number;
    cacheCreationTokens?: number;
};
declare function clearStreamOptionsDenyCache(): void;
/**
 * 统一三协议流式调用入口。
 * 内置单模型指数退避重试（遵守 retry-after）、顺序 Failover、Vision 去图降级、413 阻止误降级与脱敏用量回调。
 */
declare function streamChat(options: StreamChatOptions): AsyncGenerator<LLMStreamEvent, StreamChatResult>;
/**
 * 非流式便捷调用入口：内部收敛到 `streamChat`，复用三协议路由、重试、Failover 与用量回调。
 */
declare function chatComplete(options: ChatCompleteOptions): Promise<string>;
declare function extractGeminiUsage(raw: Record<string, unknown>): LLMUsage | null;

/**
 * 从模型回复中稳健提取 JSON 字符串。
 *
 * 背景：即便开启 json_object 模式，模型仍可能用 ```json ... ``` 包裹或在首尾附加寒暄解释。
 * 设计意图：优先提取代码块内 JSON，其次按最外层成对 `{...}` 或 `[...]` 截取，兼容对象与数组。
 */
declare function extractJsonString(raw: string, expected?: 'object'): string;
/**
 * 结构化 JSON 调用入口。
 *
 * 背景：业务 App 大量场景需要模型返回严格结构化对象，而非自由聊天文本。
 * 设计意图：自动附加 `responseFormat: { type: 'json_object' }`、容错抠取 JSON、
 *           支持任意带 `safeParse` 的 Schema（如 Zod）或自定义校验函数；
 *           当 `repairAttempts > 0` 时，会把解析/校验失败原因反馈给模型自动修复。
 */
declare function chatJson<T = unknown>(options: ChatJsonOptions<T>): Promise<T>;

declare const MODEL_FETCH_TIMEOUT_MS = 15000;
declare const CONNECTION_TEST_TIMEOUT_MS = 25000;
declare const CONNECTION_TEST_MESSAGES: ({
    role: "system";
    content: string;
} | {
    role: "user";
    content: string;
})[];
declare const MODEL_FETCH_MESSAGES: {
    readonly missingKey: "请先填写 API Key";
    readonly missingBaseUrl: "请先填写 Base URL";
    readonly invalidBaseUrl: "Base URL 格式不正确";
    readonly unsupportedProtocol: "Base URL 必须以 http:// 或 https:// 开头";
    readonly unsupported: "这个连接暂不提供模型列表；请手动添加模型 ID。";
    readonly auth: "API Key 无效或没有权限";
    readonly notFound: "这个地址不提供模型列表；请手动添加模型 ID。";
    readonly timeout: "获取模型超时，请稍后重试；仍可手动添加模型 ID。";
    readonly network: "无法连接模型服务，请检查网络和 Base URL；仍可手动添加模型 ID。";
    readonly invalidResponse: "模型列表格式无法识别；请手动添加模型 ID。";
};
/**
 * 校验一次性连接测试输入（纯函数，可用于前端或服务端前置校验）。
 */
declare function validateConnectionTestInput(input: unknown): {
    ok: true;
    value: LLMConnectionTestInput;
} | {
    ok: false;
    error: string;
};
/**
 * 校验拉取模型列表的输入参数。
 */
declare function validateModelFetchInput(input: unknown): {
    ok: true;
    value: LLMModelFetchInput;
} | {
    ok: false;
    error: string;
    reason: 'missing-key' | 'network';
};
/** 解析三协议模型清单响应（兼容 OpenAI `data[].id`、Anthropic `data[].id` 与 Gemini `models[].name`）。 */
declare function parseRemoteModelList(payload: unknown): string[];
/** 从供应商模型清单中提取模型能力提示（上下文窗口与最大输出上限）。 */
declare function parseRemoteModelCapabilities(payload: unknown): Record<string, ModelCapability>;
/**
 * 拉取当前连接下的可用模型清单（支持 OpenAI Compatible / Anthropic / Gemini 三协议）。
 */
declare function listModels(config: Pick<LLMConfig, 'baseUrl' | 'apiKey' | 'provider' | 'exactBaseUrl'>, options?: {
    anthropicBearer?: boolean;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
    signal?: AbortSignal;
}): Promise<LLMModelFetchResult>;
/**
 * 一键执行模型连接测试（返回脱敏结果与耗时，绝不抛出未捕获异常）。
 */
declare function testConnection(config: LLMConfig, options?: {
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
    signal?: AbortSignal;
}): Promise<LLMConnectionTestResult>;

/** WebView 的原生网络桥可能缓冲整个响应。复用三协议构造器，单次请求只消费最终文本，不解析 SSE。 */
declare function chatBuffered(options: {
    config: LLMConfig;
    messages: readonly ChatMessage[];
    responseFormat?: ResponseFormat;
    fetchImpl?: typeof fetch;
    signal?: AbortSignal;
    caller?: string;
    onUsage?: (report: LLMUsageReport) => void | Promise<void>;
}): Promise<string>;
type SpeechProtocol = 'auto' | 'deepseek' | 'openai';
type SpeechUsageReport = Pick<LLMUsageReport, 'caller' | 'durationMs' | 'ok'> & {
    vendor: ReturnType<typeof detectServiceVendor>;
    provider: Exclude<SpeechProtocol, 'auto'>;
    model: string;
    media: {
        kind: 'tts';
        characters: number;
    } | {
        kind: 'stt';
        bytes: number;
    };
    usage: null;
    failoverUsed: false;
};
type UsageReport = LLMUsageReport | SpeechUsageReport;
interface SpeechUsageOptions {
    caller?: string;
    onUsage?: (report: SpeechUsageReport) => void | Promise<void>;
}
/** 原生桥可在缓存未命中后包裹一次实际请求。只回传计量字段，观察者失败不改变结果。 */
declare function trackSpeechUsage<T>(config: SpeechEndpoint, input: {
    kind: 'tts';
    text: string;
} | {
    kind: 'stt';
    bytes: number;
}, options: SpeechUsageOptions, request: () => Promise<T>): Promise<T>;
interface SpeechEndpoint {
    speechProtocol?: SpeechProtocol;
    baseUrl: string;
    model: string;
    exactBaseUrl?: boolean;
}
declare function isDeepSeekMediaEndpoint(baseUrl: string, protocol?: SpeechProtocol): boolean;
/** 请求参数不包含密钥。宿主可先查缓存，命中时无需网络或认证。 */
declare function buildSpeechRequest(config: SpeechEndpoint & {
    voice?: string;
    format?: 'wav' | 'mp3';
}, text: string): {
    readonly url: string;
    readonly body: {
        text: string;
        voice_id: string;
        format: string;
        filter_markdown: boolean;
        model?: undefined;
        input?: undefined;
        voice?: undefined;
        response_format?: undefined;
    } | {
        model: string;
        input: string;
        voice: string;
        response_format: "wav" | "mp3";
        text?: undefined;
        voice_id?: undefined;
        format?: undefined;
        filter_markdown?: undefined;
    };
    readonly format: "wav" | "mp3";
    readonly model: string;
    readonly voice: string;
};
declare function buildTranscriptionRequest(config: SpeechEndpoint, audio: Blob, fileName: string, language?: string): {
    url: string;
    form: FormData;
};
/** 流式 WAV 长度占位在落盘前修正。只改副本，支持子视图与带奇数字节填充的扩展块。 */
declare function patchStreamingWavBytes(bytes: Uint8Array): Uint8Array;

export { type BuiltProviderRequest, CONNECTION_TEST_MESSAGES, CONNECTION_TEST_TIMEOUT_MS, type ChatCompleteOptions, type ChatImageAttachment, type ChatJsonOptions, type ChatMessage, DEFAULT_MAX_CONTEXT_TOKENS, type FallbackModelConfig, type LLMConfig, type LLMConnectionTestInput, type LLMConnectionTestResult, LLMError, type LLMErrorCode, type LLMModelFetchInput, type LLMModelFetchReason, type LLMModelFetchResult, type LLMProvider, type LLMRetryPolicy, type LLMStreamEvent, type LLMThinkingOption, type LLMUsage, type LLMUsageReport, MAX_RETRY_AFTER_MS, MIN_EFFECTIVE_CONTEXT_TOKENS, MODEL_CONTEXT_WINDOWS, MODEL_FETCH_MESSAGES, MODEL_FETCH_TIMEOUT_MS, type ModelCapability, OUTPUT_RESERVE_TOKENS, PROVIDER_DETECTION_RULES, PROVIDER_PRESETS, PROVIDER_PRESET_GROUPS, PROVIDER_PRESET_GROUP_ORDER, type ProviderPreset, type ProviderPresetGroup, QUICK_PROVIDER_ENTRIES, type ResolvedLLMProvider, type ResponseFormat, SEQUENTIAL_FAILOVER_POLICY, STREAM_CONNECT_TIMEOUT_MS, STREAM_IDLE_TIMEOUT_MS, type SafeParseSchema, type ServiceVendor, type SpeechEndpoint, type SpeechProtocol, type SpeechUsageOptions, type SpeechUsageReport, type StreamChatOptions, type StreamChatResult, THINKING_DISABLE_BASE_URL_PATTERNS, THINKING_DISABLE_MODEL_MARKERS, type ThinkingBlock, type ThinkingCapabilityEntry, type ThinkingDisableSupport, type ToolCall, type ToolDefinition, type ToolResult, type UsageReport, VISION_RELATED_ERROR_MARKERS, allowsKeylessConnection, appendApiPath, appendExamplesToDescription, buildAnthropicRequest, buildFallbackConfig, buildGeminiRequest, buildOpenAICompatibleMessages, buildOpenAIRequest, buildSpeechRequest, buildToolResultMessages, buildTranscriptionRequest, chatBuffered, chatComplete, chatJson, classifyLLMError, clearStreamOptionsDenyCache, clearVisionDenyCache, createHttpLLMError, detectPresetIdFromBaseUrl, detectProvider, detectProviderFromBaseUrl, detectServiceVendor, extractGeminiUsage, extractJsonString, extractOpenAICacheTokens, findProviderPreset, getEffectiveContextWindow, hasImages, hasLLMAuthentication, isAbortError, isContextLengthError, isDeepSeekMediaEndpoint, isRetryableLLMError, isVisionDenied, isVisionRelatedError, listModels, markVisionDenied, maskSecret, normalizeBaseUrl, parseRemoteModelCapabilities, parseRemoteModelList, parseRetryAfterMs, patchStreamingWavBytes, prefersThinkingDisabledByHeuristic, sameConnectionEndpoint, streamChat, testConnection, thinkingCapabilityKey, toOpenAITool, trackSpeechUsage, validateConnectionTestInput, validateModelFetchInput };
