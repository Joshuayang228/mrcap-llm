# mrcap-llm 进展账本

## 进展总览

| 阶段 | 状态 | 一句话 | 文档 |
|------|------|--------|------|
| S0 项目初始化与施工合同 | ✅ 完成 | 落户 `个人项目/中台/mrcap-llm`，完成架构与 v0.1.0 施工合同 | [v0.1.0 施工合同](requirements/mrcap-llm-v0.1.0-contract.md) |
| S1 核心库与三协议引擎 | ✅ 完成 | 零依赖纯 fetch 实现三协议流式、Failover、Thinking、Vision、JSON 纠错、连接测试与三协议模型发现 | [架构设计](architecture.md) |
| S2 门禁、Skill 与离线消费验收 | ✅ 完成 | 19/19 单测、`mrcap-llm/gate`、`skills/mrcap-llm.md`、`tsup` 构建与离线 tarball 消费验证全绿 | [质量总控](quality.md) |
| S3 SceneSpeak 试点接入与 v0.1.0 发版 | ⏳ 进行中 | 推送 `Joshuayang228/mrcap-llm#v0.1.0` 并在 `英语学习` 试点替换本地副本 | [v0.1.0 施工合同](requirements/mrcap-llm-v0.1.0-contract.md) |

---

## 流水记录

### 2026-12-19

- **【决策】** 建立 `个人项目/中台/mrcap-llm` 独立开源仓，零第三方运行时依赖，合并 OpenMigo 的三协议流式/Failover/Thinking/Vision/缓存能力与 SceneSpeak 的 JSON 强校验和 Gemini 模型拉取能力。
