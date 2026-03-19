/**
 * commandHandler.ts
 * 命令处理模块
 * 负责读取编辑器选区/当前行文本，调用 Converter 执行转换，并将结果写回编辑器
 */

import * as vscode from 'vscode'
import { convertText, TargetUnit } from './converter'
import { ConfigManager } from './configManager'
import { RelativeUnit } from './statusBarController'

/** 检测文本是否包含 px 值 */
const PX_PATTERN = /\d+\.?\d*\s*px/

/** 根据单位动态构造检测正则（% 需要转义） */
function buildUnitPattern(unit: RelativeUnit): RegExp {
    const escaped = unit === '%' ? '%' : unit
    return new RegExp(`\\d+\\.?\\d*\\s*${escaped}`)
}

export class CommandHandler {
    constructor(private readonly configManager: ConfigManager) { }

    /**
     * 固定目标单位的正向转换（对应命令面板中各单位命令）
     * 有选区则转换选区，无选区则转换当前行
     */
    async execute(editor: vscode.TextEditor, targetUnit: RelativeUnit): Promise<void> {
        try {
            const { text, range } = this.getTextAndRange(editor)
            const config = this.configManager.getConfig()
            const result = convertText(text, targetUnit as TargetUnit, config)

            if (!result) {
                vscode.window.setStatusBarMessage('PX Converter: 未找到可转换的 px 值', 3000)
                return
            }
            await this.applyEdit(editor, range, result.convertedText)
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err)
            vscode.window.setStatusBarMessage(`PX Converter: 错误 - ${msg}`, 3000)
        }
    }

    /**
     * 双向智能转换（绑定快捷键 Alt+Shift+P / Option+Shift+P）
     * 自动检测文本内容决定转换方向：
     * - 含 px → 转换为当前激活单位（优先）
     * - 含当前激活单位 → 转换回 px
     */
    async executeSmart(editor: vscode.TextEditor, activeUnit: RelativeUnit): Promise<void> {
        try {
            const { text, range } = this.getTextAndRange(editor)
            const hasPx = PX_PATTERN.test(text)
            const hasActiveUnit = buildUnitPattern(activeUnit).test(text)

            if (!hasPx && !hasActiveUnit) {
                vscode.window.setStatusBarMessage('PX Converter: 未找到可转换的值', 3000)
                return
            }

            const config = this.configManager.getConfig()
            // px 优先：有 px 就转为激活单位，否则转回 px
            const targetUnit: TargetUnit = hasPx ? (activeUnit as TargetUnit) : 'px'
            const result = convertText(text, targetUnit, config)

            if (!result) {
                vscode.window.setStatusBarMessage('PX Converter: 未找到可转换的值', 3000)
                return
            }
            await this.applyEdit(editor, range, result.convertedText)
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err)
            vscode.window.setStatusBarMessage(`PX Converter: 错误 - ${msg}`, 3000)
        }
    }

    /** 获取当前操作范围：有选区用选区，无选区用当前行 */
    private getTextAndRange(editor: vscode.TextEditor): { text: string; range: vscode.Range } {
        const selection = editor.selection
        if (!selection.isEmpty) {
            return { text: editor.document.getText(selection), range: selection }
        }
        const line = editor.document.lineAt(selection.active.line)
        return { text: line.text, range: line.range }
    }

    /** 将转换结果写回编辑器 */
    private async applyEdit(editor: vscode.TextEditor, range: vscode.Range, newText: string): Promise<void> {
        await editor.edit(editBuilder => editBuilder.replace(range, newText))
    }
}
