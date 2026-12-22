import { expect, it, vi } from 'vitest'
import { buildSpeechRequest, buildTranscriptionRequest, chatBuffered, listModels, patchStreamingWavBytes } from '../src'

const config = { baseUrl: 'https://example.org/proxy', exactBaseUrl: true, apiKey: crypto.randomUUID(), model: 'demo' }

it.each([
  ['gemini', '/models/demo:generateContent', { candidates: [{ content: { parts: [{ thought: true, text: 'hidden' }, { text: 'ok' }] } }] }],
  ['anthropic', '/messages', { content: [{ type: 'thinking' }, { type: 'text', text: 'ok' }] }],
  ['openai', '/chat/completions', { choices: [{ message: { content: 'ok' } }] }],
] as const)('完整响应与模型发现复用 %s 代理前缀', async (provider, path, payload) => {
  const request = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => Response.json(payload))
  const result = await chatBuffered({
    config: { ...config, provider }, messages: [{ role: 'user', content: 'Hi' }],
    responseFormat: { type: 'json_object' }, fetchImpl: request,
  })
  expect(result).toBe('ok')
  const [url, init] = request.mock.calls[0]
  expect(url).toBe(config.baseUrl + path)
  const body = JSON.parse(String(init?.body))
  expect(body.stream).not.toBe(true)
  if (provider === 'gemini') expect(body.generationConfig.responseMimeType).toBe('application/json')
  if (provider === 'openai') expect(body.response_format.type).toBe('json_object')
  await listModels({ ...config, provider }, { fetchImpl: request })
  expect(request.mock.calls[1][0]).toBe(config.baseUrl + '/models')
})

it('拒绝远端缺密钥与空响应', async () => {
  const fetchImpl = vi.fn(async () => Response.json({ choices: [] }))
  await expect(chatBuffered({ config: { ...config, apiKey: '' }, messages: [], fetchImpl })).rejects.toThrow('API Key')
  expect(fetchImpl).not.toHaveBeenCalled()
  await expect(chatBuffered({ config, messages: [], fetchImpl })).rejects.toThrow('为空')
})

it('语音构造不含凭据，代理路径里的服务名不改变协议', () => {
  const proxy = { ...config, baseUrl: config.baseUrl + '/deepseek.com' }
  const request = buildSpeechRequest(proxy, ' Hi ')
  expect(request.url).toBe(proxy.baseUrl + '/audio/speech')
  expect(JSON.stringify(request)).not.toContain(config.apiKey)
  const { form, url } = buildTranscriptionRequest(proxy, new Blob(['a']), 'a.wav', 'ja')
  expect(url).toBe(proxy.baseUrl + '/audio/transcriptions')
  expect(form.get('language')).toBe('ja')
})

it('修复子视图的流式 WAV，不写原始数据', () => {
  const bytes = new Uint8Array(68).subarray(4)
  bytes.set(new TextEncoder().encode('RIFF'))
  bytes.set(new TextEncoder().encode('WAVEdata'), 8)
  const fixed = patchStreamingWavBytes(bytes)
  expect(fixed[16]).toBe(44)
  expect(bytes[16]).toBe(0)
})

it.each([
  ['openai', { prompt_tokens: 8, completion_tokens: 3, prompt_cache_hit_tokens: 2 }],
  ['anthropic', { input_tokens: 6, output_tokens: 3, cache_read_input_tokens: 2 }],
  ['gemini', { promptTokenCount: 7, toolUsePromptTokenCount: 1, candidatesTokenCount: 1, thoughtsTokenCount: 2, cachedContentTokenCount: 2 }],
] as const)('非流式用量 %s 不重复累计缓存，回调异常不改变主结果', async (provider, usage) => {
  const onUsage = vi.fn(async () => { throw new Error('disk') })
  const fetchImpl = async () => Response.json({
    usage, usageMetadata: usage, content: [{ type: 'text', text: 'ok' }],
    candidates: [{ content: { parts: [{ text: 'ok' }] } }],
    choices: [{ message: { content: 'ok' } }],
  })
  await expect(chatBuffered({ config: { ...config, provider }, messages: [], fetchImpl, onUsage })).resolves.toBe('ok')
  expect(onUsage).toHaveBeenCalledWith(expect.objectContaining({
    ok: true, provider, usage: { promptTokens: 8, completionTokens: 3, cacheReadTokens: 2 },
  }))
  expect(JSON.stringify(onUsage.mock.calls)).not.toContain(config.apiKey)
})

it('HTTP 失败只上报分类，未返回用量保持未知', async () => {
  const onUsage = vi.fn()
  await expect(chatBuffered({
    config, messages: [], onUsage, fetchImpl: async () => new Response('private', { status: 429 }),
  })).rejects.toMatchObject({ code: 'rate_limit' })
  expect(onUsage).toHaveBeenCalledWith(expect.objectContaining({ ok: false, usage: null, errorCode: 'rate_limit' }))
})
