/**
 * converter.ts
 * 核心转换模块（纯函数，不依赖 VS Code API）
 */

/** 支持的所有单位类型（含 rpx） */
export type TargetUnit = 'rem' | 'em' | '%' | 'vw' | 'vh' | 'px' | 'rpx'

/** 转换所需的基准配置 */
export interface ConversionConfig {
    baseFontSize: number    // rem/em 基准字体大小（px）
    viewportWidth: number   // vw 基准视口宽度（px）
    viewportHeight: number  // vh 基准视口高度（px）
    containerSize: number   // % 基准容器尺寸（px）
    rpxRatio: number        // rpx 设计稿总宽度（rpx），默认 750
    rpxScreenWidth: number  // rpx 目标屏幕分辨率宽度（px），默认 375（iPhone 逻辑像素）
    minValue: number        // 精度控制：忽略绝对值 ≤ minValue 的 px 值，默认 0（不忽略）
}

export const DEFAULT_CONFIG: ConversionConfig = {
    baseFontSize: 16,
    viewportWidth: 1920,
    viewportHeight: 1080,
    containerSize: 1920,
    rpxRatio: 750,
    rpxScreenWidth: 375,
    minValue: 0,
}

export interface ConversionResult {
    convertedText: string
    matchCount: number
    skippedCount: number   // 因精度控制被忽略的数量
}

/**
 * 单值转换
 * rpx 换算：1rpx = rpxScreenWidth / rpxRatio px
 * 即：px → rpx = px * rpxRatio / rpxScreenWidth
 */
export function convertValue(
    value: number,
    fromUnit: TargetUnit,
    toUnit: TargetUnit,
    config: ConversionConfig
): number {
    if (fromUnit === toUnit) { return value }

    const rpxUnit = config.rpxScreenWidth / config.rpxRatio  // 1rpx 对应的 px 值

    // 统一转为 px
    let px: number
    switch (fromUnit) {
        case 'px': px = value; break
        case 'rem': px = value * config.baseFontSize; break
        case 'em': px = value * config.baseFontSize; break
        case '%': px = (value / 100) * config.containerSize; break
        case 'vw': px = (value / 100) * config.viewportWidth; break
        case 'vh': px = (value / 100) * config.viewportHeight; break
        case 'rpx': px = value * rpxUnit; break
    }

    // 从 px 转为目标单位
    switch (toUnit) {
        case 'px': return px
        case 'rem': return px / config.baseFontSize
        case 'em': return px / config.baseFontSize
        case '%': return (px / config.containerSize) * 100
        case 'vw': return (px / config.viewportWidth) * 100
        case 'vh': return (px / config.viewportHeight) * 100
        case 'rpx': return px / rpxUnit
    }
}

/**
 * 精度格式化：保留最多 4 位小数，去除末尾零
 */
export function formatResult(value: number): string {
    return value.toFixed(4).replace(/\.?0+$/, '')
}

/**
 * 文本批量转换
 * - targetUnit 为 'px'：匹配 rem/em/%/vw/vh/rpx → px
 * - 其他：匹配 px → 目标单位
 * - 精度控制：|px值| ≤ minValue 时跳过
 */
export function convertText(
    text: string,
    targetUnit: TargetUnit,
    config: ConversionConfig
): ConversionResult | null {
    const pattern = targetUnit === 'px'
        ? /(\d+\.?\d*)\s*(rem|em|%|vw|vh|rpx)/g
        : /(\d+\.?\d*)\s*px/g

    let matchCount = 0
    let skippedCount = 0

    const convertedText = text.replace(pattern, (_match, numStr, unitStr) => {
        const value = parseFloat(numStr)
        const from: TargetUnit = targetUnit === 'px' ? (unitStr as TargetUnit) : 'px'

        // 精度控制：忽略绝对值 ≤ minValue 的 px 值
        const pxValue = from === 'px' ? value : convertValue(value, from, 'px', config)
        if (config.minValue > 0 && Math.abs(pxValue) <= config.minValue) {
            skippedCount++
            return _match  // 保留原值不转换
        }

        const converted = convertValue(value, from, targetUnit, config)
        matchCount++
        return `${formatResult(converted)}${targetUnit}`
    })

    if (matchCount === 0 && skippedCount === 0) { return null }
    return { convertedText, matchCount, skippedCount }
}
