# mrcap-llm

瓶盖先生个人 App 工厂的**零依赖多协议 LLM 接入中台**（MIT 开源），提纯自 OpenMigo 与 SceneSpeak 生产实践。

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
    "mrcap-llm": "github:Joshuayang228/mrcap-llm#v0.2.1"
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
