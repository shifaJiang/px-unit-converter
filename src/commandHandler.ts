/**
 * commandHandler.ts
 * 命令处理模块
 * 负责读取编辑器选区/当前行文本，调用 Converter 执行转换，并将结果写回编辑器
 */

import * as vscode from 'vscode'
import { convertText, TargetUnit } from './converter'
import { ConfigManager } from './configManager'
import { RelativeUnit, StatusBarController } from './statusBarController'

const PX_PATTERN = /\d+\.?\d*\s*px/

function buildUnitPattern(unit: RelativeUnit): RegExp {
    const escaped = unit === '%' ? '%' : unit
    return new RegExp(`\\d+\\.?\\d*\\s*${escaped}`)
}

export class CommandHandler {
    constructor(
        private readonly configManager: ConfigManager,
        private readonly statusBar?: StatusBarController,
    ) { }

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
            this.statusBar?.flash()

            if (result.skippedCount > 0) {
                vscode.window.setStatusBarMessage(
                    `PX Converter: 已转换 ${result.matchCount} 处，跳过 ${result.skippedCount} 处（≤ minValue）`,
                    3000
                )
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err)
            vscode.window.setStatusBarMessage(`PX Converter: 错误 - ${msg}`, 3000)
        }
    }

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
            const targetUnit: TargetUnit = hasPx ? (activeUnit as TargetUnit) : 'px'
            const result = convertText(text, targetUnit, config)

            if (!result) {
                vscode.window.setStatusBarMessage('PX Converter: 未找到可转换的值', 3000)
                return
            }

            await this.applyEdit(editor, range, result.convertedText)
            this.statusBar?.flash()

            if (result.skippedCount > 0) {
                vscode.window.setStatusBarMessage(
                    `PX Converter: 已转换 ${result.matchCount} 处，跳过 ${result.skippedCount} 处（≤ minValue）`,
                    3000
                )
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err)
            vscode.window.setStatusBarMessage(`PX Converter: 错误 - ${msg}`, 3000)
        }
    }

    private getTextAndRange(editor: vscode.TextEditor): { text: string; range: vscode.Range } {
        const selection = editor.selection
        if (!selection.isEmpty) {
            return { text: editor.document.getText(selection), range: selection }
        }
        const line = editor.document.lineAt(selection.active.line)
        return { text: line.text, range: line.range }
    }

    private async applyEdit(editor: vscode.TextEditor, range: vscode.Range, newText: string): Promise<void> {
        await editor.edit(editBuilder => editBuilder.replace(range, newText))
    }
}
