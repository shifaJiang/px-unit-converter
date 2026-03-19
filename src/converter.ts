/**
 * converter.ts
 * 核心转换模块（纯函数，不依赖 VS Code API）
 * 负责所有 CSS 单位之间的数值计算与文本替换
 */

/** 支持的所有单位类型 */
export type TargetUnit = 'rem' | 'em' | '%' | 'vw' | 'vh' | 'px'

/** 转换所需的基准配置 */
export interface ConversionConfig {
    baseFontSize: number   // > 0，rem/em 转换基准字体大小（px）
    viewportWidth: number  // > 0，vw 转换基准视口宽度（px）
    viewportHeight: number // > 0，vh 转换基准视口高度（px）
    containerSize: number  // > 0，% 转换基准容器尺寸（px）
}

/** 默认配置 */
export const DEFAULT_CONFIG: ConversionConfig = {
    baseFontSize: 16,
    viewportWidth: 1920,
    viewportHeight: 1080,
    containerSize: 1920,
}

/** convertText 的返回结果 */
export interface ConversionResult {
    convertedText: string  // 替换后的完整文本
    matchCount: number     // 实际替换的数量
}

/**
 * 单值转换：将一个数值从 fromUnit 转换为 toUnit
 * 内部先统一转为 px，再转为目标单位
 */
export function convertValue(
    value: number,
    fromUnit: TargetUnit,
    toUnit: TargetUnit,
    config: ConversionConfig
): number {
    if (fromUnit === toUnit) { return value }

    // 第一步：统一转为 px
    let px: number
    switch (fromUnit) {
        case 'px': px = value; break
        case 'rem': px = value * config.baseFontSize; break
        case 'em': px = value * config.baseFontSize; break
        case '%': px = (value / 100) * config.containerSize; break
        case 'vw': px = (value / 100) * config.viewportWidth; break
        case 'vh': px = (value / 100) * config.viewportHeight; break
    }

    // 第二步：从 px 转为目标单位
    switch (toUnit) {
        case 'px': return px
        case 'rem': return px / config.baseFontSize
        case 'em': return px / config.baseFontSize
        case '%': return (px / config.containerSize) * 100
        case 'vw': return (px / config.viewportWidth) * 100
        case 'vh': return (px / config.viewportHeight) * 100
    }
}

/**
 * 精度格式化：保留最多 4 位小数，去除末尾多余的零
 * 例：1.5000 → "1.5"，2.0000 → "2"
 */
export function formatResult(value: number): string {
    return value.toFixed(4).replace(/\.?0+$/, '')
}

/**
 * 文本批量转换：将文本中所有匹配的单位替换为目标单位
 * - targetUnit 为 'px'：匹配 rem/em/%/vw/vh，反向转换为 px
 * - targetUnit 为其他：匹配 px，正向转换为目标单位
 * 无匹配时返回 null
 */
export function convertText(
    text: string,
    targetUnit: TargetUnit,
    config: ConversionConfig
): ConversionResult | null {
    // 根据转换方向选择正则
    const pattern = targetUnit === 'px'
        ? /(\d+\.?\d*)\s*(rem|em|%|vw|vh)/g  // 反向：匹配相对单位
        : /(\d+\.?\d*)\s*px/g                  // 正向：匹配 px

    let matchCount = 0
    const convertedText = text.replace(pattern, (_match, numStr, unitStr) => {
        const value = parseFloat(numStr)
        const from: TargetUnit = targetUnit === 'px' ? (unitStr as TargetUnit) : 'px'
        const converted = convertValue(value, from, targetUnit, config)
        matchCount++
        return `${formatResult(converted)}${targetUnit}`
    })

    return matchCount === 0 ? null : { convertedText, matchCount }
}
