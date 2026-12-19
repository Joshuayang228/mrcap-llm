type MrcapLlmGateRuleId = 'no-raw-llm-fetch' | 'no-hardcoded-api-key' | 'no-unsafe-localhost-check';
interface MrcapLlmGateViolation {
    rule: MrcapLlmGateRuleId;
    file: string;
    line: number;
    message: string;
}
interface MrcapLlmGateOptions {
    /** 待扫描源码目录（相对 cwd 或绝对路径） */
    srcDir: string;
    cwd?: string;
    excludePathSegments?: string[];
    disabledRules?: MrcapLlmGateRuleId[];
}
/**
 * 对消费项目源码执行零误报 TypeScript AST 模型接入安全门禁。
 *
 * 背景：仅靠口头约束难以防止业务代码随手写裸 `fetch(.../chat/completions)`、硬编码 Key 或弱回环鉴权判断。
 * 设计意图：返回纯数据结构 `MrcapLlmGateViolation[]`，可零成本嵌入 Vitest / CI。
 */
declare function auditMrcapLlm(options: MrcapLlmGateOptions): MrcapLlmGateViolation[];
declare function formatMrcapLlmGateViolations(violations: readonly MrcapLlmGateViolation[]): string;

export { type MrcapLlmGateOptions, type MrcapLlmGateRuleId, type MrcapLlmGateViolation, auditMrcapLlm, formatMrcapLlmGateViolations };
