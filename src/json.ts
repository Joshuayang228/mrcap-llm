import { LLMError } from './errors'
import { chatComplete } from './stream'
import type { ChatJsonOptions, ChatMessage, SafeParseSchema } from './types'

/**
 * 从模型回复中稳健提取 JSON 字符串。
 *
 * 背景：即便开启 json_object 模式，模型仍可能用 ```json ... ``` 包裹或在首尾附加寒暄解释。
 * 设计意图：优先提取代码块内 JSON，其次按最外层成对 `{...}` 或 `[...]` 截取，兼容对象与数组。
 */
export function extractJsonString(raw: string, expected?: 'object'): string {
  const trimmed = raw.trim()
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const content = fenced?.[1]?.trim() || trimmed
  // 只在对象场景跳过引用标记，保留真正的数组供 Schema 校验。
  const source = expected === 'object'
    ? content.replace(/^[^[{]*(?:\[(?:注|备注|说明|\d+)\]\s*(?:[:：]\s*)?)+(?=\{)/u, '')
    : content
  const start = source.search(/[\[{]/)
  if (start < 0) return source

  // 只取首个完整结构，字符串内的括号和转义引号不参与配对。
  const stack: string[] = []
  let quoted = false
  for (let i = start; i < source.length; i++) {
    const char = source[i]
    if (quoted && char === '\\') {
      i++
    } else if (char === '"') {
      quoted = !quoted
    } else if (!quoted) {
      if (char === '{' || char === '[') stack.push(char === '{' ? '}' : ']')
      if (char === '}' || char === ']') {
        if (stack.pop() !== char) return source
        if (!stack.length) return source.slice(start, i + 1)
      }
    }
  }
  return source
}

function isSafeParseSchema<T>(schema: ChatJsonOptions<T>['schema']): schema is SafeParseSchema<T> {
  return Boolean(schema && typeof schema === 'object' && typeof schema.safeParse === 'function')
}

function formatValidationIssue(error: unknown): string {
  if (error && typeof error === 'object' && 'issues' in error && Array.isArray((error as { issues?: unknown[] }).issues)) {
    return JSON.stringify((error as { issues: unknown[] }).issues).slice(0, 400)
  }
  return error instanceof Error ? error.message.slice(0, 400) : String(error).slice(0, 400)
}

/**
 * 结构化 JSON 调用入口。
 *
 * 背景：业务 App 大量场景需要模型返回严格结构化对象，而非自由聊天文本。
 * 设计意图：自动附加 `responseFormat: { type: 'json_object' }`、容错抠取 JSON、
 *           支持任意带 `safeParse` 的 Schema（如 Zod）或自定义校验函数；
 *           当 `repairAttempts > 0` 时，会把解析/校验失败原因反馈给模型自动修复。
 */
export async function chatJson<T = unknown>(options: ChatJsonOptions<T>): Promise<T> {
  const { schema, normalize, repairAttempts = 0, messages, ...rest } = options
  const workingMessages: ChatMessage[] = [...messages]
  const maxAttempts = Math.max(1, 1 + repairAttempts)

  let lastError: LLMError | undefined

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const raw = await chatComplete({
      ...rest,
      messages: workingMessages,
      responseFormat: { type: 'json_object' },
    })

    const extracted = extractJsonString(raw, 'object')
    let parsed: unknown
    try {
      parsed = JSON.parse(extracted)
    } catch (parseErr) {
      lastError = new LLMError({
        message: '模型返回的 JSON 格式无法解析，请重试',
        code: 'invalid_json',
        retryable: false,
        cause: parseErr,
      })
      if (attempt < maxAttempts - 1) {
        workingMessages.push(
          { role: 'assistant', content: raw },
          {
            role: 'user',
            content: '你上一次返回的内容不是合法 JSON。请只输出纯合法 JSON，不要附带任何解释或 Markdown 标记。',
          },
        )
        continue
      }
      throw lastError
    }

    const candidate = normalize ? normalize(parsed) : parsed

    if (!schema) {
      return candidate as T
    }

    if (isSafeParseSchema(schema)) {
      const checked = schema.safeParse(candidate)
      if (checked.success) return checked.data
      const detail = formatValidationIssue(checked.error)
      lastError = new LLMError({
        message: '模型返回结构不完整，请重试一次',
        code: 'schema_mismatch',
        retryable: false,
        cause: checked.error,
      })
      if (attempt < maxAttempts - 1) {
        workingMessages.push(
          { role: 'assistant', content: extracted },
          {
            role: 'user',
            content: `你上一次返回的 JSON 字段不符合结构要求（${detail}）。请修正后只输出完整合法的 JSON。`,
          },
        )
        continue
      }
      throw lastError
    }

    try {
      return schema(candidate)
    } catch (validatorErr) {
      const detail = formatValidationIssue(validatorErr)
      lastError = new LLMError({
        message: '模型返回结构不完整，请重试一次',
        code: 'schema_mismatch',
        retryable: false,
        cause: validatorErr,
      })
      if (attempt < maxAttempts - 1) {
        workingMessages.push(
          { role: 'assistant', content: extracted },
          {
            role: 'user',
            content: `你上一次返回的 JSON 校验未通过（${detail}）。请修正后只输出完整合法的 JSON。`,
          },
        )
        continue
      }
      throw lastError
    }
  }

  throw lastError ?? new LLMError({ message: '结构化输出调用失败', code: 'invalid_json', retryable: false })
}
