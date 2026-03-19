/**
 * decorationProvider.ts
 * 行内装饰模块（移植自 devcalc decoration.js）
 * 在每行右侧显示相对单位对应的 px 值，或 @media 行显示断点映射值
 */

import * as vscode from 'vscode'
import { convertValue, formatResult, ConversionConfig, TargetUnit } from './converter'
import { RelativeUnit } from './statusBarController'
import { getBreakpointBase } from './breakpointManager'

const MAX_LINE_LENGTH = 180

// 匹配相对单位值：rem/em/vw/vh/%/rpx
const DEV_RE = () => /(-?[0-9]*\.?[0-9]+)(rem|em|vw|vh|%|rpx)/gi

const decorationType = vscode.window.createTextEditorDecorationType({
    after: { margin: '0 0 0 1.5em' },
    rangeBehavior: vscode.DecorationRangeBehavior.ClosedOpen,
})

/** 将相对单位值转回 px */
function devToPx(value: number, unit: TargetUnit, config: ConversionConfig): string {
    const px = convertValue(value, unit, 'px', config)
    return `${formatResult(px)}px`
}

/** 生成单行的注释文本 */
function buildAnnotation(
    lineText: string,
    lineIndex: number,
    document: vscode.TextDocument,
    config: ConversionConfig,
): { text: string; isMedia: boolean } | null {
    if (lineText.length < 2 || lineText.length > MAX_LINE_LENGTH) { return null }

    const re = DEV_RE()
    const matches: string[] = []
    let m: RegExpExecArray | null

    // 检测是否有相对单位值
    while ((m = re.exec(lineText)) !== null) {
        matches.push(m[0])
    }
    if (matches.length === 0) { return null }

    // 断点映射：若在 @media 块内，用对应基准值转换
    const cfg = vscode.workspace.getConfiguration('pxConverter')
    const enableBreakpoint = cfg.get<boolean>('enableBreakpointMap', false)

    let baseOverride: number | null = null
    if (enableBreakpoint) {
        baseOverride = getBreakpointBase(document, new vscode.Position(lineIndex, 0))
    }

    const effectiveConfig: ConversionConfig = baseOverride !== null
        ? { ...config, baseFontSize: baseOverride, viewportWidth: baseOverride }
        : config

    const re2 = DEV_RE()
    const parts: string[] = []
    while ((m = re2.exec(lineText)) !== null) {
        const val = parseFloat(m[1])
        const unit = m[2] as TargetUnit
        parts.push(devToPx(val, unit, effectiveConfig))
    }

    return { text: parts.join('  '), isMedia: baseOverride !== null }
}

export function updateDecorations(
    getConfig: () => ConversionConfig,
    getActiveUnit: () => RelativeUnit,
): void {
    const cfg = vscode.workspace.getConfiguration('pxConverter')
    if (!cfg.get<boolean>('enableLineAnnotations', true)) {
        vscode.window.activeTextEditor?.setDecorations(decorationType, [])
        return
    }

    const editor = vscode.window.activeTextEditor
    if (!editor) { return }

    const langId = editor.document.languageId
    const CSS_LANGUAGES = ['css', 'scss', 'less', 'stylus', 'vue', 'html']
    if (!CSS_LANGUAGES.includes(langId)) { return }

    const config = getConfig()
    const decorations: vscode.DecorationOptions[] = []
    const annotationColor = cfg.get<string>('lineAnnotationsColor', '#6272a4')

    for (let i = 0; i < editor.document.lineCount; i++) {
        const lineText = editor.document.lineAt(i).text
        const annotation = buildAnnotation(lineText, i, editor.document, config)

        const range = new vscode.Range(i, MAX_LINE_LENGTH, i, MAX_LINE_LENGTH)
        if (!annotation?.text) {
            decorations.push({ range, renderOptions: {} })
            continue
        }

        decorations.push({
            range,
            renderOptions: {
                after: {
                    contentText: annotation.text,
                    color: annotationColor,
                },
            },
        })
    }

    editor.setDecorations(decorationType, decorations)
}

export function disposeDecorations(): void {
    decorationType.dispose()
}
