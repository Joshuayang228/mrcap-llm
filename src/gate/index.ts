import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import ts from 'typescript'

export type MrcapLlmGateRuleId =
  | 'no-raw-llm-fetch'
  | 'no-hardcoded-api-key'
  | 'no-unsafe-localhost-check'

export interface MrcapLlmGateViolation {
  rule: MrcapLlmGateRuleId
  file: string
  line: number
  message: string
}

export interface MrcapLlmGateOptions {
  /** 待扫描源码目录（相对 cwd 或绝对路径） */
  srcDir: string
  cwd?: string
  excludePathSegments?: string[]
  disabledRules?: MrcapLlmGateRuleId[]
}

const DEFAULT_EXCLUDES = ['node_modules', 'dist', '__tests__', 'tests', '.test.', '.spec.']

const RAW_LLM_ENDPOINT_RE = /(?:\/chat\/completions|\/v1\/messages|:generateContent|:streamGenerateContent)(?:['"`?\s]|$)/i
const HARDCODED_KEY_RE = /^(?:sk-(?:proj-|ant-)?[A-Za-z0-9_-]{20,}|AIzaSy[A-Za-z0-9_-]{25,})$/

function collectTsFiles(rootDir: string, excludes: readonly string[]): string[] {
  if (!existsSync(rootDir)) {
    throw new Error(`mrcap-llm/gate 扫描目录不存在: ${rootDir}`)
  }
  const files: string[] = []
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry)
      const normalized = full.replaceAll('\\', '/')
      if (excludes.some((seg) => normalized.includes(seg))) continue
      const st = statSync(full)
      if (st.isDirectory()) {
        walk(full)
      } else if (/\.(?:ts|tsx|mts|js|mjs)$/.test(entry)) {
        files.push(full)
      }
    }
  }
  walk(rootDir)
  if (files.length === 0) {
    throw new Error(`mrcap-llm/gate 在目录中未找到可扫描的源码文件: ${rootDir}`)
  }
  return files
}

/**
 * 对消费项目源码执行零误报 TypeScript AST 模型接入安全门禁。
 *
 * 背景：仅靠口头约束难以防止业务代码随手写裸 `fetch(.../chat/completions)`、硬编码 Key 或弱回环鉴权判断。
 * 设计意图：返回纯数据结构 `MrcapLlmGateViolation[]`，可零成本嵌入 Vitest / CI。
 */
export function auditMrcapLlm(options: MrcapLlmGateOptions): MrcapLlmGateViolation[] {
  const cwd = options.cwd ?? process.cwd()
  const srcRoot = resolve(cwd, options.srcDir)
  const excludes = options.excludePathSegments ?? DEFAULT_EXCLUDES
  const disabled = new Set(options.disabledRules ?? [])
  const violations: MrcapLlmGateViolation[] = []

  const files = collectTsFiles(srcRoot, excludes)

  for (const file of files) {
    const source = readFileSync(file, 'utf8')
    const rel = relative(cwd, file).replaceAll('\\', '/')
    const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
    const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, kind)

    const push = (rule: MrcapLlmGateRuleId, node: ts.Node, message: string) => {
      if (disabled.has(rule)) return
      const { line } = ast.getLineAndCharacterOfPosition(node.getStart(ast))
      violations.push({ rule, file: rel, line: line + 1, message })
    }

    const visit = (node: ts.Node) => {
      // 1. 禁止业务代码手写裸 fetch 调用模型聊天端点
      if (ts.isCallExpression(node)) {
        const exprText = node.expression.getText(ast)
        if (exprText === 'fetch' || exprText.endsWith('.fetch') || exprText === 'fetchWithRetry') {
          const firstArg = node.arguments[0]
          if (firstArg) {
            const argText = firstArg.getText(ast)
            if (RAW_LLM_ENDPOINT_RE.test(argText)) {
              push(
                'no-raw-llm-fetch',
                node,
                '禁止在业务代码中手写裸 fetch 调用模型端点，请统一使用 mrcap-llm 的 streamChat / chatComplete / chatJson',
              )
            }
          }
        }

        // 3. 禁止弱子串判断 localhost / 127.0.0.1 绕过鉴权
        if (
          ts.isPropertyAccessExpression(node.expression)
          && node.expression.name.text === 'includes'
          && node.arguments.length === 1
          && ts.isStringLiteral(node.arguments[0])
        ) {
          const arg = node.arguments[0].text
          const receiver = node.expression.expression.getText(ast).toLowerCase()
          if ((arg === 'localhost' || arg === '127.0.0.1') && (receiver.includes('url') || receiver.includes('base'))) {
            push(
              'no-unsafe-localhost-check',
              node,
              '禁止用 baseUrl.includes("localhost" / "127.0.0.1") 判断免密连接，请改用 mrcap-llm 的 allowsKeylessConnection()',
            )
          }
        }
      }

      // 2. 禁止硬编码高置信度真实 API Key 字面量
      if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
        const text = node.text.trim()
        if (HARDCODED_KEY_RE.test(text)) {
          push(
            'no-hardcoded-api-key',
            node,
            '检测到疑似硬编码的模型 API Key，请改从环境变量或宿主安全存储注入',
          )
        }
      }

      ts.forEachChild(node, visit)
    }

    visit(ast)
  }

  return violations
}

export function formatMrcapLlmGateViolations(violations: readonly MrcapLlmGateViolation[]): string {
  return violations.map((v) => `[${v.rule}] ${v.file}:${v.line} — ${v.message}`).join('\n')
}
