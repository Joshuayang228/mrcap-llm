# 质量总控

## v0.4.0 用量回调

tests/usage.test.ts 覆盖服务商与协议区分、语音观察者异常隔离、输入脱敏与模型名一致性。tests/llm.test.ts 检查跨服务商回退，tests/consumer/verify.mjs 检查安装后可用的统一类型及运行时导出。npm run verify 仅用离线响应。

## v0.3.1 消费端兼容性

运行 npm run verify。tests/compatibility.test.ts 覆盖对象引用前缀、数组保留、错误分类与用量事件、列表鉴权和语音协议。tests/llm.test.ts 通过模拟 SSE 校验 chatJson 一次解析成功。消费测试独立安装 tarball。模拟请求不能证明代理支持所有请求头，部署时需验证 Gemini 的 x-goog-api-key 转发。

提交与发版前必须运行 `npm run verify`，按顺序执行：

| 命令 | 检查范围 |
| --- | --- |
| `npm run typecheck` | 库、门禁与单元测试的严格 TypeScript 检查 |
| `npm run test` | 三协议请求构造、SSE 流式、重试、Failover、Vision 降级、JSON 提取与自动纠错、连接测试、三协议模型发现、AST 门禁 |
| `npm run build` | `tsup` 构建 `dist/index.js`、`dist/gate.js` 及 `.d.ts` |
| `npm run test:consumer` | 临时目录离线安装 npm tarball，验证公开出口、类型解析、运行三协议流式/JSON 校验与 AST 门禁 |
