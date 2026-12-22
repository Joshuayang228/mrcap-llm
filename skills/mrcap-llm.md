# mrcap-llm AI 协作开发规范

> 当你在消费项目中使用 `mrcap-llm` 接入大模型能力时，遵守以下约束。

## 1. 30 秒接入

文本与语音共用 UsageReport 观察者。调用 media 下的 synthesizeSpeech 和 transcribeAudio 时将 caller 与 onUsage 放入第二个参数。原生自定义传输仅在缓存未命中后用 trackSpeechUsage 包裹一次，不叠加两种记录方式。vendor 标记最终服务商，provider 标记协议。语音的 usage 为 null，media 记录字符数或字节数，禁止折算成 Token。

```json
{
  "dependencies": {
    "mrcap-llm": "github:Joshuayang228/mrcap-llm#v0.1.0"
  }
}
```

## 2. 唯一打模型入口

- **流式对话 / 工具调用**：统一调用 `streamChat({ config, messages, tools, enablePromptCache, onUsage, signal })`
- **一次性纯文本**：统一调用 `chatComplete({ config, messages, temperature, maxTokens, timeoutMs })`
- **结构化 JSON 输出**：统一调用 `chatJson({ config, messages, schema, normalize, repairAttempts: 1 })`
- **设置页连接测试与拉模型**：统一调用 `testConnection(config)` 与 `listModels(config)`
- **Provider 预设与协议检测**：统一复用 `PROVIDER_PRESETS`、`PROVIDER_PRESET_GROUPS`、`detectProvider`、`detectPresetIdFromBaseUrl`、`appendApiPath`

## 3. 四条铁律

1. **禁止手写裸 `fetch` 调模型端点**：不得在业务或路由里直接 `fetch('.../chat/completions')`、`/v1/messages` 或 `:generateContent`。
2. **禁止硬编码 API Key**：凭据一律来自环境变量、Electron `safeStorage` 或本地加密配置工厂；日志和前端预览仅允许使用 `maskSecret(apiKey)`。
3. **禁止弱字符串判断本机免密**：判断 Ollama / LM Studio 等无 Key 本机服务必须用 `allowsKeylessConnection(config)`，禁止写 `baseUrl.includes('localhost')`。
4. **低延迟/辅助任务优先关闭 Thinking**：可通过 `prefersThinkingDisabledByHeuristic(baseUrl, model)` 决定是否附加 `thinking: { type: 'disabled' }`，避免思考过程耗尽 `maxTokens`。

## 4. 消费项目一键接入 AST 门禁

```ts
import { auditMrcapLlm, formatMrcapLlmGateViolations } from 'mrcap-llm/gate'

it('LLM 接入符合 mrcap-llm 安全门禁', () => {
  const violations = auditMrcapLlm({ srcDir: 'server' })
  expect(formatMrcapLlmGateViolations(violations)).toBe('')
})
```

## WebView 接入

网络桥只返回完整 JSON 时，使用主出口 chatBuffered 与 listModels。不要复制三协议请求或把 Key 放在 URL 中。原生音频桥使用 buildSpeechRequest、buildTranscriptionRequest 和 patchStreamingWavBytes，保留宿主的二进制解码。浏览器不要导入依赖 Node 的媒体子出口。
