/**
 * hoverProvider.ts
 * Hover 提示模块
 * 鼠标悬停在 CSS/SCSS/Less 文件中的 px 值上时，
 * 显示当前激活单位的转换结果及所用基准值
 */

import * as vscode from 'vscode'
import { convertValue, formatResult, ConversionConfig } from './converter'
import { RelativeUnit } from './statusBarController'

/** 匹配行内所有 px 值，如 16px、1.5px */
const PX_REGEX = /(\d+\.?\d*)px/g

/** 根据当前激活单位获取对应的基准值 */
function getBaseForUnit(unit: RelativeUnit, config: ConversionConfig): number {
    switch (unit) {
        case 'rem':
        case 'em': return config.baseFontSize
        case 'vw': return config.viewportWidth
        case 'vh': return config.viewportHeight
        case '%': return config.containerSize
    }
}

export class PxHoverProvider implements vscode.HoverProvider {
    constructor(
        private getConfig: () => ConversionConfig,
        private getActiveUnit: () => RelativeUnit
    ) { }

    provideHover(
        document: vscode.TextDocument,
        position: vscode.Position
    ): vscode.Hover | null {
        const line = document.lineAt(position).text
        const config = this.getConfig()
        const activeUnit = this.getActiveUnit()

        // 遍历当前行所有 px 值，找到光标所在的那个
        PX_REGEX.lastIndex = 0
        let match: RegExpExecArray | null
        while ((match = PX_REGEX.exec(line)) !== null) {
            const start = match.index
            const end = match.index + match[0].length

            // 光标不在此 px 值范围内则跳过
            if (position.character < start || position.character > end) { continue }

            const pxValue = parseFloat(match[1])
            if (isNaN(pxValue) || pxValue < 0) { continue }

            // 计算转换结果
            const converted = convertValue(pxValue, 'px', activeUnit, config)
            const formatted = formatResult(converted)
            const base = getBaseForUnit(activeUnit, config)

            const content = new vscode.MarkdownString(
                `**${pxValue}px** = \`${formatted}${activeUnit}\`  *(基准 ${base}px)*`
            )

            const range = new vscode.Range(position.line, start, position.line, end)
            return new vscode.Hover(content, range)
        }

        return null
    }
}
