/**
 * hoverProvider.ts
 * Hover 提示模块（模仿 devcalc hover 实现）
 * 悬停在 px 值上时，显示转换结果及基准信息
 */

import * as vscode from 'vscode'
import { convertValue, formatResult, ConversionConfig, TargetUnit } from './converter'
import { RelativeUnit } from './statusBarController'

// 匹配 px 值，同 devcalc 的 px pattern
const PX_REGEX = /(-?[0-9]*\.?[0-9]+)px/

function getBase(unit: RelativeUnit, config: ConversionConfig): number {
    switch (unit) {
        case 'rem':
        case 'em': return config.baseFontSize
        case 'vw': return config.viewportWidth
        case 'vh': return config.viewportHeight
        case '%': return config.containerSize
        case 'rpx': return config.rpxRatio
    }
}

export class PxHoverProvider implements vscode.HoverProvider {
    constructor(
        private readonly getConfig: () => ConversionConfig,
        private readonly getActiveUnit: () => RelativeUnit,
    ) { }

    provideHover(
        document: vscode.TextDocument,
        position: vscode.Position,
    ): vscode.Hover | undefined {
        // 同 devcalc：用 getWordRangeAtPosition 定位 px 值
        const range = document.getWordRangeAtPosition(position, new RegExp(PX_REGEX.source, 'i'))
        if (!range) { return undefined }

        const text = document.getText(range)
        const match = text.match(PX_REGEX)
        if (!match) { return undefined }

        const pxValue = parseFloat(match[1])
        const config = this.getConfig()
        if (config.minValue > 0 && Math.abs(pxValue) <= config.minValue) { return undefined }

        const unit = this.getActiveUnit() as TargetUnit
        const converted = convertValue(pxValue, 'px', unit, config)
        const devText = `${formatResult(converted)}${unit}`
        const pxText = `${pxValue}px`
        const base = getBase(unit as RelativeUnit, config)

        // label 格式同 devcalc：`基准: 16px → 1rem`
        const label = `PX Converter: ${base}: ${pxText} → ${devText}`

        return new vscode.Hover(
            new vscode.MarkdownString(`\`\`\`css\n{ ${label} }\n\`\`\``),
            range
        )
    }
}
