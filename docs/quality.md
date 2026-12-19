# 质量总控

提交与发版前必须运行 `npm run verify`，按顺序执行：

| 命令 | 检查范围 |
| --- | --- |
| `npm run typecheck` | 库、门禁与单元测试的严格 TypeScript 检查 |
| `npm run test` | 三协议请求构造、SSE 流式、重试、Failover、Vision 降级、JSON 提取与自动纠错、连接测试、三协议模型发现、AST 门禁 |
| `npm run build` | `tsup` 构建 `dist/index.js`、`dist/gate.js` 及 `.d.ts` |
| `npm run test:consumer` | 临时目录离线安装 npm tarball，验证公开出口、类型解析、运行三协议流式/JSON 校验与 AST 门禁 |
