import * as vscode from 'vscode'

export type RelativeUnit = 'rem' | 'em' | '%' | 'vw' | 'vh'
export const UNIT_CYCLE: RelativeUnit[] = ['rem', 'em', '%', 'vw', 'vh']

const DEFAULT_BASE: Record<RelativeUnit, number> = {
    rem: 16,
    em: 16,
    '%': 1920,
    vw: 1920,
    vh: 1080,
}

const DELETE_BUTTON: vscode.QuickInputButton = {
    iconPath: new vscode.ThemeIcon('trash'),
    tooltip: '删除此预设',
}

export class StatusBarController {
    private activeUnit: RelativeUnit
    private activeBase: number
    private emParentSize: number | null = null
    private statusBarItem: vscode.StatusBarItem
    private context: vscode.ExtensionContext

    constructor(context: vscode.ExtensionContext) {
        this.context = context

        const savedUnit = context.workspaceState.get<RelativeUnit>('pxConverter.activeUnit')
        this.activeUnit = UNIT_CYCLE.includes(savedUnit as RelativeUnit) ? (savedUnit as RelativeUnit) : 'rem'

        const savedBase = context.workspaceState.get<number>(`pxConverter.base.${this.activeUnit}`)
        this.activeBase = savedBase && savedBase > 0 ? savedBase : DEFAULT_BASE[this.activeUnit]

        this.statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 10000)
        this.statusBarItem.command = 'pxConverter.openMenu'
        this.statusBarItem.tooltip = '点击切换单位 / 基准值'
        this.updateDisplay()
        this.statusBarItem.show()
    }

    getActiveUnit(): RelativeUnit { return this.activeUnit }
    getActiveBase(): number { return this.activeBase }

    cycleUnit(): void {
        const idx = UNIT_CYCLE.indexOf(this.activeUnit)
        this.activeUnit = UNIT_CYCLE[(idx + 1) % UNIT_CYCLE.length]
        this.context.workspaceState.update('pxConverter.activeUnit', this.activeUnit)
        const savedBase = this.context.workspaceState.get<number>(`pxConverter.base.${this.activeUnit}`)
        this.activeBase = savedBase && savedBase > 0 ? savedBase : DEFAULT_BASE[this.activeUnit]
        this.emParentSize = null
        this.updateDisplay()
    }

    async openMenu(): Promise<void> {
        // 第一级：选择单位
        const unitItems: vscode.QuickPickItem[] = UNIT_CYCLE.map(u => ({
            label: u,
            description: u === this.activeUnit ? '$(check) 当前' : '',
            detail: this.formatBaseLabel(
                this.context.workspaceState.get<number>(`pxConverter.base.${u}`) || DEFAULT_BASE[u],
                u
            ),
        }))

        const pickedUnit = await vscode.window.showQuickPick(unitItems, {
            placeHolder: '选择单位',
        })
        if (!pickedUnit) { return }

        const unit = pickedUnit.label as RelativeUnit
        if (unit !== this.activeUnit) {
            this.activeUnit = unit
            this.context.workspaceState.update('pxConverter.activeUnit', this.activeUnit)
            const savedBase = this.context.workspaceState.get<number>(`pxConverter.base.${unit}`)
            this.activeBase = savedBase && savedBase > 0 ? savedBase : DEFAULT_BASE[unit]
            this.emParentSize = null
            this.updateDisplay()
        }

        // 第二级：选择基准
        await this.selectBase()
    }

    async selectBase(): Promise<void> {
        const unit = this.activeUnit

        return new Promise<void>(resolve => {
            const qp = vscode.window.createQuickPick()
            qp.placeholder = `选择 ${unit} 的基准值（点击 🗑 删除自定义预设）`

            const buildItems = (): vscode.QuickPickItem[] => {
                const presets = this.getPresets(unit)
                const items: vscode.QuickPickItem[] = presets.map(({ value, isBuiltin }) => ({
                    label: this.formatBaseLabel(value, unit),
                    description: value === this.activeBase ? '$(check) 当前' : '',
                    buttons: isBuiltin ? [] : [DELETE_BUTTON],
                }))
                if (unit === 'em') {
                    items.push({ label: '$(edit) 输入父元素 px 值...', description: '根据父元素字体大小计算' })
                }
                items.push({ label: '$(add) 添加自定义预设...', description: '输入新的基准值并保存' })
                return items
            }

            qp.items = buildItems()

            qp.onDidTriggerItemButton(e => {
                const match = e.item.label.match(/[\d.]+/)
                if (!match) { return }
                const valueToDelete = Number(match[0])
                const remaining = this.getPresets(unit).map(p => p.value).filter(v => v !== valueToDelete)
                this.saveCustomPresets(unit, remaining)
                if (this.activeBase === valueToDelete) {
                    this.activeBase = this.getPresets(unit)[0]?.value ?? DEFAULT_BASE[unit]
                    this.context.workspaceState.update(`pxConverter.base.${unit}`, this.activeBase)
                    this.updateDisplay()
                }
                qp.items = buildItems()
            })

            qp.onDidAccept(async () => {
                const picked = qp.selectedItems[0]
                qp.hide()
                if (!picked) { resolve(); return }

                if (picked.label.startsWith('$(edit) 输入父元素')) {
                    const input = await vscode.window.showInputBox({
                        prompt: '输入父元素字体大小（px）',
                        placeHolder: '例如：20',
                        validateInput: v => isNaN(Number(v)) || Number(v) <= 0 ? '请输入大于 0 的数字' : null,
                    })
                    if (input) {
                        this.emParentSize = Number(input)
                        this.activeBase = this.emParentSize
                        this.context.workspaceState.update(`pxConverter.base.${unit}`, this.activeBase)
                        this.updateDisplay()
                    }
                } else if (picked.label.startsWith('$(add) 添加自定义')) {
                    const input = await vscode.window.showInputBox({
                        prompt: `输入新的 ${unit} 基准值（px）`,
                        placeHolder: '例如：1280',
                        validateInput: v => isNaN(Number(v)) || Number(v) <= 0 ? '请输入大于 0 的数字' : null,
                    })
                    if (input) {
                        const newValue = Number(input)
                        const existing = this.getPresets(unit).map(p => p.value)
                        if (!existing.includes(newValue)) {
                            this.saveCustomPresets(unit, [...existing, newValue])
                        }
                        this.activeBase = newValue
                        this.emParentSize = null
                        this.context.workspaceState.update(`pxConverter.base.${unit}`, this.activeBase)
                        this.updateDisplay()
                    }
                } else {
                    const match = picked.label.match(/[\d.]+/)
                    if (match) {
                        this.activeBase = Number(match[0])
                        this.emParentSize = null
                        this.context.workspaceState.update(`pxConverter.base.${unit}`, this.activeBase)
                        this.updateDisplay()
                    }
                }
                resolve()
            })

            qp.onDidHide(() => { qp.dispose(); resolve() })
            qp.show()
        })
    }

    dispose(): void { this.statusBarItem.dispose() }

    private getPresets(unit: RelativeUnit): { value: number; isBuiltin: boolean }[] {
        const defaultItem = { value: DEFAULT_BASE[unit], isBuiltin: true }
        const custom = this.context.workspaceState.get<number[]>(`pxConverter.customPresets.${unit}`, [])
        const all = [defaultItem, ...custom.map(v => ({ value: v, isBuiltin: false }))]
        const seen = new Set<number>()
        return all.filter(({ value }) => seen.has(value) ? false : (seen.add(value), true))
    }

    private saveCustomPresets(unit: RelativeUnit, presets: number[]): void {
        const defaultVal = DEFAULT_BASE[unit]
        this.context.workspaceState.update(
            `pxConverter.customPresets.${unit}`,
            presets.filter(v => v !== defaultVal)
        )
    }

    private formatBaseLabel(value: number, unit: RelativeUnit): string {
        switch (unit) {
            case 'rem':
            case 'em': return `${value}px = 1${unit}`
            case 'vw': return `${value}px = 100vw`
            case 'vh': return `${value}px = 100vh`
            case '%': return `${value}px = 100%`
        }
    }

    private updateDisplay(): void {
        this.statusBarItem.text = `$(symbol-unit) ${this.activeUnit}  ${this.formatBaseLabel(this.activeBase, this.activeUnit)}`
    }
}
