# mrcap-llm

瓶盖先生个人 App 工厂的**零依赖多协议 LLM 接入中台**（MIT 开源），提纯自 OpenMigo 与 SceneSpeak 生产实践。

## 统一用量回调

文本和语音可共用一个观察者。服务商由最终请求的官方域名识别，其他地址返回 custom。provider 仍表示协议。应用负责存储、价格和展示。

```ts
import { chatComplete, type UsageReport, type LLMConfig } from 'mrcap-llm'
import { synthesizeSpeech, type SynthesizeSpeechConfig } from 'mrcap-llm/media'

async function demo(config: LLMConfig, voice: SynthesizeSpeechConfig, onUsage: (r: UsageReport) => void) {
  const text = await chatComplete({ config, messages: [{ role: 'user', content: 'Say hello' }], onUsage })
  return synthesizeSpeech(voice, { text, caller: 'preview', onUsage })
}
```

语音事件的 media 为配音字符数或识别输入字节数，usage 为 null。计数包括失败的远程请求，不等同于扣款。原生桥可在缓存未命中后使用主出口 trackSpeechUsage 包裹传输。使用 media 内置回调时不要重复包裹。

## 核心能力

- **零第三方运行时依赖**：基于标准 `fetch` 与 `ReadableStream`，兼容 Node 20+、Electron 主进程、Express/Fastify 后端及边缘运行时。
- **三协议统一**：一套配置与事件流覆盖 **OpenAI Compatible**（含 DeepSeek / 百炼 / 智谱 / 火山 Ark / 硅基流动 / Kimi / MiniMax / OpenRouter / Ollama）、**Anthropic Messages**（含 3 断点 Prompt Cache 与 Extended Thinking 签名回传）、**Google Gemini**。
- **三大调用原语**：`streamChat`（统一流式事件）、`chatComplete`（非流式收敛）、`chatJson`（稳健 JSON 抠取 + 兼容 Zod 的无耦合 Schema 校验 + 可选自动纠错重试）。
- **生产级稳定性**：429/5xx 指数退避重试（遵从 `retry-after` 上限）、首连与单包空闲超时、顺序 `failover`（输出启动后及 413 上下文超限绝不误切）、Vision 首次失败自动去图降级、脱敏中文错误分类。
- **设置页开箱工具**：21 项内置 `PROVIDER_PRESETS`、`appendApiPath` 防 `/v1/v1` 重拼、严格回环 `allowsKeylessConnection`、`testConnection`、`listModels`（三协议全通）与 `getEffectiveContextWindow`。
- **多模态子出口（`mrcap-llm/media`）**：独立按需引入，不增文本项目体积；提供 `generateImage`（OpenAI Images/Edits 垫图熔断降级 + Gemini `inlineData` + 魔数校验）、`synthesizeSpeech`（DeepSeek 流式 WAV 头修复 + OpenAI TTS）与 `transcribeAudio`（DeepSeek / OpenAI STT）。
- **AI 协作门禁**：内置 `mrcap-llm/gate` TypeScript AST 安全门禁与 `skills/mrcap-llm.md`。

## 安装与使用

```json
{
  "dependencies": {
    "mrcap-llm": "github:Joshuayang228/mrcap-llm#v0.4.0"
  }
}
```

```ts
import { chatJson, streamChat, listModels, testConnection } from 'mrcap-llm'
```

## 验证命令

```bash
npm run verify
```

## 浏览器与原生网络桥

语音配置的 `speechProtocol` 可选 `auto`（默认）、`deepseek` 或 `openai`。自建网关支持 DeepSeek 工具接口时，合成与转写可分别指定。需要同时发送 Bearer 和 x-api-key 的 Anthropic 代理可在 listModels 第二参数设置 anthropicBearer 为 true。Gemini 仅使用请求头传递密钥。
对象输出可用 `extractJsonString(text, 'object')` 跳过前置的 [注] 或 [1]。升级前后的协议样本见 tests/compatibility.test.ts。

主出口的 `chatBuffered` 接收三协议完整 JSON 响应，支持 fetchImpl 和 signal。它只发起一次请求，调用方管理超时，可通过 onUsage 接收用量，缺失时为 null，不提供重试或工具执行。常规服务端仍推荐 chatComplete / chatJson。
语音使用 `buildSpeechRequest`、`buildTranscriptionRequest` 和 `patchStreamingWavBytes`。宿主负责认证头、原生二进制传输和缓存。Node 端继续使用 mrcap-llm/media。
当 baseUrl 已指向完整代理前缀，设置 exactBaseUrl 为 true 可禁止自动补版本路径。DeepSeek 语音按域名识别，代理路径包含 deepseek.com 不再切换协议。
