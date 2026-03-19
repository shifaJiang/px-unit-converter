import * as vscode from 'vscode'
import { convertValue, formatResult, ConversionConfig } from './converter'
import { RelativeUnit } from './statusBarController'

// 匹配光标前的 px 值，如 16px、1.5px（不含空格）
const PX_REGEX = /(\d+\.?\d*)px$/

export class PxCompletionProvider implements vscode.CompletionItemProvider {
    constructor(
        private getConfig: () => ConversionConfig,
        private getActiveUnit: () => RelativeUnit
    ) { }

    provideCompletionItems(
        document: vscode.TextDocument,
        position: vscode.Position
    ): vscode.CompletionItem[] {
        const linePrefix = document.lineAt(position).text.substring(0, position.character)
        const match = linePrefix.match(PX_REGEX)
        if (!match) { return [] }

        const pxValue = parseFloat(match[1])
        if (isNaN(pxValue) || pxValue <= 0) { return [] }

        const config = this.getConfig()
        const activeUnit = this.getActiveUnit()
        const units: RelativeUnit[] = ['rem', 'em', '%', 'vw', 'vh']
        const items: vscode.CompletionItem[] = []

        // 替换范围：光标前的整个 <数值>px
        const startChar = position.character - match[0].length
        const replaceRange = new vscode.Range(position.line, startChar, position.line, position.character)

        for (const unit of units) {
            const converted = convertValue(pxValue, 'px', unit, config)
            const formatted = formatResult(converted)
            const label = `${formatted}${unit}`

            const item = new vscode.CompletionItem(label, vscode.CompletionItemKind.Value)
            item.detail = `${pxValue}px → ${label}`
            item.documentation = new vscode.MarkdownString(`将 \`${pxValue}px\` 转换为 \`${label}\``)
            item.range = replaceRange
            item.insertText = label
            item.sortText = unit === activeUnit ? '0' : '1' + unit
            // 标记为高优先级，避免被语言服务补全覆盖
            item.preselect = unit === activeUnit

            items.push(item)
        }

        return items
    }
}
