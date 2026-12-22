/**
 * mrcap-llm 唯一共享类型契约。
 *
 * 背景：桌面 Agent、Web 工具 App 与服务端任务各自重复定义消息、工具调用、用量与错误类型。
 * 设计意图：提炼覆盖 OpenAI / Anthropic / Gemini 三协议的最小完备类型集，零宿主依赖。
 * 关键约束：不包含任何 Electron / React / 数据库专属字段；凭据字段绝不出现在回调日志快照中。
 */

export type LLMProvider = 'auto' | 'openai' | 'anthropic' | 'gemini'
export type ResolvedLLMProvider = Exclude<LLMProvider, 'auto'>

export interface LLMThinkingOption {
  type: 'enabled' | 'disabled'
  budget_tokens?: number
}

export interface FallbackModelConfig {
  model: string
  baseUrl?: string
  apiKey?: string
  provider?: LLMProvider
  thinking?: LLMThinkingOption
}

export interface LLMConfig {
  provider?: LLMProvider
  /** 已配置完整前缀的代理不再自动追加 v1 或 v1beta。 */
  exactBaseUrl?: boolean
  baseUrl: string
  apiKey: string
  model: string
  temperature?: number
  topP?: number
  maxTokens?: number
  thinking?: LLMThinkingOption
  /** 建连/首响应超时（毫秒），默认 45_000 */
  connectTimeoutMs?: number
  /** 流式单包空闲超时（毫秒），默认 90_000 */
  idleTimeoutMs?: number
  /** 顺序故障切换备用模型列表（自动防递归嵌套） */
  fallbackModels?: FallbackModelConfig[]
}

export interface ChatImageAttachment {
  /** Data URL（如 `data:image/png;base64,...`）或 HTTP(S) 图片 URL */
  dataUrl: string
  mimeType?: string
  fileName?: string
}

export interface ToolCall {
  id: string
  name: string
  /** JSON 字符串形式的工具参数 */
  arguments: string
}

export interface ToolResult {
  callId: string
  content: string
  isError?: boolean
}

export type ThinkingBlock =
  | { type: 'thinking'; thinking: string; signature?: string }
  | { type: 'redacted_thinking'; data: string }

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  images?: ChatImageAttachment[]
  toolCalls?: ToolCall[]
  toolCallId?: string
  /** 部分工具协议（如 Gemini functionResponse）可附加工具名作为兜底 */
  name?: string
  /** DeepSeek Reasoner 等模型在工具调用续推时需要回传的推理正文 */
  reasoning?: string
  /** Anthropic Extended Thinking 在工具调用续推时需要回传的完整思考块 */
  thinkingBlocks?: ThinkingBlock[]
}

export interface ToolDefinition {
  name: string
  description: string
  parameters: Record<string, unknown>
  inputExamples?: Array<Record<string, unknown>>
}

export type ResponseFormat =
  | { type: 'text' }
  | { type: 'json_object' }
  | { type: 'json_schema'; json_schema: Record<string, unknown> }

export interface LLMUsage {
  promptTokens: number
  completionTokens: number
  cacheReadTokens?: number
  cacheCreationTokens?: number
}

export type LLMStreamEvent =
  | { type: 'text'; content: string }
  | { type: 'thinking'; content: string }
  | { type: 'tool_call_delta'; index: number; id?: string; name?: string; argumentsDelta: string }
  | { type: 'usage'; usage: LLMUsage }
  | { type: 'failover'; fromModel: string; toModel: string; attempt: number; reason: string }

export interface StreamChatResult {
  content: string | null
  toolCalls: ToolCall[]
  usage: LLMUsage | null
  reasoning?: string
  thinkingBlocks?: ThinkingBlock[]
  stopReason?: string
  provider: ResolvedLLMProvider
  model: string
  durationMs: number
  firstTokenMs?: number
}

export interface LLMRetryPolicy {
  /** 单模型最大重试次数（不含首次请求），默认 2（共最多 3 次尝试） */
  maxRetries?: number
  /** 指数退避基数毫秒，默认 400 */
  baseDelayMs?: number
  /** 单次退避等待上限毫秒，默认 10_000 */
  maxDelayMs?: number
}

export type ServiceVendor = 'DeepSeek' | 'OpenAI' | 'Google' | 'Anthropic' | 'custom'

export interface LLMUsageReport {
  /** 最终请求的服务商，provider 仍表示协议。 */
  vendor?: ServiceVendor
  caller?: string
  provider: ResolvedLLMProvider
  model: string
  usage: LLMUsage | null
  durationMs: number
  firstTokenMs?: number
  ok: boolean
  errorCode?: LLMErrorCode
  failoverUsed: boolean
}

export type LLMErrorCode =
  | 'missing_key'
  | 'auth'
  | 'rate_limit'
  | 'context_length'
  | 'vision_unsupported'
  | 'timeout'
  | 'network'
  | 'server'
  | 'bad_request'
  | 'empty_response'
  | 'invalid_json'
  | 'schema_mismatch'
  | 'aborted'
  | 'unknown'

export interface StreamChatOptions {
  config: LLMConfig
  messages: ChatMessage[]
  tools?: ToolDefinition[]
  responseFormat?: ResponseFormat
  /** 启用 Prompt Caching（Anthropic 3 断点缓存） */
  enablePromptCache?: boolean
  /** 外部中断信号 */
  signal?: AbortSignal
  /** 调用方标签，仅用于回传给 onUsage 归因，不参与网络请求 */
  caller?: string
  /** 重试策略（仅在尚未产生模型输出前生效） */
  retry?: LLMRetryPolicy | false
  /** 可注入自定义 fetch（便于离线单测或代理封装） */
  fetchImpl?: typeof fetch
  /** 每次请求完成（成功或失败）时的脱敏计量回调 */
  onUsage?: (report: LLMUsageReport) => void
}

export interface ChatCompleteOptions extends Omit<StreamChatOptions, 'tools'> {
  temperature?: number
  maxTokens?: number
  /** 整体请求超时（毫秒），默认 60_000 */
  timeoutMs?: number
}

/** 兼容 Zod（v3 / v4）及其他支持 safeParse 的任意 Schema，不把 zod 绑定为硬依赖 */
export interface SafeParseSchema<T> {
  safeParse(input: unknown): { success: true; data: T } | { success: false; error: unknown }
}

export interface ChatJsonOptions<T> extends Omit<ChatCompleteOptions, 'responseFormat'> {
  /** 可选校验器：支持 Zod Schema（带 safeParse）或自定义断言函数 */
  schema?: SafeParseSchema<T> | ((raw: unknown) => T)
  /** 在校验前对解析出的对象做兼容性清洗 */
  normalize?: (raw: unknown) => unknown
  /** JSON 解析或 Schema 校验失败时，把报错反馈给模型自动重修的最大次数，默认 0（建议 1） */
  repairAttempts?: number
}

export interface LLMConnectionTestInput {
  apiKey?: string
  useStoredApiKey?: boolean
  connectionId?: string
  baseUrl: string
  model: string
  provider?: LLMProvider
}

export interface LLMModelFetchInput {
  apiKey?: string
  useStoredApiKey?: boolean
  connectionId?: string
  baseUrl: string
  provider?: LLMProvider
}

export type LLMModelFetchReason =
  | 'rate-limit'
  | 'server'
  | 'http'
  | 'missing-key'
  | 'auth'
  | 'not-found'
  | 'unsupported'
  | 'timeout'
  | 'network'
  | 'invalid-response'

export interface ModelCapability {
  contextWindow?: number
  maxOutputTokens?: number
}

export type LLMModelFetchResult =
  | { ok: true; models: string[]; capabilities: Record<string, ModelCapability> }
  | { ok: false; error: string; reason: LLMModelFetchReason; retryable: boolean }

export type LLMConnectionTestResult =
  | { ok: true; latencyMs: number; provider: ResolvedLLMProvider; model: string; reply: string }
  | { ok: false; error: string; code: LLMErrorCode; status?: number; latencyMs: number }
