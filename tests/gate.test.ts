import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { auditMrcapLlm, formatMrcapLlmGateViolations } from '../src/gate/index'

describe('mrcap-llm/gate AST 安全门禁', () => {
  it('精准拦截裸 fetch 调模型端点、硬编码 API Key 与弱 localhost 鉴权判断', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mrcap-llm-gate-'))
    try {
      writeFileSync(
        join(dir, 'bad.ts'),
        `
        export async function bad(baseUrl: string) {
          const fake = 'sk-' + 'ignored'
          const hard = 'sk-proj-1234567890abcdefghij123456'
          if (baseUrl.includes('localhost')) return hard
          return fetch(\`\${baseUrl}/chat/completions\`, { method: 'POST' })
        }
        `,
        'utf8',
      )

      const violations = auditMrcapLlm({ srcDir: dir, cwd: dir })
      const rules = violations.map((v) => v.rule).sort()
      expect(rules).toEqual([
        'no-hardcoded-api-key',
        'no-raw-llm-fetch',
        'no-unsafe-localhost-check',
      ])
      expect(formatMrcapLlmGateViolations(violations)).toContain('no-raw-llm-fetch')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('干净的 mrcap-llm 消费代码零误报，缺失目录显式抛错', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mrcap-llm-gate-clean-'))
    try {
      writeFileSync(
        join(dir, 'clean.ts'),
        `
        import { allowsKeylessConnection, chatComplete } from 'mrcap-llm'
        export async function run(baseUrl: string, apiKey: string) {
          if (!apiKey && !allowsKeylessConnection({ baseUrl })) throw new Error('missing')
          return chatComplete({ config: { baseUrl, apiKey, model: 'gpt-4o-mini' }, messages: [{ role: 'user', content: 'hi' }] })
        }
        `,
        'utf8',
      )
      expect(auditMrcapLlm({ srcDir: dir, cwd: dir })).toEqual([])
      expect(() => auditMrcapLlm({ srcDir: join(dir, 'nope'), cwd: dir })).toThrow()
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
