/**
 * mrcap-llm 唯一共享类型契约。
 *
 * 背景：桌面 Agent、Web 工具 App 与服务端任务各自重复定义消息、工具调用、用量与错误类型。
 * 设计意图：提炼覆盖 OpenAI / Anthropic / Gemini 三协议的最小完备类型集，零宿主依赖。
 * 关键约束：不包含任何 Electron / React / 数据库专属字段；凭据字段绝不出现在回调日志快照中。
 */
type LLMProvider = 'auto' | 'openai' | 'anthropic' | 'gemini';

type SpeechProtocol = 'auto' | 'deepseek' | 'openai';
declare function isDeepSeekMediaEndpoint(baseUrl: string, protocol?: SpeechProtocol): boolean;

type ImageAspectRatio = '1:1' | '3:4' | '4:3' | '16:9' | '9:16';
type SupportedImageMime = 'image/png' | 'image/jpeg' | 'image/webp';
interface GeneratedImageBytes {
    bytes: Buffer;
    mimeType: SupportedImageMime;
}
interface MediaConnectionConfig {
    provider?: LLMProvider;
    /** 已配置完整前缀的代理不再自动追加 v1 或 v1beta。 */
    exactBaseUrl?: boolean;
    baseUrl: string;
    apiKey?: string;
    model: string;
    timeoutMs?: number;
}
interface GenerateImageOptions {
    /** 可选参考垫图（最多 9 张，单张不超过 4MB）；Gemini 附 inlineData，OpenAI 走 /images/edits 并在不支持时自动降级纯文生图。 */
    referenceImages?: ReadonlyArray<GeneratedImageBytes>;
    aspectRatio?: ImageAspectRatio;
    signal?: AbortSignal;
    fetchImpl?: typeof fetch;
}
interface SynthesizeSpeechConfig extends MediaConnectionConfig {
    speechProtocol?: SpeechProtocol;
    voice?: string;
    format?: 'mp3' | 'wav';
}
interface SynthesizeSpeechInput {
    text: string;
    voice?: string;
    format?: 'mp3' | 'wav';
    signal?: AbortSignal;
    fetchImpl?: typeof fetch;
}
interface SynthesizeSpeechResult {
    bytes: Buffer;
    format: 'mp3' | 'wav';
    mimeType: 'audio/mpeg' | 'audio/wav';
    cacheKey: string;
    voice: string;
}
interface TranscribeAudioConfig extends MediaConnectionConfig {
    speechProtocol?: SpeechProtocol;
    language?: string;
}
interface TranscribeAudioInput {
    bytes: Buffer;
    mimeType: string;
    fileName?: string;
    language?: string;
    signal?: AbortSignal;
    fetchImpl?: typeof fetch;
}
interface TranscribeAudioResult {
    text: string;
}

declare const MAX_GENERATED_IMAGE_BYTES: number;
declare const MAX_IMAGE_REFERENCE_COUNT = 9;
declare class MediaGenerationError extends Error {
    constructor(message: string);
}
declare function resetImageEditCapabilityCache(): void;
/**
 * 基于文件头魔数校验光栅图片（PNG / JPEG / WEBP，且严格有界 ≤ 8MB），防止错误 HTML/文本伪装图片。
 */
declare function inspectImageBytes(bytes: Buffer): GeneratedImageBytes;
/**
 * 统一生图原语（适配 OpenAI Images / Edits 垫图降级与 Gemini inlineData 协议）。
 */
declare function generateImage(config: MediaConnectionConfig, prompt: string, options?: GenerateImageOptions): Promise<GeneratedImageBytes>;

declare function patchStreamingWavHeader(buffer: Buffer): Buffer;
declare function buildTtsCacheKey(input: {
    text: string;
    model: string;
    voice: string;
    format: 'wav' | 'mp3';
}): string;
/**
 * 统一确定性 TTS 语音合成原语（自动适配 DeepSeek `/tools/tts` 与 OpenAI 兼容 `/v1/audio/speech`）。
 */
declare function synthesizeSpeech(config: SynthesizeSpeechConfig, input: SynthesizeSpeechInput): Promise<SynthesizeSpeechResult>;
/**
 * 统一确定性 STT 语音转写原语（自动适配 DeepSeek `/tools/asr` 与 OpenAI 兼容 `/v1/audio/transcriptions`）。
 */
declare function transcribeAudio(config: TranscribeAudioConfig, input: TranscribeAudioInput): Promise<TranscribeAudioResult>;

export { type GenerateImageOptions, type GeneratedImageBytes, type ImageAspectRatio, MAX_GENERATED_IMAGE_BYTES, MAX_IMAGE_REFERENCE_COUNT, type MediaConnectionConfig, MediaGenerationError, type SupportedImageMime, type SynthesizeSpeechConfig, type SynthesizeSpeechInput, type SynthesizeSpeechResult, type TranscribeAudioConfig, type TranscribeAudioInput, type TranscribeAudioResult, buildTtsCacheKey, generateImage, inspectImageBytes, isDeepSeekMediaEndpoint, patchStreamingWavHeader, resetImageEditCapabilityCache, synthesizeSpeech, transcribeAudio };
