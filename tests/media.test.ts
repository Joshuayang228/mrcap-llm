import { describe, expect, it } from 'vitest'
import {
  buildTtsCacheKey,
  generateImage,
  inspectImageBytes,
  patchStreamingWavHeader,
  resetImageEditCapabilityCache,
  synthesizeSpeech,
  transcribeAudio,
} from '../src/media/index'

// 最小合法 PNG 头（24 字节，含 PNG 魔数）
const SAMPLE_PNG = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  Buffer.alloc(24),
])

function makeStreamingWav(payloadBytes: number): Buffer {
  const buf = Buffer.alloc(44 + payloadBytes)
  buf.write('RIFF', 0, 'ascii')
  buf.writeUInt32LE(0xffffffff, 4)
  buf.write('WAVE', 8, 'ascii')
  buf.write('fmt ', 12, 'ascii')
  buf.writeUInt32LE(16, 16)
  buf.write('data', 36, 'ascii')
  buf.writeUInt32LE(0xffffffff, 40)
  return buf
}

describe('mrcap-llm/media 多模态子出口', () => {
  it('魔数校验拦截伪造图片并识别合法 PNG', () => {
    expect(() => inspectImageBytes(Buffer.from('<html>error</html>'))).toThrow()
    const ok = inspectImageBytes(SAMPLE_PNG)
    expect(ok.mimeType).toBe('image/png')
  })

  it('OpenAI 垫图 404 时熔断并自动降级纯文生图', async () => {
    resetImageEditCapabilityCache()
    const calls: string[] = []
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input)
      calls.push(url)
      if (url.endsWith('/images/edits')) {
        return new Response('not found', { status: 404 })
      }
      return new Response(JSON.stringify({ data: [{ b64_json: SAMPLE_PNG.toString('base64') }] }), { status: 200 })
    }

    const res1 = await generateImage(
      { baseUrl: 'https://api.example.com/v1', apiKey: 'test-key', model: 'img-1' },
      '一只橘猫',
      { referenceImages: [{ bytes: SAMPLE_PNG, mimeType: 'image/png' }], fetchImpl: mockFetch },
    )
    expect(res1.mimeType).toBe('image/png')
    expect(calls).toEqual([
      'https://api.example.com/v1/images/edits',
      'https://api.example.com/v1/images/generations',
    ])

    // 第二次同端点同模型直接跳过 /images/edits
    calls.length = 0
    await generateImage(
      { baseUrl: 'https://api.example.com/v1', apiKey: 'test-key', model: 'img-1' },
      '另一只橘猫',
      { referenceImages: [{ bytes: SAMPLE_PNG, mimeType: 'image/png' }], fetchImpl: mockFetch },
    )
    expect(calls).toEqual(['https://api.example.com/v1/images/generations'])
  })

  it('Gemini 生图解析 inlineData 与 aspectRatio', async () => {
    let sentBody = ''
    const mockFetch: typeof fetch = async (_input, init) => {
      sentBody = String(init?.body ?? '')
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ inlineData: { mimeType: 'image/png', data: SAMPLE_PNG.toString('base64') } }],
              },
            },
          ],
        }),
        { status: 200 },
      )
    }

    const res = await generateImage(
      { baseUrl: 'https://generativelanguage.googleapis.com', apiKey: 'test-key', model: 'gemini-image' },
      '海边日落',
      { aspectRatio: '16:9', fetchImpl: mockFetch },
    )
    expect(res.mimeType).toBe('image/png')
    expect(sentBody).toContain('"aspectRatio":"16:9"')
  })

  it('TTS 修复 DeepSeek 流式 WAV 0xFFFFFFFF 头部并生成稳定缓存键', async () => {
    const rawWav = makeStreamingWav(100)
    const fixed = patchStreamingWavHeader(rawWav)
    expect(fixed.readUInt32LE(4)).toBe(rawWav.byteLength - 8)
    expect(fixed.readUInt32LE(40)).toBe(100)

    const k1 = buildTtsCacheKey({ text: 'Hello world', model: 'deepseek-tts', voice: 'stella', format: 'wav' })
    const k2 = buildTtsCacheKey({ text: '  Hello world  ', model: 'deepseek-tts', voice: 'stella', format: 'wav' })
    expect(k1).toBe(k2)

    let hitUrl = ''
    const mockFetch: typeof fetch = async (input) => {
      hitUrl = String(input)
      return new Response(new Uint8Array(rawWav), { status: 200 })
    }
    const ttsRes = await synthesizeSpeech(
      { baseUrl: 'https://api.deepseek.com', apiKey: 'test-key', model: 'deepseek-tts' },
      { text: 'Good morning', fetchImpl: mockFetch },
    )
    expect(hitUrl).toBe('https://api.deepseek.com/v1/tools/tts')
    expect(ttsRes.format).toBe('wav')
    expect(ttsRes.bytes.readUInt32LE(40)).toBe(100)
  })

  it('STT 自动适配 OpenAI /audio/transcriptions 与 DeepSeek /tools/asr', async () => {
    const urls: string[] = []
    const mockFetch: typeof fetch = async (input) => {
      urls.push(String(input))
      return new Response(JSON.stringify({ text: 'hello from audio' }), { status: 200 })
    }

    const r1 = await transcribeAudio(
      { baseUrl: 'https://api.openai.com/v1', apiKey: 'test-key', model: 'whisper-1', language: 'en' },
      { bytes: Buffer.from([1, 2, 3, 4]), mimeType: 'audio/wav', fetchImpl: mockFetch },
    )
    const r2 = await transcribeAudio(
      { baseUrl: 'https://api.deepseek.com', apiKey: 'test-key', model: 'asr' },
      { bytes: Buffer.from([1, 2, 3, 4]), mimeType: 'audio/wav', fetchImpl: mockFetch },
    )
    expect(r1.text).toBe('hello from audio')
    expect(r2.text).toBe('hello from audio')
    expect(urls).toEqual([
      'https://api.openai.com/v1/audio/transcriptions',
      'https://api.deepseek.com/v1/tools/asr',
    ])
  })
})
