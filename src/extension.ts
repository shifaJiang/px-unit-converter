/**
 * extension.ts
 * 插件入口模块
 * 负责初始化各模块、注册所有命令与 Provider，并管理生命周期
 */

import * as vscode from 'vscode'
import { ConfigManager } from './configManager'
import { StatusBarController } from './statusBarController'
import { CommandHandler } from './commandHandler'
import { PxHoverProvider } from './hoverProvider'

/** 支持 hover 和转换的语言列表 */
const CSS_LANGUAGES = ['css', 'scss', 'less', 'stylus', 'vue', 'html']

export function activate(context: vscode.ExtensionContext): void {
    // 初始化各模块
    const configManager = new ConfigManager()
    const statusBarController = new StatusBarController(context)
    const commandHandler = new CommandHandler(configManager)

    /**
     * 状态栏切换单位/基准后，将新基准同步到 configManager
     * 确保后续转换使用最新的基准值
     */
    const syncBase = () => {
        configManager.setActiveBase(
            statusBarController.getActiveUnit(),
            statusBarController.getActiveBase()
        )
    }
    syncBase() // 插件激活时立即同步一次

    context.subscriptions.push(
        // ── 正向转换命令（命令面板可调用）──────────────────────────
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

        // ── 双向智能转换（快捷键 Alt+Shift+P / Option+Shift+P）──────
        vscode.commands.registerTextEditorCommand('pxConverter.smartConvert',
            editor => commandHandler.executeSmart(editor, statusBarController.getActiveUnit())),

        // ── 状态栏菜单命令 ──────────────────────────────────────────
        // 点击状态栏指示器：弹出单位选择 → 基准选择两级菜单
        vscode.commands.registerCommand('pxConverter.openMenu', async () => {
            await statusBarController.openMenu()
            syncBase()
        }),
        // 循环切换激活单位（可绑定自定义快捷键）
        vscode.commands.registerCommand('pxConverter.cycleUnit', () => {
            statusBarController.cycleUnit()
            syncBase()
        }),
        // 仅切换基准值（命令面板可调用）
        vscode.commands.registerCommand('pxConverter.selectBase', async () => {
            await statusBarController.selectBase()
            syncBase()
        }),

        // ── Hover 提示 ──────────────────────────────────────────────
        // 鼠标悬停在 px 值上，显示当前单位的转换结果
        vscode.languages.registerHoverProvider(
            CSS_LANGUAGES.map(lang => ({ language: lang })),
            new PxHoverProvider(
                () => configManager.getConfig(),
                () => statusBarController.getActiveUnit()
            )
        ),

        // 注册 StatusBarController 的 dispose，插件停用时自动清理状态栏
        statusBarController
    )
}

/** 插件停用时由 VS Code 自动调用，subscriptions 中的资源会自动释放 */
export function deactivate(): void { }
