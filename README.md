# PX Unit Converter

CSS 单位转换 VS Code 插件。在编辑器中快速将 `px` 转换为 `rem`、`em`、`%`、`vw`、`vh`，支持双向智能转换、状态栏单位切换、自定义基准值，以及 hover 悬停预览。

---

## 功能

- **双向智能转换**：一个快捷键自动判断方向，`px → 当前单位` 或 `当前单位 → px`
- **状态栏指示器**：右下角显示当前激活单位和基准值，点击可切换
- **自定义基准值**：支持添加/删除自定义预设，持久化保存
- **Hover 预览**：鼠标悬停在 `px` 值上，即时显示转换结果
- **支持文件类型**：CSS、SCSS、Less、Stylus、Vue、HTML

---

## 快捷键

| 功能 | Windows / Linux | macOS |
|------|----------------|-------|
| 双向智能转换 | `Alt + Shift + P` | `Option + Shift + P` |

> 快捷键可在 VS Code 键盘快捷键设置中自定义（搜索 `PX Converter`）。

---

## 使用方法

### 双向智能转换

1. 在 CSS 文件中选中包含 `px` 或相对单位的文本（不选则作用于当前行）
2. 按快捷键：
   - **Windows/Linux**：`Alt + Shift + P`
   - **macOS**：`Option + Shift + P`
3. 插件自动判断方向：
   - 文本含 `px` → 转换为当前激活单位
   - 文本含当前激活单位 → 转换回 `px`
   - 同时含两者时，`px` 优先

### 命令面板转换

按 `Ctrl+Shift+P`（macOS：`Cmd+Shift+P`）打开命令面板，搜索 `PX Converter`：

| 命令 | 说明 |
|------|------|
| `PX Converter: 转换为 rem` | 将选中/当前行的 px 转为 rem |
| `PX Converter: 转换为 em` | 将选中/当前行的 px 转为 em |
| `PX Converter: 转换为 %` | 将选中/当前行的 px 转为 % |
| `PX Converter: 转换为 vw` | 将选中/当前行的 px 转为 vw |
| `PX Converter: 转换为 vh` | 将选中/当前行的 px 转为 vh |
| `PX Converter: 双向智能转换` | 同快捷键功能 |
| `PX Converter: 切换激活单位` | 循环切换当前单位 |
| `PX Converter: 切换基准值` | 仅切换基准值 |
| `PX Converter: 打开单位/基准菜单` | 同点击状态栏 |

### 状态栏指示器

右下角显示当前激活单位和基准，例如：`⊙ rem  16px = 1rem`

**点击**后弹出两级菜单：

1. **选择单位**：rem / em / % / vw / vh（显示各单位当前基准）
2. **选择基准值**：
   - 选择已有预设
   - 添加自定义预设（输入数值后保存，下次直接选用）
   - 删除自定义预设（点击预设右侧的 🗑 图标）
   - em 模式额外支持输入父元素 px 值

> 基准值和激活单位会持久化保存，重启 VS Code 后自动恢复。

### Hover 预览

将鼠标悬停在 CSS/SCSS/Less 文件中的任意 `px` 值上，会弹出提示：

```
20px = 1.25rem  (基准 16px)
```

提示内容随当前激活单位和基准值实时变化。

---

## 配置项

在 VS Code 设置中搜索 `PX Converter` 可修改默认基准值（当状态栏未覆盖时生效）：

| 配置项 | 默认值 | 说明 |
|--------|--------|------|
| `pxConverter.baseFontSize` | `16` | rem/em 基准字体大小（px） |
| `pxConverter.viewportWidth` | `1920` | vw 基准视口宽度（px） |
| `pxConverter.viewportHeight` | `1080` | vh 基准视口高度（px） |
| `pxConverter.containerSize` | `1920` | % 基准容器尺寸（px） |

**Windows/Linux**：`文件 → 首选项 → 设置`，或按 `Ctrl + ,`

**macOS**：`Code → 首选项 → 设置`，或按 `Cmd + ,`

> 配置修改后立即生效，无需重启。若设置为 ≤ 0 的值，插件会自动回退到上一次有效配置并在状态栏显示警告。

---

## 转换公式

| 方向 | 公式 |
|------|------|
| px → rem | `value ÷ baseFontSize` |
| px → em | `value ÷ baseFontSize` |
| px → % | `value ÷ containerSize × 100` |
| px → vw | `value ÷ viewportWidth × 100` |
| px → vh | `value ÷ viewportHeight × 100` |
| rem/em → px | `value × baseFontSize` |
| % → px | `value ÷ 100 × containerSize` |
| vw → px | `value ÷ 100 × viewportWidth` |
| vh → px | `value ÷ 100 × viewportHeight` |

转换结果保留最多 4 位小数，自动去除末尾多余的零。

---

## Windows 与 macOS 差异

| 操作 | Windows / Linux | macOS |
|------|----------------|-------|
| 智能转换快捷键 | `Alt + Shift + P` | `Option + Shift + P` |
| 打开命令面板 | `Ctrl + Shift + P` | `Cmd + Shift + P` |
| 打开设置 | `Ctrl + ,` | `Cmd + ,` |
| 自定义快捷键 | `Ctrl + K, Ctrl + S` | `Cmd + K, Cmd + S` |

> macOS 上 `Ctrl + Space` 会触发输入法切换，建议通过命令面板或快捷键使用插件功能。
