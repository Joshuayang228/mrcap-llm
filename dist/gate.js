// src/gate/index.ts
import { existsSync, readdirSync, readFileSync, statSync } from "fs";
import { join, relative, resolve } from "path";
import ts from "typescript";
var DEFAULT_EXCLUDES = ["node_modules", "dist", "__tests__", "tests", ".test.", ".spec."];
var RAW_LLM_ENDPOINT_RE = /(?:\/chat\/completions|\/v1\/messages|:generateContent|:streamGenerateContent)(?:['"`?\s]|$)/i;
var HARDCODED_KEY_RE = /^(?:sk-(?:proj-|ant-)?[A-Za-z0-9_-]{20,}|AIzaSy[A-Za-z0-9_-]{25,})$/;
function collectTsFiles(rootDir, excludes) {
  if (!existsSync(rootDir)) {
    throw new Error(`mrcap-llm/gate \u626B\u63CF\u76EE\u5F55\u4E0D\u5B58\u5728: ${rootDir}`);
  }
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      const normalized = full.replaceAll("\\", "/");
      if (excludes.some((seg) => normalized.includes(seg))) continue;
      const st = statSync(full);
      if (st.isDirectory()) {
        walk(full);
      } else if (/\.(?:ts|tsx|mts|js|mjs)$/.test(entry)) {
        files.push(full);
      }
    }
  };
  walk(rootDir);
  if (files.length === 0) {
    throw new Error(`mrcap-llm/gate \u5728\u76EE\u5F55\u4E2D\u672A\u627E\u5230\u53EF\u626B\u63CF\u7684\u6E90\u7801\u6587\u4EF6: ${rootDir}`);
  }
  return files;
}
function auditMrcapLlm(options) {
  const cwd = options.cwd ?? process.cwd();
  const srcRoot = resolve(cwd, options.srcDir);
  const excludes = options.excludePathSegments ?? DEFAULT_EXCLUDES;
  const disabled = new Set(options.disabledRules ?? []);
  const violations = [];
  const files = collectTsFiles(srcRoot, excludes);
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    const rel = relative(cwd, file).replaceAll("\\", "/");
    const kind = file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
    const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, kind);
    const push = (rule, node, message) => {
      if (disabled.has(rule)) return;
      const { line } = ast.getLineAndCharacterOfPosition(node.getStart(ast));
      violations.push({ rule, file: rel, line: line + 1, message });
    };
    const visit = (node) => {
      if (ts.isCallExpression(node)) {
        const exprText = node.expression.getText(ast);
        if (exprText === "fetch" || exprText.endsWith(".fetch") || exprText === "fetchWithRetry") {
          const firstArg = node.arguments[0];
          if (firstArg) {
            const argText = firstArg.getText(ast);
            if (RAW_LLM_ENDPOINT_RE.test(argText)) {
              push(
                "no-raw-llm-fetch",
                node,
                "\u7981\u6B62\u5728\u4E1A\u52A1\u4EE3\u7801\u4E2D\u624B\u5199\u88F8 fetch \u8C03\u7528\u6A21\u578B\u7AEF\u70B9\uFF0C\u8BF7\u7EDF\u4E00\u4F7F\u7528 mrcap-llm \u7684 streamChat / chatComplete / chatJson"
              );
            }
          }
        }
        if (ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === "includes" && node.arguments.length === 1 && ts.isStringLiteral(node.arguments[0])) {
          const arg = node.arguments[0].text;
          const receiver = node.expression.expression.getText(ast).toLowerCase();
          if ((arg === "localhost" || arg === "127.0.0.1") && (receiver.includes("url") || receiver.includes("base"))) {
            push(
              "no-unsafe-localhost-check",
              node,
              '\u7981\u6B62\u7528 baseUrl.includes("localhost" / "127.0.0.1") \u5224\u65AD\u514D\u5BC6\u8FDE\u63A5\uFF0C\u8BF7\u6539\u7528 mrcap-llm \u7684 allowsKeylessConnection()'
            );
          }
        }
      }
      if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
        const text = node.text.trim();
        if (HARDCODED_KEY_RE.test(text)) {
          push(
            "no-hardcoded-api-key",
            node,
            "\u68C0\u6D4B\u5230\u7591\u4F3C\u786C\u7F16\u7801\u7684\u6A21\u578B API Key\uFF0C\u8BF7\u6539\u4ECE\u73AF\u5883\u53D8\u91CF\u6216\u5BBF\u4E3B\u5B89\u5168\u5B58\u50A8\u6CE8\u5165"
          );
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(ast);
  }
  return violations;
}
function formatMrcapLlmGateViolations(violations) {
  return violations.map((v) => `[${v.rule}] ${v.file}:${v.line} \u2014 ${v.message}`).join("\n");
}
export {
  auditMrcapLlm,
  formatMrcapLlmGateViolations
};
//# sourceMappingURL=gate.js.map