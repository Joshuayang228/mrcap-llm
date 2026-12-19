# mrcap-llm v0.1.0 施工合同

- **目标仓库**：`积核/项目/个人项目/中台/mrcap-llm`（GitHub：`Joshuayang228/mrcap-llm`，MIT）
- **状态**：施工中
- **事实来源**：提纯合并 `OpenMigo`（`electron/main/llm/` + `src/shared/provider-presets.ts` + `llm-connection-test.ts` + `llm-model-fetch.ts`）与 `SceneSpeak`（`英语学习/server/llm/client.ts` + `provider-presets.ts`）。

## 1. 本次完整边界（v0.1.0）

### 必做项
1. **Provider 预设与协议路由**
   - 统一 `PROVIDER_PRESETS`、`PROVIDER_PRESET_GROUPS`、`QUICK_PROVIDER_ENTRIES`、`detectPresetIdFromBaseUrl`
   - `detectProviderFromBaseUrl` / `detectProvider` / `appendApiPath`（消除 `/v1/v1`、`/v1beta/v1beta`，保护 `/api/v3`、`/api/paas/v4`）
   - `allowsKeylessConnection` / `hasLLMAuthentication` / `sameConnectionEndpoint` / `maskSecret`
2. **三协议纯请求构造器与响应解析**
   - OpenAI Compatible（含 DeepSeek / 百炼 / 智谱 / 火山 / 硅基流动 / Kimi / MiniMax / OpenRouter / Ollama）
   - Anthropic Messages（含 3 断点 Prompt Cache、Extended Thinking `thinking` / `redacted_thinking` / `signature` 回传）
   - Google Gemini（含 `systemInstruction`、`functionCall` / `functionResponse`、多模态 `inlineData`、`responseMimeType`、`thought` 块）
3. **三大核心调用原语**
   - `streamChat`：统一 `AsyncGenerator<LLMStreamEvent, StreamChatResult>`，含首连超时、SSE 空闲超时、429/5xx 指数退避重试（遵从 `retry-after` 上限）、顺序 `failover`、413 阻止误降级、Vision 首次失败去图重试、标准 `onEvent` / `onUsage` 回调、可注入 `fetchImpl`
   - `chatComplete`：基于 `streamChat` 收敛的非流式便捷入口，支持覆盖 `temperature` / `maxTokens` / `timeoutMs` / `responseFormat`
   - `chatJson` + `extractJsonString`：稳健提取 JSON（兼容 ` ```json ` 包裹与前后解释文本），支持任意带 `safeParse` 的 Schema（兼容 Zod 而不强依赖 Zod）或自定义校验函数，支持可选一次自动纠错重试
4. **设置页配套与辅助工具**
   - `validateConnectionTestInput` / `testConnection`
   - `validateModelFetchInput` / `listModels`（OpenAI + Anthropic + Gemini 三协议全通，附带模型能力提示解析）
   - `prefersThinkingDisabledByHeuristic` / `getEffectiveContextWindow`
   - `LLMError` + `isContextLengthError` + `isRetryableLLMError` + `classifyLLMError`（脱敏中文报错）
5. **AI 交付与离线消费验证**
   - `skills/mrcap-llm.md`
   - `mrcap-llm/gate` AST 防退化门禁（防裸调模型 HTTP 端点、防硬编码常见 API Key 前缀）
   - 完整 Vitest 单元测试 + `tests/consumer/verify.mjs` 离线 tarball 安装与运行验收
6. **真实产品试点**
   - 接入 `英语学习`（`SceneSpeak`），替换其本地复制的 `server/llm/client.ts` 与 `src/shared/provider-presets.ts`，跑通全部单测与构建

### 明确不做（留待后续版本）
- UI 设置表单组件（留给 `mrcap-kit` 用 `mrcap-ui` + `mrcap-llm` 组合）
- 凭据加密存储（由宿主 `safeStorage` / `.env` / 数据库负责）
- Agent Loop 与工具执行（留待未来 `mrcap-agent`）
- 图片生成与语音 TTS/STT（规划于 `v0.2.0` 的 `mrcap-llm/image`、`mrcap-llm/audio`）
- `OpenMigo` 私有 `RegisteredModelRequest` 资产签名体系（留在 OpenMigo 适配层）

## 2. 验收门禁

1. `mrcap-llm`：`npm run verify`（`tsc --noEmit` + `vitest run` + `tsup` + `test:consumer` 离线 tarball）100% 通过。
2. `英语学习`：安装 `github:Joshuayang228/mrcap-llm#v0.1.0` 后，`npm run typecheck`、`npm run test`、`npm run build` 100% 通过。
3. 远端 GitHub 仓 `Joshuayang228/mrcap-llm` 推送 `main` 与 `v0.1.0` Tag，中台规则索引同步更新。
