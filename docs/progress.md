# mrcap-llm 进展账本

## 进展总览

| 阶段 | 状态 | 一句话 | 文档 |
|------|------|--------|------|
| S0 项目初始化与施工合同 | ✅ 完成 | 落户 `个人项目/中台/mrcap-llm`，完成架构与 v0.1.0 施工合同 | [v0.1.0 施工合同](requirements/mrcap-llm-v0.1.0-contract.md) |
| S1 核心库与三协议引擎 | ✅ 完成 | 零依赖纯 fetch 实现三协议流式、Failover、Thinking、Vision、JSON 纠错、连接测试与三协议模型发现 | [架构设计](architecture.md) |
| S2 门禁、Skill 与离线消费验收 | ✅ 完成 | 19/19 单测、`mrcap-llm/gate`、`skills/mrcap-llm.md`、`tsup` 构建与离线 tarball 消费验证全绿 | [质量总控](quality.md) |
| S3 v0.1.0 远端发版与消费端复验 | ✅ 完成 | 推送 `Joshuayang228/mrcap-llm#v0.1.0`，完成远端安装复验（`英语学习` 工作区并发修改中，待空闲后接入试点） | [v0.1.0 施工合同](requirements/mrcap-llm-v0.1.0-contract.md) |

---

## 流水记录

### 2026-12-21

- **【完成】** 发布 `v0.2.1`：对照 OpenMigo `image-generation.ts` 与 `restricted-fetch.ts` 修复 `mrcap-llm/media` 安全与回退缺口——补齐外部下载 URL SSRF 拦截（拒绝环回/内网/云元数据 IP、非 HTTPS 跨源与内嵌凭据）+ `redirect: 'error'` + 8MB 有界流式读取、`baseUrl` 严格校验、OpenAI `/images/edits` 413 裁切 3 张重试后 404/405/501 平滑降级、Gemini `inlineData` 严格 Base64 与 MIME 魔数一致性校验，并将 `mrcap-llm/media` 纳入离线 tarball 消费验收（35/35 单测全绿）。
- **【完成】** 发布 `v0.2.0`：新增 `mrcap-llm/media` 多模态子出口（生图 / TTS / STT）。

### 2026-12-20

- **【完成】** 发布 `v0.1.2`：新增 OpenAI 兼容端点拒绝 `stream_options` 时的自动降级与进程内缓存，补齐 Anthropic `message_stop` 提前结束释放长连接，全量 27/27 单测与离线 tarball 消费验收通过。

### 2026-12-19

- **【完成】** 发布 `v0.1.0`（`880252f`）并推送至 `https://github.com/Joshuayang228/mrcap-llm`；`typecheck` + 19/19 单测 + `tsup` 双入口构建 + 离线 tarball 消费端验证 + 远端 Git Tag 安装复验通过。
- **【决策】** 建立 `个人项目/中台/mrcap-llm` 独立开源仓，零第三方运行时依赖，合并 OpenMigo 的三协议流式/Failover/Thinking/Vision/缓存能力与 SceneSpeak 的 JSON 强校验和 Gemini 模型拉取能力。
