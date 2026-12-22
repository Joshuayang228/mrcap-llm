import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const repoRoot = resolve(import.meta.dirname, '..', '..')
const tempRoot = mkdtempSync(join(tmpdir(), 'mrcap-llm-consumer-'))

try {
  // 1. 打包本地 tarball，完全脱离仓库源码路径别名
  const packOut = execFileSync('npm', ['pack', '--pack-destination', tempRoot, '--silent'], {
    cwd: repoRoot,
    encoding: 'utf8',
    shell: process.platform === 'win32',
  }).trim()
  const tarball = join(tempRoot, packOut.split(/\r?\n/).at(-1).trim())

  const appDir = join(tempRoot, 'consumer-app')
  mkdirSync(join(appDir, 'src'), { recursive: true })

  writeFileSync(
    join(appDir, 'package.json'),
    JSON.stringify(
      {
        name: 'mrcap-llm-consumer-smoke',
        private: true,
        type: 'module',
        dependencies: {
          'mrcap-llm': `file:${tarball}`,
        },
      },
      null,
      2,
    ),
    'utf8',
  )

  writeFileSync(
    join(appDir, 'tsconfig.json'),
    JSON.stringify(
      {
        compilerOptions: {
          target: 'ES2022',
          module: 'ESNext',
          moduleResolution: 'Bundler',
          strict: true,
          noEmit: true,
          skipLibCheck: true,
        },
        include: ['src'],
      },
      null,
      2,
    ),
    'utf8',
  )

  writeFileSync(
    join(appDir, 'src', 'smoke.ts'),
    `
import {
  PROVIDER_PRESETS,
  allowsKeylessConnection,
  chatJson,
  listModels,
  type LLMConfig,
  type UsageReport,
  trackSpeechUsage,
} from 'mrcap-llm'
import { auditMrcapLlm } from 'mrcap-llm/gate'
import { buildTtsCacheKey, inspectImageBytes, patchStreamingWavHeader } from 'mrcap-llm/media'

export async function runSmoke() {
  const log = (_report: UsageReport) => {}
  await trackSpeechUsage({ baseUrl: 'https://example.org', model: 'demo' }, { kind: 'stt', bytes: 1 }, { onUsage: log }, async () => 'ok')
  const cfg: LLMConfig = {
    baseUrl: 'https://api.openai.com/v1',
    apiKey: 'demo-key',
    model: 'gpt-4o-mini',
  }
  const encoder = new TextEncoder()
  const mockFetch: typeof fetch = async () =>
    new Response(
      new ReadableStream({
        start(c) {
          c.enqueue(encoder.encode('data: {"choices":[{"delta":{"content":"{\\"ok\\":true}"}}]}\\n'))
          c.enqueue(encoder.encode('data: [DONE]\\n'))
          c.close()
        },
      }),
      { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
    )

  const parsed = await chatJson<{ ok: boolean }>({
    config: cfg,
    messages: [{ role: 'user', content: 'ping' }],
    fetchImpl: mockFetch,
  })
  if (!parsed.ok) throw new Error('chatJson smoke failed')
  if (PROVIDER_PRESETS.length < 15) throw new Error('presets missing')
  if (!allowsKeylessConnection({ baseUrl: 'http://127.0.0.1:11434/v1' })) {
    throw new Error('keyless check failed')
  }
  const models = await listModels(cfg, {
    fetchImpl: async () => new Response(JSON.stringify({ data: [{ id: 'gpt-4o-mini' }] }), { status: 200 }),
  })
  if (!models.ok || models.models[0] !== 'gpt-4o-mini') throw new Error('listModels smoke failed')
  const violations = auditMrcapLlm({ srcDir: 'src' })
  if (violations.length > 0) throw new Error('unexpected gate violations')
  const pngHeader = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.alloc(24)])
  if (inspectImageBytes(pngHeader).mimeType !== 'image/png') throw new Error('media inspect failed')
  if (!buildTtsCacheKey({ text: 'hi', model: 'm', voice: 'v', format: 'wav' })) throw new Error('media tts key failed')
  if (patchStreamingWavHeader(Buffer.alloc(44)).byteLength !== 44) throw new Error('media wav patch failed')
}
`,
    'utf8',
  )

  // 离线安装 tarball，并将本仓 typescript 链接到消费端 node_modules 模拟宿主已装 optional peer
  execFileSync('npm', ['install', '--offline', '--no-audit', '--no-fund'], {
    cwd: appDir,
    stdio: 'pipe',
    shell: process.platform === 'win32',
  })
  symlinkSync(
    join(repoRoot, 'node_modules', 'typescript'),
    join(appDir, 'node_modules', 'typescript'),
    'junction',
  )
  mkdirSync(join(appDir, 'node_modules', '@types'), { recursive: true })
  symlinkSync(
    join(repoRoot, 'node_modules', '@types', 'node'),
    join(appDir, 'node_modules', '@types', 'node'),
    'junction',
  )

  const tscBin = join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc')
  execFileSync(process.execPath, [tscBin, '-p', join(appDir, 'tsconfig.json')], {
    cwd: appDir,
    stdio: 'inherit',
  })

  writeFileSync(
    join(appDir, 'consumer-run.mjs'),
    `import { PROVIDER_PRESETS, chatJson, listModels, detectServiceVendor, trackSpeechUsage } from 'mrcap-llm'
if (detectServiceVendor('https://api.deepseek.com') !== 'DeepSeek' || typeof trackSpeechUsage !== 'function') throw Error('usage exports')
import { auditMrcapLlm } from 'mrcap-llm/gate'
import { buildTtsCacheKey, inspectImageBytes, patchStreamingWavHeader } from 'mrcap-llm/media'

const encoder = new TextEncoder()
const res = await chatJson({
  config: { baseUrl: 'https://api.openai.com/v1', apiKey: 'demo', model: 'gpt-4o-mini' },
  messages: [{ role: 'user', content: 'ping' }],
  fetchImpl: async () =>
    new Response(
      new ReadableStream({
        start(c) {
          c.enqueue(encoder.encode('data: ' + JSON.stringify({ choices: [{ delta: { content: '{"ok":true}' } }] }) + '\\n'))
          c.enqueue(encoder.encode('data: [DONE]\\n'))
          c.close()
        },
      }),
      { status: 200 },
    ),
})
if (!res || res.ok !== true) throw new Error('chatJson runtime failed')

const models = await listModels(
  { baseUrl: 'https://generativelanguage.googleapis.com/v1beta', apiKey: 'g-demo' },
  {
    fetchImpl: async () =>
      new Response(JSON.stringify({ models: [{ name: 'models/gemini-2.5-flash' }] }), { status: 200 }),
  },
)
if (!models.ok || models.models[0] !== 'gemini-2.5-flash') throw new Error('gemini listModels failed')

const violations = auditMrcapLlm({ srcDir: 'src' })
if (violations.length !== 0) throw new Error('gate failed: ' + JSON.stringify(violations))

const pngHeader = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.alloc(24)])
if (inspectImageBytes(pngHeader).mimeType !== 'image/png') throw new Error('media runtime inspect failed')
if (!buildTtsCacheKey({ text: 'hi', model: 'm', voice: 'v', format: 'wav' })) throw new Error('media runtime tts key failed')

console.log('消费端通过 · npm tarball / TS / ESM / Gate / Media / chatJson / listModels (' + PROVIDER_PRESETS.length + ' presets)')
`,
    'utf8',
  )

  execFileSync(process.execPath, [join(appDir, 'consumer-run.mjs')], {
    cwd: appDir,
    stdio: 'inherit',
  })
} finally {
  rmSync(tempRoot, { recursive: true, force: true })
}
