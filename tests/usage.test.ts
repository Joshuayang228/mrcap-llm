import { expect, it, vi } from 'vitest'
import { chatBuffered, detectServiceVendor, trackSpeechUsage, type UsageReport } from '../src'
import { synthesizeSpeech, transcribeAudio } from '../src/media'

const config = { baseUrl: 'https://api.deepseek.com/v1', apiKey: crypto.randomUUID(), model: 'demo' }

it('非流式调用区分服务商和协议，代理地址不能冒充服务商', async () => {
  expect(detectServiceVendor('https://example.org/api.deepseek.com')).toBe('custom')
  const onUsage = vi.fn()
  await chatBuffered({ config, messages: [], onUsage,
    fetchImpl: async () => Response.json({ choices: [{ message: { content: 'ok' } }] }) })
  expect(onUsage).toHaveBeenCalledWith(expect.objectContaining({ vendor: 'DeepSeek', provider: 'openai' }))
})

it('合成只计实际请求，回调异常不改变音频结果，内容和凭据不入账', async () => {
  const reports: UsageReport[] = []
  const onUsage = async (event: UsageReport) => { reports.push(event); throw Error('disk') }
  const fetchImpl = vi.fn(async () => new Response('sound'))
  await expect(synthesizeSpeech(config, { text: ' ', fetchImpl, onUsage })).rejects.toThrow()
  const audio = await synthesizeSpeech(config, { text: ' 秘密🎵 ', caller: 'demo', fetchImpl, onUsage })
  expect(audio.bytes.toString()).toBe('sound')
  expect(fetchImpl).toHaveBeenCalledOnce()
  expect(reports).toMatchObject([{ caller: 'demo', vendor: 'DeepSeek', provider: 'deepseek', ok: true,
    model: 'deepseek-tts', media: { kind: 'tts', characters: 3 }, usage: null }])
  for (const value of ['秘密', 'sound', config.apiKey, config.baseUrl]) expect(JSON.stringify(reports)).not.toContain(value)
})

it('识别请求失败仍上报实际字节，保留原始错误', async () => {
  const onUsage = vi.fn(() => { throw Error('disk') })
  await expect(transcribeAudio({ ...config, speechProtocol: 'openai' }, {
    bytes: Buffer.from('demo'), mimeType: 'audio/wav', onUsage,
    fetchImpl: async () => new Response('private', { status: 429 }),
  })).rejects.toThrow('429')
  expect(onUsage).toHaveBeenCalledOnce()
  expect(onUsage).toHaveBeenCalledWith(expect.objectContaining({
    vendor: 'DeepSeek', provider: 'openai', ok: false, media: { kind: 'stt', bytes: 4 },
  }))
})

it('原生适配器只转发白名单字段', async () => {
  const onUsage = vi.fn()
  const input = { kind: 'stt' as const, bytes: 8, secret: 'private' }
  await trackSpeechUsage(config, input, { onUsage }, async () => 'ok')
  expect(onUsage.mock.calls[0][0].media).toEqual({ kind: 'stt', bytes: 8 })
})

it('模型名称清理后，识别请求与记录使用相同默认值', async () => {
  const onUsage = vi.fn()
  await transcribeAudio({ ...config, speechProtocol: 'openai', model: '  ' }, {
    bytes: Buffer.from('demo'), mimeType: 'audio/wav', onUsage,
    fetchImpl: async (_, init) => {
      expect((init?.body as FormData).get('model')).toBe('whisper-1')
      return Response.json({ text: 'ok' })
    },
  })
  expect(onUsage.mock.calls[0][0].model).toBe('whisper-1')
})
