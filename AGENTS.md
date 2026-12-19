# AGENTS.md — mrcap-llm 项目权威规则

<!-- RULE_HIERARCHY:START -->
> 规则层级：**L4 · 独立项目规则**
> 规则链（父 → 子）：`L1 <Vault>/AGENTS.md` → `L2 <Vault>/积核/项目/AGENTS.md` → `L3 <Vault>/积核/项目/个人项目/AGENTS.md` → `L3.5 <Vault>/积核/项目/个人项目/中台/AGENTS.md` → `L4 <Vault>/积核/项目/个人项目/中台/mrcap-llm/AGENTS.md`
> 加载约定：仅适用于 `<Vault>`（`瓶盖的AI碎碎念`）内部；始终按父 → 子读取。若 Agent 从子目录或独立 Git repo root 启动且未自动加载上层规则，必须主动补读；冲突时近层优先，安全红线不可覆盖。
<!-- RULE_HIERARCHY:END -->

> `AGENTS.md` 是本项目面向所有开发 Agent 的 canonical source。
> Claude Code 通过同目录 `CLAUDE.md` 的 `@AGENTS.md` 导入；其他工具直接读取。

## 项目定位

`mrcap-llm` 是瓶盖先生个人 App 工厂的**零依赖多协议 LLM 接入中台**（开源仓库 `Joshuayang228/mrcap-llm`），提纯自 OpenMigo（`my-agent`）与 SceneSpeak（`英语学习`）的真实生产调用层。

产品方向优先保护：

- **零运行时重依赖、纯标准 `fetch`** — 主出口 `mrcap-llm` 不引入任何第三方运行时包，也不依赖 React、Electron、SQLite 或宿主日志库；在 Node 20+、Electron 主进程、Express/Fastify 后端及边缘运行时均可直接运行。
- **三协议统一、国产模型友好** — 一套配置与事件流覆盖 OpenAI Compatible / Anthropic Messages / Google Gemini，内建完整国内/海外/编程套餐/本地 Provider 预设、`appendApiPath` 防重拼、本机回环安全无 Key 放行、Thinking 开关启发式、Prompt Caching 与 Vision 降级。
- **安全与脱敏红线** — 凭据（API Key）仅作为单次请求输入，不落盘、不写入错误信息或回调元数据；对外部调用方暴露友好的结构化中文错误信息。
- **AI 友好与门禁兜底** — 自带 `skills/mrcap-llm.md` 与 `mrcap-llm/gate` AST 门禁，阻止消费项目手写裸 `fetch(.../chat/completions)` 或硬编码凭据。

## 启动上下文

- 施工合同：[docs/requirements/mrcap-llm-v0.1.0-contract.md](docs/requirements/mrcap-llm-v0.1.0-contract.md)
- 架构说明：[docs/architecture.md](docs/architecture.md)
- 质量总控：[docs/quality.md](docs/quality.md)
- 进展账本：[docs/progress.md](docs/progress.md)

## 硬约束

- 主出口 `src/index.ts` 与所有核心模块严禁导入 `node:fs`、`electron`、`react` 等环境耦合依赖（仅 `src/gate/index.ts` 可使用 `node:fs` / `node:path` / `typescript`）。
- 修改任何请求构造、SSE 解析、重试、Failover 或 JSON 校验逻辑，必须同步补充对应的 Vitest 离线单元测试（使用注入式 `fetchImpl`，不发起真实付费网络请求）。
- 提交前必须通过 `npm run verify`（`typecheck` + `test` + `build` + `test:consumer` 离线 tarball 验证）。
