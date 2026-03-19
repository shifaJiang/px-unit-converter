/**
 * breakpointManager.ts
 * 断点映射模块（移植自 devcalc breakpoint.js）
 * 检测光标所在的 @media 块，自动切换对应的基准值
 *
 * 配置项 pxConverter.breakpointMap：
 * {
 *   "1920": "(min-width: 1920px)",
 *   "1440": "(max-width: 1440px)",
 *   "750":  "(max-width: 750px)"
 * }
 * key 为基准值（px），value 为 @media 条件字符串
 */

import * as vscode from 'vscode'

interface BreakpointBlock {
    condition: string
    startIndex: number
    endIndex: number
}

interface BreakpointRule {
    value: number
    pattern: RegExp
}

const MEDIA_START_RE = /@media\s*([^{]+?)\s*\{/g

// 文档断点缓存，避免重复解析
const breakpointCache = new Map<string, BreakpointBlock[]>()
let rules: BreakpointRule[] = []

/** 将 @media 条件字符串转为可匹配的正则 */
function buildConditionPattern(breakpoint: string): string {
    const clean = breakpoint.trim()
    if (!clean) { return '' }
    const condition = clean
        .replace(/^@media\s*/i, '')
        .replace(/([:\/\(\)])/g, ' $1 ')
        .replace(/\s+/g, '\\s*')
        .replace(/[.()]/g, '\\$&')
    return `@media\\s*(\\s*\\(?\\s*)?${condition}(\\s*\\)?\\s*)?\\s*{`
}

/** 从 VS Code 配置生成断点规则 */
export function updateBreakpointRules(): void {
    const cfg = vscode.workspace.getConfiguration('pxConverter')
    const breakpointMap = cfg.get<Record<string, string>>('breakpointMap', {})
    rules = []
    Object.entries(breakpointMap).forEach(([value, breakpoint]) => {
        const pattern = buildConditionPattern(breakpoint)
        if (pattern) {
            rules.push({ value: parseFloat(value), pattern: new RegExp(pattern, 'i') })
        }
    })
}

/** 解析文档中所有 @media 块（带缓存） */
function parseBreakpoints(document: vscode.TextDocument): BreakpointBlock[] {
    const uri = document.uri.toString()
    if (breakpointCache.has(uri)) { return breakpointCache.get(uri)! }

    const blocks: BreakpointBlock[] = []
    const text = document.getText()
    MEDIA_START_RE.lastIndex = 0
    let match: RegExpExecArray | null

    while ((match = MEDIA_START_RE.exec(text)) !== null) {
        const condition = match[0]
        const startIndex = match.index
        let braceDepth = 1
        let endIndex = startIndex + match[0].length

        while (endIndex < text.length) {
            const char = text[endIndex]
            if (char === '{') { braceDepth++ }
            else if (char === '}') {
                braceDepth--
                if (braceDepth === 0) { break }
            }
            endIndex++
        }

        if (braceDepth === 0) {
            blocks.push({ condition, startIndex, endIndex })
        }
    }

    breakpointCache.set(uri, blocks)
    return blocks
}

/** 清除指定文档的断点缓存 */
export function clearBreakpointCache(uri: string): void {
    breakpointCache.delete(uri)
}

/**
 * 获取光标位置对应的基准值
 * 若光标在某个 @media 块内且匹配规则，返回对应基准值；否则返回 null
 */
export function getBreakpointBase(
    document: vscode.TextDocument,
    position: vscode.Position,
): number | null {
    const cfg = vscode.workspace.getConfiguration('pxConverter')
    if (!cfg.get<boolean>('enableBreakpointMap', false)) { return null }

    const blocks = parseBreakpoints(document)
    const offset = document.offsetAt(position)
    const block = blocks.find(b => offset >= b.startIndex && offset <= b.endIndex)
    if (!block) { return null }

    const matched = rules.find(r => r.pattern.test(block.condition))
    return matched ? matched.value : null
}
