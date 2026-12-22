import { expect, it, vi } from 'vitest'
import { buildSpeechRequest, buildTranscriptionRequest, chatBuffered, extractJsonString, listModels } from '../src'

// SceneSpeak 42e5559 的实际输入边界，数组与对象的约定分开验证。
const config = { baseUrl: 'https://example.org/proxy', exactBaseUrl: true, model: 'demo', apiKey: crypto.randomUUID() }

it.each(['[注]', '[1]', '[说明]'])('对象前缀 %s 不抢占正文', prefix => {
  expect(extractJsonString(prefix + ' {"a":1}', 'object')).toBe('{"a":1}')
  expect(extractJsonString('[{"a":1}]', 'object')).toBe('[{"a":1}]')
  expect(extractJsonString('[1] {"a":1}')).toBe('[1]')
})

it.each([400, 429, 500])('模型列表保留 HTTP %i，GET 不额外声明 JSON 类型', async status => {
  const request = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => new Response(null, { status }))
  const result = await listModels({ ...config, provider: 'anthropic' }, { fetchImpl: request, anthropicBearer: true })
  expect(result.ok).toBe(false)
  if (!result.ok) expect(result.error).toContain(String(status))
  const headers = new Headers(request.mock.calls[0][1]?.headers)
  expect(headers.has('content-type')).toBe(false)
  expect(headers.has('authorization')).toBe(true)
  expect(headers.has('x-api-key')).toBe(true)
})

it.each([[400, 'context_length', '上下文'], [429, 'rate_limit', '频繁'], [500, 'server', '不可用']] as const)(
  '错误提示与计量分类一致 %i', async (status, code, hint) => {
    const onUsage = vi.fn()
    const result = chatBuffered({
      config, messages: [], onUsage,
      fetchImpl: async () => new Response('context_length_exceeded ' + config.apiKey, { status }),
    })
    await expect(result).rejects.toMatchObject({ code, message: expect.stringContaining(hint) })
    await expect(result).rejects.not.toThrow(config.apiKey)
    expect(onUsage).toHaveBeenCalledWith(expect.objectContaining({ errorCode: code }))
  },
)

it('代理可显式使用 DeepSeek 或 OpenAI，默认按域名识别', () => {
  const deep = { ...config, speechProtocol: 'deepseek' as const }
  expect(buildSpeechRequest(deep, 'hi')).toMatchObject({ format: 'wav', voice: 'stella', url: config.baseUrl + '/tools/tts' })
  expect(buildTranscriptionRequest(deep, new Blob(), 'a.wav').url).toBe(config.baseUrl + '/tools/asr')
  expect(buildSpeechRequest({ ...config, baseUrl: 'https://api.deepseek.com/v1', speechProtocol: 'openai' }, 'hi').format).toBe('mp3')
})
