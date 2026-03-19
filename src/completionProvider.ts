/**
 * completionProvider.ts
 * 补全模块：模仿 devcalc，用 getWordRangeAtPosition + pxLike 正则
 * 输入 `16p` 或 `16px` 时触发，label 显示 `基准: 16px → 1rem`，insertText 只插入转换结果
 */

import * as vscode from 'vscode'
import { convertValue, formatResult, ConversionConfig, TargetUnit } from './converter'
import { RelativeUnit } from './statusBarController'

// 匹配 `16p` 或 `16px`（输入过程中也能触发，同 devcalc 的 pxLike）
const PX_LIKE_PATTERN = /(-?[0-9]*\.?[0-9]+)p(x)?/

export class PxCompletion implements vscode.CompletionItemProvider {
    constructor(
        private readonly getConfig: () => ConversionConfig,
        private readonly getActiveUnit: () => RelativeUnit,
    ) { }

    provideCompletionItems(
        document: vscode.TextDocument,
        position: vscode.Position,
    ): vscode.CompletionItem[] | undefined {
        // 同 devcalc：用 getWordRangeAtPosition 匹配光标处的词
        const wordRange = document.getWordRangeAtPosition(position, PX_LIKE_PATTERN)
        if (!wordRange) { return undefined }

        const word = document.getText(wordRange)
        const match = word.match(/(-?[0-9]*\.?[0-9]+)/)
        if (!match) { return undefined }

        const pxValue = parseFloat(match[1])
        const config = this.getConfig()
        if (config.minValue > 0 && Math.abs(pxValue) <= config.minValue) { return undefined }

        const unit = this.getActiveUnit() as TargetUnit
        const converted = convertValue(pxValue, 'px', unit, config)
        const devText = `${formatResult(converted)}${unit}`
        const pxText = `${pxValue}px`

        // label 同 devcalc：`基准: 16px → 1rem`
        const base = unit === 'rem' || unit === 'em'
            ? config.baseFontSize
            : unit === 'vw' ? config.viewportWidth
                : unit === 'vh' ? config.viewportHeight
                    : unit === '%' ? config.containerSize
                        : config.rpxRatio

        const label = `${base}: ${pxText} → ${devText}`

        const item = new vscode.CompletionItem(label, vscode.CompletionItemKind.Event)
        item.insertText = devText
        item.preselect = true
        item.commitCharacters = ['\n']

        return [item]
    }
}
