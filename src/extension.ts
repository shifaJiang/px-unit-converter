/**
 * extension.ts
 * 插件入口模块
 */

import * as vscode from 'vscode'
import { ConfigManager } from './configManager'
import { StatusBarController } from './statusBarController'
import { CommandHandler } from './commandHandler'
import { PxHoverProvider } from './hoverProvider'
import { PxCompletion } from './completionProvider'
import { updateBreakpointRules, getBreakpointBase, clearBreakpointCache } from './breakpointManager'
import { updateDecorations, disposeDecorations } from './decorationProvider'

const CSS_LANGUAGES = ['css', 'scss', 'less', 'stylus', 'vue', 'html']

export function activate(context: vscode.ExtensionContext): void {
    const configManager = new ConfigManager()
    const statusBarController = new StatusBarController(context)
    const commandHandler = new CommandHandler(configManager, statusBarController)

    const syncBase = () => {
        configManager.setActiveBase(
            statusBarController.getActiveUnit(),
            statusBarController.getActiveBase()
        )
    }
    syncBase()

    // 初始化断点规则
    updateBreakpointRules()
    // 初始装饰
    updateDecorations(() => configManager.getConfig(), () => statusBarController.getActiveUnit())

    const refresh = () => {
        syncBase()
        updateDecorations(() => configManager.getConfig(), () => statusBarController.getActiveUnit())
    }

    // 断点映射：光标移动时检测所在 @media 块，自动切换基准值
    const syncBreakpoint = (editor: vscode.TextEditor | undefined) => {
        if (!editor) { return }
        const base = getBreakpointBase(editor.document, editor.selection.active)
        if (base !== null) {
            configManager.setActiveBase(statusBarController.getActiveUnit(), base)
        } else {
            syncBase()
        }
        updateDecorations(() => configManager.getConfig(), () => statusBarController.getActiveUnit())
    }

    const languageSelectors = CSS_LANGUAGES.map(lang => ({ language: lang }))

    context.subscriptions.push(
        // ── 正向转换命令 ────────────────────────────────────────────
        vscode.commands.registerTextEditorCommand('pxConverter.toRem',
            editor => commandHandler.execute(editor, 'rem')),
        vscode.commands.registerTextEditorCommand('pxConverter.toEm',
            editor => commandHandler.execute(editor, 'em')),
        vscode.commands.registerTextEditorCommand('pxConverter.toPercent',
            editor => commandHandler.execute(editor, '%')),
        vscode.commands.registerTextEditorCommand('pxConverter.toVw',
            editor => commandHandler.execute(editor, 'vw')),
        vscode.commands.registerTextEditorCommand('pxConverter.toVh',
            editor => commandHandler.execute(editor, 'vh')),
        vscode.commands.registerTextEditorCommand('pxConverter.toRpx',
            editor => commandHandler.execute(editor, 'rpx')),

        // ── 双向智能转换（快捷键 Alt+Shift+P / Option+Shift+P）──────
        vscode.commands.registerTextEditorCommand('pxConverter.smartConvert',
            editor => commandHandler.executeSmart(editor, statusBarController.getActiveUnit())),

        // ── 状态栏菜单命令 ──────────────────────────────────────────
        vscode.commands.registerCommand('pxConverter.openMenu', async () => {
            await statusBarController.openMenu()
            syncBase()
        }),
        vscode.commands.registerCommand('pxConverter.cycleUnit', () => {
            statusBarController.cycleUnit()
            syncBase()
        }),
        vscode.commands.registerCommand('pxConverter.selectBase', async () => {
            await statusBarController.selectBase()
            syncBase()
        }),

        // ── Hover 提示 ──────────────────────────────────────────────
        vscode.languages.registerHoverProvider(
            languageSelectors,
            new PxHoverProvider(
                () => configManager.getConfig(),
                () => statusBarController.getActiveUnit()
            )
        ),

        // ── 补全：输入 `数字px` 后弹出当前单位转换结果，回车确认 ────
        // 触发字符 'x' 确保每次输完 px 都能触发
        vscode.languages.registerCompletionItemProvider(
            languageSelectors,
            new PxCompletion(() => configManager.getConfig(), () => statusBarController.getActiveUnit()),
            'x'
        ),

        // ── 断点映射：光标移动/文档变化时自动切换基准值 ────────────
        vscode.window.onDidChangeActiveTextEditor(editor => syncBreakpoint(editor)),
        vscode.window.onDidChangeTextEditorSelection(e => syncBreakpoint(e.textEditor)),
        vscode.workspace.onDidChangeTextDocument(e => {
            clearBreakpointCache(e.document.uri.toString())
        }),
        vscode.workspace.onDidCloseTextDocument(doc => {
            clearBreakpointCache(doc.uri.toString())
        }),
        vscode.workspace.onDidChangeConfiguration(e => {
            if (e.affectsConfiguration('pxConverter.breakpointMap') ||
                e.affectsConfiguration('pxConverter.enableBreakpointMap')) {
                updateBreakpointRules()
            }
            updateDecorations(() => configManager.getConfig(), () => statusBarController.getActiveUnit())
        }),

        // ── 编辑器切换/选区变化时刷新装饰 ──────────────────────────
        vscode.window.onDidChangeActiveTextEditor(() =>
            updateDecorations(() => configManager.getConfig(), () => statusBarController.getActiveUnit())
        ),
        vscode.workspace.onDidChangeTextDocument(() =>
            updateDecorations(() => configManager.getConfig(), () => statusBarController.getActiveUnit())
        ),

        statusBarController
    )

    console.log('[INFO]', new Date().toISOString(), '- Extension activated!')
}

export function deactivate(): void {
    disposeDecorations()
}
