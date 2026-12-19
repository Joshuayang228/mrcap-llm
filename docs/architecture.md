# mrcap-llm 架构设计

## 1. 分层结构

```text
src/
├── types.ts                # 唯一共享类型契约（LLMConfig / ChatMessage / StreamEvent / Usage / Error）
├── presets.ts              # 20+ 内置 Provider 入口预设、分组与反查
├── detection.ts            # 协议自动识别、appendApiPath 防重拼、本机回环安全无 Key 放行、脱敏掩码
├── errors.ts               # LLMError、retry-after 解析、413 上下文超限判定、脱敏中文错误分类
├── thinking.ts             # Thinking / Reasoning 开关启发式与缓存键工具
├── context-window.ts       # 保守上下文窗口家族启发式（扣除输出预留）
├── vision.ts               # Vision 乐观探测、进程内降级缓存与相关错误判定
├── failover.ts             # 顺序 Failover 字段继承与防递归策略
├── request-builders.ts     # OpenAI / Anthropic / Gemini 三协议纯请求构造器（含 Prompt Cache 与多模态）
├── stream.ts               # 三协议 SSE 统一流式引擎（首连/空闲超时、重试、Failover、Vision 自动去图重试）
├── json.ts                 # extractJsonString 与 chatJson（Schema 无关结构化校验 + 可选自动纠错重试）
├── discovery.ts            # 连接测试（testConnection）与三协议模型列表拉取（listModels）
├── index.ts                # 主入口公开导出（零 Node 专属依赖）
└── gate/
    └── index.ts            # `mrcap-llm/gate` TypeScript AST 防退化门禁
```

## 2. 设计原则

1. **流式单一路径**：`chatComplete` 与 `chatJson` 内部统一收敛到 `streamChat`，不维护第二套非流式请求与解析逻辑，确保重试、Failover、Thinking、Vision 降级和用量回调在所有调用模式完全一致。
2. **输出不可逆护栏**：一旦某次模型调用开始吐出首个有效模型事件（`text` / `thinking` / `tool_call_delta`），绝不再自动重试或切到 Failover 模型，杜绝两段模型输出拼接污染。
3. **可注入网络层**：所有发网函数支持传入 `fetchImpl`，单测 100% 离线确定性验证，不消耗真实 API 额度。
4. **安全与脱敏**：`allowsKeylessConnection` 仅放行 HTTP(S) 回环 OpenAI 兼容服务（拒绝 userinfo、域名伪装与局域网绕过）；错误消息绝不回显 API Key 或请求认证头。
