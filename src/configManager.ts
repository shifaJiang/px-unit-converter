/**
 * configManager.ts
 * 配置管理模块
 * 负责读取 VS Code 设置中的转换基准参数，并支持状态栏动态覆盖
 * 配置项非法（≤ 0）时自动回退到上一次有效配置
 */

import * as vscode from 'vscode'
import { ConversionConfig, DEFAULT_CONFIG } from './converter'

export class ConfigManager {
    /** 上一次有效的配置，用于非法值回退 */
    private lastValidConfig: ConversionConfig = { ...DEFAULT_CONFIG }

    /** 状态栏切换基准时的动态覆盖值，优先级高于 VS Code 设置 */
    private dynamicBase: Partial<ConversionConfig> = {}

    /**
     * 获取当前有效配置
     * 优先使用动态基准（状态栏切换），其次读取 VS Code 设置，最后回退到上次有效值
     */
    getConfig(): ConversionConfig {
        const cfg = vscode.workspace.getConfiguration('pxConverter')
        const baseFontSize = this.dynamicBase.baseFontSize ?? cfg.get<number>('baseFontSize', DEFAULT_CONFIG.baseFontSize)
        const viewportWidth = this.dynamicBase.viewportWidth ?? cfg.get<number>('viewportWidth', DEFAULT_CONFIG.viewportWidth)
        const viewportHeight = this.dynamicBase.viewportHeight ?? cfg.get<number>('viewportHeight', DEFAULT_CONFIG.viewportHeight)
        const containerSize = this.dynamicBase.containerSize ?? cfg.get<number>('containerSize', DEFAULT_CONFIG.containerSize)

        const newConfig = { baseFontSize, viewportWidth, viewportHeight, containerSize }

        // 校验所有配置项必须 > 0
        const invalidKeys = Object.entries(newConfig)
            .filter(([, v]) => v <= 0)
            .map(([k]) => k)

        if (invalidKeys.length > 0) {
            vscode.window.setStatusBarMessage(
                `PX Converter: 配置项 ${invalidKeys.join(', ')} 无效（必须 > 0），已使用上次有效配置`,
                3000
            )
            return { ...this.lastValidConfig }
        }

        this.lastValidConfig = newConfig
        return { ...newConfig }
    }

    /**
     * 状态栏切换基准时调用
     * 根据当前激活单位，将对应的配置项设为动态覆盖值
     */
    setActiveBase(unit: 'rem' | 'em' | '%' | 'vw' | 'vh', value: number): void {
        switch (unit) {
            case 'rem':
            case 'em': this.dynamicBase.baseFontSize = value; break
            case 'vw': this.dynamicBase.viewportWidth = value; break
            case 'vh': this.dynamicBase.viewportHeight = value; break
            case '%': this.dynamicBase.containerSize = value; break
        }
    }
}
