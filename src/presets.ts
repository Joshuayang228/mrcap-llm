import type { LLMProvider } from './types'

/**
 * 内置模型 Provider 入口唯一注册表（合并自 OpenMigo 与 SceneSpeak）。
 *
 * 背景：各产品反复维护互相漂移的国内/海外/编程套餐/本地服务商 Base URL 清单。
 * 设计意图：注册表只描述稳定 Provider 身份与默认协议端点，不包含任何凭据或厂商承诺；
 *           `suggestedModel` 仅为引导占位，不替用户锁死具体模型。
 * 关键约束：严禁写入任何 API Key 或私有代理地址。
 */

export type ProviderPresetGroup =
  | '海外直连'
  | '国内服务商'
  | '编程套餐'
  | '聚合与代理'
  | '本地 / 自定义'

export interface ProviderPreset {
  /** 稳定的 Provider 标识（与 OpenMigo 对齐，便于跨产品迁移） */
  providerId: string
  /** 别名 id，等价于 providerId，方便消费端直接用作 select option value */
  id: string
  /** 资产级稳定 key */
  key: string
  group: ProviderPresetGroup
  label: string
  baseUrl: string
  /** 默认建议的协议适配器 */
  provider: LLMProvider
  /** 可选参考模型占位名（仅作表单 placeholder，不代表固定白名单） */
  suggestedModel?: string
  /** 是否进入快捷切换列表 */
  quickAccess: boolean
}

const RAW_PRESETS: readonly Omit<ProviderPreset, 'id'>[] = [
  // 海外直连
  {
    providerId: 'openai',
    key: 'provider-preset:openai',
    group: '海外直连',
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    provider: 'openai',
    suggestedModel: 'gpt-4o-mini',
    quickAccess: true,
  },
  {
    providerId: 'anthropic',
    key: 'provider-preset:anthropic',
    group: '海外直连',
    label: 'Anthropic Claude',
    baseUrl: 'https://api.anthropic.com',
    provider: 'anthropic',
    suggestedModel: 'claude-sonnet-4-20250514',
    quickAccess: false,
  },
  {
    providerId: 'google',
    key: 'provider-preset:google',
    group: '海外直连',
    label: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    provider: 'gemini',
    suggestedModel: 'gemini-2.5-flash',
    quickAccess: false,
  },
  {
    providerId: 'xai',
    key: 'provider-preset:xai',
    group: '海外直连',
    label: 'xAI Grok',
    baseUrl: 'https://api.x.ai/v1',
    provider: 'openai',
    quickAccess: false,
  },

  // 国内服务商
  {
    providerId: 'deepseek',
    key: 'provider-preset:deepseek',
    group: '国内服务商',
    label: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com',
    provider: 'openai',
    suggestedModel: 'deepseek-chat',
    quickAccess: true,
  },
  {
    providerId: 'moonshot',
    key: 'provider-preset:moonshot',
    group: '国内服务商',
    label: 'Kimi / Moonshot',
    baseUrl: 'https://api.moonshot.cn/v1',
    provider: 'openai',
    suggestedModel: 'moonshot-v1-8k',
    quickAccess: false,
  },
  {
    providerId: 'minimax',
    key: 'provider-preset:minimax',
    group: '国内服务商',
    label: 'MiniMax',
    baseUrl: 'https://api.minimaxi.com/v1',
    provider: 'openai',
    quickAccess: false,
  },
  {
    providerId: 'zhipu',
    key: 'provider-preset:zhipu',
    group: '国内服务商',
    label: '智谱 AI',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    provider: 'openai',
    suggestedModel: 'glm-4-flash',
    quickAccess: false,
  },
  {
    providerId: 'xiaomi',
    key: 'provider-preset:xiaomi',
    group: '国内服务商',
    label: '小米 MiMo',
    baseUrl: 'https://api.xiaomimimo.com/v1',
    provider: 'openai',
    quickAccess: false,
  },
  {
    providerId: 'volces',
    key: 'provider-preset:volces',
    group: '国内服务商',
    label: '火山引擎 Ark',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    provider: 'openai',
    quickAccess: false,
  },

  // 编程套餐
  {
    providerId: 'kimi_coding',
    key: 'provider-preset:kimi-coding',
    group: '编程套餐',
    label: 'Kimi Code Plan',
    baseUrl: 'https://api.kimi.com/coding/v1',
    provider: 'openai',
    quickAccess: false,
  },
  {
    providerId: 'aliyun_coding',
    key: 'provider-preset:aliyun-coding',
    group: '编程套餐',
    label: '阿里云 Coding Plan',
    baseUrl: 'https://coding.dashscope.aliyuncs.com/v1',
    provider: 'openai',
    quickAccess: false,
  },
  {
    providerId: 'minimax_coding',
    key: 'provider-preset:minimax-coding',
    group: '编程套餐',
    label: 'MiniMax Token Plan',
    baseUrl: 'https://api.minimaxi.com/anthropic/v1',
    provider: 'anthropic',
    quickAccess: false,
  },
  {
    providerId: 'zhipu_coding',
    key: 'provider-preset:zhipu-coding',
    group: '编程套餐',
    label: '智谱 GLM Coding Plan',
    baseUrl: 'https://open.bigmodel.cn/api/coding/paas/v4',
    provider: 'openai',
    quickAccess: false,
  },
  {
    providerId: 'volces_coding',
    key: 'provider-preset:volces-coding',
    group: '编程套餐',
    label: '火山方舟 Coding Plan',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/coding/v3',
    provider: 'openai',
    quickAccess: false,
  },
  {
    providerId: 'xiaomi_coding',
    key: 'provider-preset:xiaomi-coding',
    group: '编程套餐',
    label: '小米 MiMo Token Plan',
    baseUrl: 'https://token-plan-cn.xiaomimimo.com/v1',
    provider: 'openai',
    quickAccess: false,
  },

  // 聚合与代理
  {
    providerId: 'dashscope',
    key: 'provider-preset:dashscope',
    group: '聚合与代理',
    label: '阿里云百炼',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    provider: 'openai',
    suggestedModel: 'qwen-plus',
    quickAccess: false,
  },
  {
    providerId: 'siliconflow',
    key: 'provider-preset:siliconflow',
    group: '聚合与代理',
    label: '硅基流动',
    baseUrl: 'https://api.siliconflow.cn/v1',
    provider: 'openai',
    suggestedModel: 'deepseek-ai/DeepSeek-V3',
    quickAccess: false,
  },
  {
    providerId: 'openrouter',
    key: 'provider-preset:openrouter',
    group: '聚合与代理',
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    provider: 'openai',
    quickAccess: false,
  },

  // 本地 / 自定义
  {
    providerId: 'ollama',
    key: 'provider-preset:local:ollama',
    group: '本地 / 自定义',
    label: 'Ollama 本地服务',
    baseUrl: 'http://127.0.0.1:11434/v1',
    provider: 'openai',
    suggestedModel: 'qwen2.5:7b',
    quickAccess: false,
  },
  {
    providerId: 'lmstudio',
    key: 'provider-preset:local:lm-studio',
    group: '本地 / 自定义',
    label: 'LM Studio',
    baseUrl: 'http://127.0.0.1:1234/v1',
    provider: 'openai',
    quickAccess: false,
  },
]

export const PROVIDER_PRESETS: readonly ProviderPreset[] = RAW_PRESETS.map((preset) => ({
  ...preset,
  id: preset.providerId,
}))

export const PROVIDER_PRESET_GROUP_ORDER: readonly ProviderPresetGroup[] = [
  '海外直连',
  '国内服务商',
  '编程套餐',
  '聚合与代理',
  '本地 / 自定义',
]

export const PROVIDER_PRESET_GROUPS = PROVIDER_PRESET_GROUP_ORDER.map((group) => ({
  group,
  items: PROVIDER_PRESETS.filter((preset) => preset.group === group),
}))

export const QUICK_PROVIDER_ENTRIES = PROVIDER_PRESETS.filter((preset) => preset.quickAccess)

function normalizeUrlForMatch(url: string): string {
  return url
    .trim()
    .replace(/\/+$/, '')
    .replace(/^http:\/\/localhost(?=[:/]|$)/i, 'http://127.0.0.1')
    .toLowerCase()
}

/**
 * 根据 Base URL 反查匹配的预设 providerId；未命中则返回 `'custom'`。
 * 兼容 localhost 与 127.0.0.1，以及 DeepSeek / Anthropic 带或不带 `/v1` 的常见写法。
 */
export function detectPresetIdFromBaseUrl(baseUrl: string): string {
  const normalized = normalizeUrlForMatch(baseUrl)
  if (!normalized) return 'custom'
  const withoutV1 = normalized.replace(/\/v1$/, '')
  const matched = PROVIDER_PRESETS.find((preset) => {
    const presetNorm = normalizeUrlForMatch(preset.baseUrl)
    return presetNorm === normalized || presetNorm.replace(/\/v1$/, '') === withoutV1
  })
  return matched ? matched.providerId : 'custom'
}

export function findProviderPreset(providerId: string): ProviderPreset | undefined {
  return PROVIDER_PRESETS.find((preset) => preset.providerId === providerId)
}
