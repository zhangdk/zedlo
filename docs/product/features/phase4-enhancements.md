# 功能规格：Phase 4 产品完善

> 模块：Editor / Viewer / Platform
> 阶段：Phase 4（产品完善）
> 依赖：Phase 1~3 全部已完成
> 最后更新：2026-02-24

---

## 概述

Phase 4 将 Zedlo 从"功能可用"提升为"产品成熟"。涵盖五大需求领域：

1. **R1 — 字体与文字样式系统**：所有对象（节点/边/层）支持设置字体族、字号、加粗、斜体、颜色
2. **R2 — 丰富色板**：替换浏览器原生 `<input type="color">`，提供 48 色预设 + HSV 面板 + 最近使用
3. **R3 — pt 单位制**：尺寸属性统一为 pt（1pt = 1/72 inch），小数保留 2 位，兼容移动端
4. **R4 — 成熟产品功能**：右键菜单、复制粘贴、搜索、锁定、Tooltip、缩略图、标尺、分组、模板、导出增强、快捷键面板
5. **R5 — 平台分享**：一键分享到飞书、Confluence、Notion 及通用 oEmbed

---

## R1：字体与文字样式系统

### R1-01 TextStyle 数据模型

**目标**：为节点标签、边标签、层标签提供统一的文字样式配置。

#### 数据结构

在 `src/types/graph.ts` 中新增 `TextStyle` 接口：

```typescript
/** 文字样式，节点/边/层共用 */
export interface TextStyle {
  /** 字体族名称，默认 "Inter, system-ui, sans-serif" */
  fontFamily?: string;
  /** 字号，单位 pt，默认 12，保留 2 位小数 */
  fontSize?: number;
  /** 加粗，默认 false */
  bold?: boolean;
  /** 斜体，默认 false */
  italic?: boolean;
  /** 文字颜色，hex 格式，默认 "#333333" */
  fontColor?: string;
  /** 文字对齐，默认 "center"，仅节点标签生效 */
  textAlign?: 'left' | 'center' | 'right';
}
```

#### 模型变更

| 类型 | 新增字段 | 说明 |
|------|---------|------|
| `FlowNode` | `textStyle?: TextStyle` | 节点标签样式 |
| `FlowEdge` | `textStyle?: TextStyle` | 边标签样式 |
| `Layer` | `textStyle?: TextStyle` | 层标签样式 |

#### 默认值 resolveTextStyle()

在 `src/types/graph.ts` 新增：

```typescript
const DEFAULT_TEXT_STYLE: Required<TextStyle> = {
  fontFamily: 'Inter, system-ui, sans-serif',
  fontSize: 12,
  bold: false,
  italic: false,
  fontColor: '#333333',
  textAlign: 'center',
};

export function resolveTextStyle(textStyle?: TextStyle): Required<TextStyle> {
  return { ...DEFAULT_TEXT_STYLE, ...textStyle };
}
```

#### 向后兼容

- 旧数据中不含 `textStyle` 字段 → `resolveTextStyle()` 返回默认值，渲染无变化
- JSON 导入导出自动包含 `textStyle`（如有），无需版本迁移

---

### R1-02 字体服务（FontService）

**目标**：管理可用字体列表、Web Font 加载状态。

#### 文件位置

`src/services/fontService.ts`

#### 接口定义

```typescript
export interface FontEntry {
  /** 显示名称，如 "Inter" */
  label: string;
  /** CSS font-family 值，如 "'Inter', sans-serif" */
  family: string;
  /** 来源：内置 / 系统 / Web */
  source: 'builtin' | 'system' | 'web';
  /** Web Font URL（source=web 时必填） */
  url?: string;
}

/** 获取可用字体列表 */
export function getAvailableFonts(): FontEntry[];

/** 加载 Web Font（返回 Promise，加载后 troika-three-text 可用） */
export function loadWebFont(entry: FontEntry): Promise<void>;

/** 检测字体是否已就绪 */
export function isFontReady(family: string): boolean;
```

#### 内置字体列表（MVP）

| 显示名称 | font-family | 说明 |
|----------|-------------|------|
| Inter | `'Inter', sans-serif` | 默认，已内置 |
| Noto Sans SC | `'Noto Sans SC', sans-serif` | 中文优化 |
| Roboto Mono | `'Roboto Mono', monospace` | 等宽，适合代码/技术图 |
| Source Han Sans | `'Source Han Sans', sans-serif` | 思源黑体，中日韩 |

#### 字体加载策略

1. 内置字体（Inter）随应用打包，零延迟
2. 其他字体通过 `FontFace` API 异步加载，加载中显示 fallback
3. troika-three-text 的 `font` prop 接收字体 URL 或 family name

---

### R1-03 3D 文字渲染适配

**目标**：将 TextStyle 映射到 troika-three-text 的渲染参数。

#### 当前渲染方式

`NodeLabel.tsx` 使用 drei `<Text>` 组件（底层 troika-three-text）：

```tsx
<Text fontSize={0.3} color="#333">
  {label}
</Text>
```

#### 改造后

```tsx
const ts = resolveTextStyle(node.textStyle);
const fontUrl = getFontUrl(ts.fontFamily); // fontService 提供

<Text
  font={fontUrl}
  fontSize={ptToWorld(ts.fontSize)}    // pt 转 3D 世界坐标
  color={ts.fontColor}
  fontWeight={ts.bold ? 'bold' : 'normal'}
  fontStyle={ts.italic ? 'italic' : 'normal'}
  textAlign={ts.textAlign}
>
  {label}
</Text>
```

#### pt 到 3D 世界坐标转换

```typescript
/**
 * 将 pt 字号转换为 3D 世界坐标中的 fontSize。
 * 基准：12pt 对应 0.3 世界单位（当前默认值）。
 */
export function ptToWorld(pt: number): number {
  return roundPt((pt / 12) * 0.3);
}
```

---

### R1-04 属性面板文字样式编辑器

**目标**：在属性面板中添加文字样式编辑区域。

#### 布局

在节点/边/层属性面板中，颜色属性下方新增"文字样式"折叠区域：

```
┌──────────────────────────────────┐
│  文字样式                    [▼]  │
├──────────────────────────────────┤
│  字体  [Inter          ▾]       │
│  字号  [12.00] pt               │
│  样式  [B] [I]                  │
│  颜色  [■ #333333]              │
│  对齐  [≡左] [≡中] [≡右]        │ ← 仅节点
└──────────────────────────────────┘
```

#### 交互规格

| 控件 | 类型 | 说明 |
|------|------|------|
| 字体 | 下拉选择 | 显示字体名，选项带预览（各字体渲染自身名称） |
| 字号 | 数字输入 | 范围 6~72pt，步进 0.5，保留 2 位小数 |
| B（加粗） | 切换按钮 | 激活态高亮，对应 `bold: true` |
| I（斜体） | 切换按钮 | 激活态高亮，对应 `italic: true` |
| 颜色 | ColorPicker（R2） | 复用 R2 的色板组件 |
| 对齐 | 3 按钮组 | 左/中/右，互斥选中 |

#### Command 集成

每个属性变更通过 `UpdateNodeCommand` / `UpdateEdgeCommand` / `UpdateLayerCommand` 提交，支持 undo/redo：

```typescript
// 示例：修改节点字体
execute(new UpdateNodeCommand(storeApi, nodeId, {
  textStyle: { ...node.textStyle, fontFamily: newFamily }
}));
```

#### 批量编辑

多选节点时，文字样式编辑器：
- 各属性若所有选中节点一致则显示该值
- 不一致则显示占位符"混合"
- 修改时应用到所有选中节点（CompoundCommand）

---

### R1-05 i18n 词条

en.json 新增 panel 下：
```json
"textStyle": "Text Style",
"fontFamily": "Font",
"fontSize": "Size",
"fontColor": "Text Color",
"textAlign": "Alignment",
"bold": "Bold",
"italic": "Italic",
"alignLeft": "Left",
"alignCenter": "Center",
"alignRight": "Right"
```

zh.json 新增 panel 下：
```json
"textStyle": "文字样式",
"fontFamily": "字体",
"fontSize": "字号",
"fontColor": "文字颜色",
"textAlign": "对齐",
"bold": "加粗",
"italic": "斜体",
"alignLeft": "左对齐",
"alignCenter": "居中",
"alignRight": "右对齐"
```

---

## R2：丰富色板（ColorPicker）

### R2-01 ColorPicker 组件

**目标**：替换所有 `<input type="color">`，提供更丰富的颜色选择体验。

#### 文件位置

`src/components/editor/ColorPicker.tsx`
`src/components/editor/colorPicker.css`

#### 组件接口

```typescript
interface ColorPickerProps {
  /** 当前颜色值，hex 格式 */
  value: string;
  /** 颜色变更回调 */
  onChange: (color: string) => void;
  /** 是否禁用 */
  disabled?: boolean;
  /** 标签文本（用于 aria-label） */
  label?: string;
}
```

#### 面板布局

```
┌─────────────────────────────────────┐
│  ┌──────────────────────┐           │
│  │                      │  ← HSV   │
│  │   饱和度-明度面板     │    面板   │
│  │   (256×160px)        │          │
│  └──────────────────────┘           │
│  [═══════════●═══════════] ← 色相条 │
│  [═══════════●═══════════] ← 透明度 │
│                                     │
│  HEX [#6366f1]  RGB [99][102][241]  │
│                                     │
│  ── 预设色板 ──                      │
│  ● ● ● ● ● ● ● ● ● ● ● ●         │
│  ● ● ● ● ● ● ● ● ● ● ● ●         │
│  ● ● ● ● ● ● ● ● ● ● ● ●         │
│  ● ● ● ● ● ● ● ● ● ● ● ●         │
│                                     │
│  ── 最近使用 ──                      │
│  ● ● ● ● ● ● ● ● ● ●              │
└─────────────────────────────────────┘
```

#### 预设色板（48 色）

按色系分 4 行 × 12 列：

| 行 | 色系 | 颜色值 |
|----|------|--------|
| 1 | 红→橙→黄→绿→蓝→紫 | `#ef4444` `#f97316` `#f59e0b` `#eab308` `#84cc16` `#22c55e` `#10b981` `#14b8a6` `#06b6d4` `#0ea5e9` `#3b82f6` `#6366f1` |
| 2 | 浅色变体 | 上述 12 色的 `lightness +30%` 变体 |
| 3 | 深色变体 | 上述 12 色的 `lightness -20%` 变体 |
| 4 | 中性色 | `#000000` `#1f2937` `#374151` `#4b5563` `#6b7280` `#9ca3af` `#d1d5db` `#e5e7eb` `#f3f4f6` `#f9fafb` `#ffffff` `transparent` |

色值基于 Tailwind CSS 调色板，确保色彩和谐一致。

#### HSV 面板

- 饱和度-明度面板：256x160px Canvas，横轴饱和度 0~100%，纵轴明度 100~0%
- 色相条：水平滑块，0~360 度
- 透明度条：水平滑块，0~100%（仅当节点/层 opacity 属性时显示）
- 交互：鼠标拖拽实时预览，mouseup 提交

#### HEX / RGB 输入

- HEX 输入：文本框，格式 `#rrggbb` 或 `#rrggbbaa`
- RGB 输入：3 个数字框（0~255），实时同步
- 输入无效值时不提交，恢复上一个有效值

#### 最近使用（Recent Colors）

- 存储最近使用的 10 种颜色
- 持久化到 `localStorage.getItem('zedlo:recentColors')`
- 格式：`string[]`（hex 值数组）
- 去重：新颜色若已存在则移到首位

#### 弹出行为

- 点击色块触发弹出（Popover），位置自动计算（向下优先，空间不足时向上）
- 点击面板外部关闭
- ESC 关闭并恢复修改前的颜色
- 支持键盘导航（Tab 切换区域，Enter 确认）

---

### R2-02 颜色工具函数

**文件位置**：`src/utils/colorUtils.ts`

```typescript
/** HSV ↔ RGB ↔ HEX 转换 */
export function hsvToRgb(h: number, s: number, v: number): [number, number, number];
export function rgbToHsv(r: number, g: number, b: number): [number, number, number];
export function hexToRgb(hex: string): [number, number, number] | null;
export function rgbToHex(r: number, g: number, b: number): string;

/** 生成色板变体 */
export function lighten(hex: string, amount: number): string;
export function darken(hex: string, amount: number): string;

/** 计算文字在背景色上的可读性对比度 */
export function contrastRatio(fg: string, bg: string): number;

/** 自动选择黑/白文字颜色（基于背景色亮度） */
export function autoTextColor(bgHex: string): '#000000' | '#ffffff';
```

---

### R2-03 替换所有 color input

以下组件中的 `<input type="color">` 需替换为 `<ColorPicker>`：

| 组件 | 文件 | 用途 |
|------|------|------|
| PropertiesPanel | `src/components/editor/PropertiesPanel.tsx` | 节点颜色、边颜色、层颜色 |
| TextStyle 编辑器 | R1-04 新增 | 文字颜色 |
| 批量编辑面板 | PropertiesPanel 多选态 | 批量改色 |

---

## R3：pt 单位制

### R3-01 单位工具函数

**目标**：所有用户可见的尺寸数值统一使用 pt，内部计算使用 3D 世界坐标。

#### 文件位置

`src/utils/unitUtils.ts`

#### 换算公式

```
1 pt = 1/72 inch
1 世界单位 = 1 inch（约定）
1 世界单位 = 72 pt
```

#### 函数定义

```typescript
/** 1 世界单位 = 72pt */
const PT_PER_UNIT = 72;

/** pt 转世界坐标 */
export function ptToUnit(pt: number): number {
  return roundPt(pt / PT_PER_UNIT);
}

/** 世界坐标转 pt */
export function unitToPt(unit: number): number {
  return roundPt(unit * PT_PER_UNIT);
}

/**
 * 保留 2 位小数，四舍五入。
 * 用于所有 pt 值的格式化。
 */
export function roundPt(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * 格式化 pt 值为显示字符串。
 * 例：72.00 pt, 36.50 pt
 */
export function formatPt(value: number): string {
  return `${roundPt(value).toFixed(2)} pt`;
}
```

---

### R3-02 数据模型不变

**关键决策**：FlowGraph 内部存储的 `width` / `height` / `depth` **继续使用世界坐标**（无单位）。pt 仅在 UI 层做转换。

理由：
- 不需要数据迁移
- 布局算法无需感知单位
- 渲染层直接使用世界坐标

#### 数据流

```
用户在 UI 输入 "144.00 pt"
    ↓ ptToUnit()
FlowNode.width = 2.0（世界坐标）
    ↓ 渲染
3D 场景中宽度 2.0
    ↓ unitToPt()（属性面板读取时）
显示 "144.00 pt"
```

---

### R3-03 属性面板单位改造

所有尺寸输入框的改造规格：

| 属性 | 当前 | 改造后 |
|------|------|--------|
| width | `<input type="number">` 显示世界坐标 | 数字输入 + 后缀 "pt"，值 = `unitToPt(node.width)` |
| height | 同上 | 同上 |
| depth | 同上 | 同上 |
| fontSize（R1） | 无 | 数字输入 + 后缀 "pt" |
| gridStep | 数字 | 数字输入 + 后缀 "pt" |

#### PtInput 通用控件

```typescript
interface PtInputProps {
  /** 当前值，pt 单位 */
  value: number;
  /** 变更回调，返回 pt 值 */
  onChange: (ptValue: number) => void;
  /** 最小值，pt */
  min?: number;
  /** 最大值，pt */
  max?: number;
  /** 步进值，pt，默认 1 */
  step?: number;
  /** 标签 */
  label?: string;
}
```

- 显示格式：`{value.toFixed(2)}`，后缀 " pt"
- 步进：默认 1pt，Shift+上下 = 10pt
- 范围：width/height/depth 最小 7.2pt（0.1 世界单位），最大 3600pt（50 世界单位）
- fontSize 范围：6pt ~ 72pt

---

## R4：成熟产品功能

### R4-01 右键上下文菜单（Context Menu）

**目标**：右键点击节点/边/层/画布空白区域时显示上下文相关的操作菜单。

#### 文件位置

`src/components/editor/ContextMenu.tsx`
`src/components/editor/contextMenu.css`

#### 菜单项定义

**右键节点：**

| 菜单项 | 快捷键 | 操作 |
|--------|--------|------|
| 复制 | Ctrl+C | 复制节点到剪贴板 |
| 粘贴 | Ctrl+V | 粘贴到当前位置 |
| 删除 | Delete | 删除节点及关联边 |
| — | | 分隔线 |
| 移至顶层 | | 移动到最上层 Layer |
| 移至底层 | | 移动到最下层 Layer |
| — | | 分隔线 |
| 锁定 / 解锁 | | 切换锁定状态 |
| 属性 | | 打开属性面板并聚焦到该节点 |

**右键边：**

| 菜单项 | 操作 |
|--------|------|
| 删除 | 删除边 |
| 反转方向 | 交换 source ↔ target |
| 属性 | 聚焦到边属性 |

**右键层平面：**

| 菜单项 | 操作 |
|--------|------|
| 在此层添加节点 | 在点击位置创建节点 |
| 层属性 | 打开层属性面板 |
| 锁定 / 解锁 | 切换层锁定状态 |
| 隐藏 | 隐藏层 |

**右键空白区域：**

| 菜单项 | 操作 |
|--------|------|
| 粘贴 | 粘贴到点击位置 |
| 全选 | Ctrl+A |
| 适应视图 | Fit View |
| 重置相机 | Reset Camera |

#### 实现方式

- R3F `onContextMenu` 事件 + `e.preventDefault()` 阻止浏览器默认菜单
- 定位：菜单左上角 = 鼠标点击位置（CSS position: fixed）
- 自动调整：超出视口边缘时向反方向打开
- 点击菜单项 / 点击外部 / ESC 关闭
- 支持键盘：上下箭头导航，Enter 选中

#### Command 集成

所有操作通过已有 Command 执行，确保 undo/redo 支持。新增 `ReverseEdgeCommand`：

```typescript
class ReverseEdgeCommand implements Command {
  type = 'reverse-edge';
  constructor(private store: FlowStore, private edgeId: string) {}
  execute() { /* 交换 source/target */ }
  undo() { /* 交换回来 */ }
}
```

---

### R4-02 复制粘贴

**目标**：支持节点（含边）的复制粘贴，包括跨项目剪贴板。

#### 数据结构

```typescript
interface ClipboardData {
  type: 'zedlo-clipboard';
  version: '1.0';
  nodes: FlowNode[];
  edges: FlowEdge[];
  /** 原始包围盒中心（用于计算粘贴偏移） */
  center: Vec3;
}
```

#### 操作逻辑

**复制（Ctrl+C）：**
1. 收集所有选中节点
2. 收集所有两端都在选中集合内的边
3. 序列化为 `ClipboardData`，写入 `navigator.clipboard.writeText(JSON.stringify(data))`
4. 同时保存到 store 内存剪贴板（fallback，Safari 安全限制）

**粘贴（Ctrl+V）：**
1. 尝试读取 `navigator.clipboard.readText()`，解析 JSON
2. fallback 到 store 内存剪贴板
3. 生成新 ID（`node-${Date.now()}-${i}`）
4. 位置偏移：相对原始中心偏移 `(+1, 0, +1)` 世界单位，避免重叠
5. 如果粘贴目标有指定位置（右键菜单），使用该位置作为新中心
6. 执行 `CompoundCommand`（多个 `AddNodeCommand` + `AddEdgeCommand`）

**剪切（Ctrl+X）：**
1. 复制（同上）
2. 删除选中元素

#### 跨项目粘贴

- 粘贴时若节点引用的 `layerId` 在当前图中不存在，自动分配到第一个 Layer
- 粘贴时若形状不在当前 registry 中，回退到 `box`

---

### R4-03 搜索与过滤

**目标**：在大型图中快速定位节点。

#### 文件位置

`src/components/editor/SearchBar.tsx`

#### UI 规格

- 快捷键 `Ctrl+F` 打开搜索栏（视口顶部浮层）
- 输入框 + 结果计数 + 上/下箭头导航 + ESC 关闭
- 搜索范围：节点 label、边 label、层 label、节点 metadata
- 实时过滤，输入防抖 200ms

```
┌─────────────────────────────────────────┐
│  🔍 [搜索节点...          ] 3/12 [↑][↓] │
└─────────────────────────────────────────┘
```

#### 搜索结果高亮

1. 匹配的节点高亮显示（emissive 增强，outlineEffect 或 glow）
2. 非匹配节点降低 opacity 到 0.2
3. 按上/下箭头在匹配结果间跳转
4. 跳转时相机自动 flyTo 目标节点（动画 300ms）
5. ESC 或关闭搜索栏时恢复所有节点的原始样式

#### Store 变更

在 `selectionSlice` 中新增：

```typescript
/** 搜索高亮的节点 ID 列表 */
searchHighlightIds: Set<string>;
/** 当前聚焦的搜索结果索引 */
searchFocusIndex: number;
setSearchHighlights: (ids: Set<string>, focusIndex: number) => void;
clearSearchHighlights: () => void;
```

---

### R4-04 节点锁定

**目标**：锁定节点禁止移动和编辑，防止误操作。

#### 数据模型

在 `FlowNode` 新增：

```typescript
/** 是否锁定（禁止移动和编辑），默认 false */
locked?: boolean;
```

#### 行为规格

| 场景 | 锁定后行为 |
|------|-----------|
| 拖拽移动 | 不响应，光标显示锁定图标 |
| 属性面板 | 所有输入框 disabled，顶部显示"已锁定" |
| Delete 键 | 不删除，Toast 提示"节点已锁定" |
| 右键菜单 | 仅显示"解锁"选项 |
| 框选 | 可选中，但不可拖拽 |
| 批量编辑 | 跳过锁定节点 |

#### 视觉提示

- 锁定节点右上角显示锁定小图标（Billboard，始终面向相机）
- 锁定节点 opacity 不变，但鼠标悬停时显示锁定 cursor

---

### R4-05 Tooltip 系统

**目标**：鼠标悬停在节点/边上时显示详细信息。

#### 文件位置

`src/components/editor/Tooltip.tsx`

#### 触发规则

- hover 300ms 后显示 Tooltip
- 鼠标移出后 100ms 消失
- 拖拽期间不显示
- 多选期间不显示

#### Tooltip 内容

**节点 Tooltip：**
```
┌────────────────┐
│ 节点名称       │
│ 形状: box      │
│ 层: Layer 1    │
│ 尺寸: 72x72x72 │
└────────────────┘
```

**边 Tooltip：**
```
┌────────────────────┐
│ 边标签（如有）     │
│ 从: Node A         │
│ 到: Node B         │
│ 样式: 实线         │
└────────────────────┘
```

#### 定位

- 使用 Three.js `Vector3.project()` 将 3D 坐标投影到 2D 屏幕坐标
- Tooltip 渲染为 HTML DOM（非 3D 元素），绝对定位在 Canvas 上方
- 超出视口时自动调整方向

---

### R4-06 缩略图导航（Minimap）

**目标**：在视口右下角显示全局缩略图，支持快速定位。

#### 文件位置

`src/components/editor/Minimap.tsx`
`src/components/editor/minimap.css`

#### 规格

- 尺寸：160x120px，半透明背景（rgba(0,0,0,0.6)），圆角 8px
- 内容：所有节点的 2D 俯视投影（XZ 平面）
  - 节点渲染为小圆点（4px），颜色与节点 color 一致
  - 边渲染为 1px 细线
  - 当前视口范围显示为白色半透明矩形
- 交互：
  - 点击 Minimap 任意位置 → 相机 flyTo 该位置
  - 拖拽视口矩形 → 实时平移相机
  - 右上角 x 按钮关闭，或 View 菜单切换

#### 数据来源

- 节点位置：`getEffectiveNodePositions()`
- 视口范围：从 `cameraRef` 的视锥体反推 XZ 平面上的矩形

---

### R4-07 标尺与网格

**目标**：在视口边缘显示刻度标尺，辅助精确定位。

#### 文件位置

`src/components/editor/Rulers.tsx`

#### 规格

- 水平标尺（顶部，高 20px）和垂直标尺（左侧，宽 20px）
- 刻度单位：pt（与 R3 一致）
- 主刻度线间距根据缩放级别自适应（10pt / 50pt / 100pt / 500pt）
- 当前鼠标位置在标尺上显示红色指示线
- 与网格吸附（snapToGrid）联动，开启时标尺高亮吸附间距

#### 实现方式

- HTML Canvas 2D（非 Three.js），覆盖在 3D 视口上方
- 每帧从 Three.js 相机矩阵计算世界坐标到屏幕坐标的映射
- 渲染优化：仅在相机移动时重绘

---

### R4-08 节点分组（Group）

**目标**：将多个节点编组为逻辑组，可折叠/展开。

#### 数据模型

在 `FlowNode` 新增：

```typescript
/** 所属分组 ID，null 表示不属于任何组 */
groupId?: string;
```

新增 `FlowGroup` 类型（在 `src/types/graph.ts`）：

```typescript
export interface FlowGroup {
  id: string;
  label: string;
  color: string;
  /** 是否折叠（折叠后组内节点隐藏，显示为一个代表节点） */
  collapsed: boolean;
}
```

在 `FlowGraph` 中新增：

```typescript
export interface FlowGraph {
  // ...existing fields
  groups?: FlowGroup[];
}
```

#### 交互规格

| 操作 | 方式 |
|------|------|
| 创建组 | 选中多个节点 → 右键 → "编组" / Ctrl+G |
| 取消编组 | 选中组 → 右键 → "取消编组" / Ctrl+Shift+G |
| 折叠组 | 双击组标签 / 右键 → "折叠" |
| 展开组 | 双击折叠后的代表节点 |
| 拖拽组 | 选中组内任意节点 → 拖拽 → 整组移动 |

#### 视觉表现

- 组通过半透明包围盒渲染（convex hull 或 AABB）
- 组标签显示在包围盒顶部
- 折叠后显示为一个带组标签的特殊节点，边连接到组代表节点
- 展开时恢复所有节点位置

#### Command

新增命令：
- `CreateGroupCommand`
- `UngroupCommand`
- `ToggleGroupCollapseCommand`

---

### R4-09 模板系统

**目标**：提供预置模板，用户可基于模板快速创建项目。

#### 文件位置

`src/services/templateService.ts`
`src/components/project/TemplateGallery.tsx`

#### 内置模板（MVP 阶段 4~6 个）

| 模板名 | 说明 | 节点数 | 层数 |
|--------|------|--------|------|
| 微服务架构 | 前端→BFF→微服务→数据库 | 12 | 4 |
| CI/CD 流水线 | 代码→构建→测试→部署 | 8 | 3 |
| AWS 三层架构 | ALB→ECS→RDS | 9 | 3 |
| 简单流程图 | 开始→处理→判断→结束 | 5 | 1 |
| 空白画布 | 仅含 1 个默认层 | 0 | 1 |

#### 模板数据格式

模板就是 FlowGraph JSON，存储在 `src/templates/` 目录下：

```
src/templates/
  index.ts              // 模板 registry
  microservices.json
  cicd-pipeline.json
  aws-three-tier.json
  simple-flowchart.json
```

#### UI 集成

- 创建项目对话框中增加"选择模板"步骤
- 模板卡片显示：缩略图 + 名称 + 描述 + 节点/层数
- 选中模板后创建项目，自动加载模板数据

---

### R4-10 导出增强

**目标**：增强导出能力，支持更多格式和选项。

#### SVG 导出

文件：`src/utils/exportSVG.ts`

- 将 3D 场景的正交投影（俯视图 / 正视图 / 侧视图）导出为 SVG
- 节点渲染为 SVG 基本形状（rect/circle/ellipse）+ 文字
- 边渲染为 SVG path
- 颜色和尺寸保留
- 用途：插入到不支持 3D 的文档中

```typescript
export function exportSVG(
  view: 'top' | 'front' | 'side',
  options?: { width?: number; height?: number; padding?: number }
): string;
```

#### 导出选项对话框

文件：`src/components/editor/ExportDialog.tsx`

在 MenuBar 的导出菜单中，添加"导出选项"：

```
┌──────────────────────────────────┐
│  导出选项                        │
├──────────────────────────────────┤
│  格式  [JSON ▾] [PNG] [PDF] [SVG]│
│                                  │
│  PNG/PDF 选项：                   │
│  分辨率  [1x] [2x] [3x]         │
│  背景    [透明] [白色] [黑色]     │
│                                  │
│  SVG 选项：                      │
│  视图    [俯视] [正视] [侧视]    │
│                                  │
│  [取消]              [导出]      │
└──────────────────────────────────┘
```

---

### R4-11 自动保存指示器

**目标**：让用户清晰知道保存状态。

#### UI 规格

在菜单栏标题区域右侧显示保存状态图标：

| 状态 | 文字 | 颜色 |
|------|------|------|
| 已保存 | "已保存" | 绿色 #22c55e |
| 保存中 | "保存中..." | 蓝色 #3b82f6 |
| 未保存 | "未保存" | 黄色 #eab308 |
| 保存失败 | "保存失败" | 红色 #ef4444 |

- 状态从 `isSaving` / `isDirty` / `lastSaveError` 推导
- 点击"保存失败"显示错误详情并提供重试按钮

#### Store 变更

在 `appSlice` 新增：

```typescript
lastSaveTime: number | null;
lastSaveError: string | null;
setLastSaveTime: (ts: number) => void;
setLastSaveError: (err: string | null) => void;
```

---

### R4-12 快捷键面板

**目标**：提供可视化的快捷键参考面板。

#### 文件位置

`src/components/editor/ShortcutsPanel.tsx`

#### 触发方式

- 菜单栏 → 帮助 → 快捷键 或 `Ctrl+/`

#### 面板内容

按分类展示所有快捷键，支持搜索过滤：

| 分类 | 快捷键 | 操作 |
|------|--------|------|
| **文件** | Ctrl+S | 保存 |
| | Ctrl+Shift+S | 另存为 |
| **编辑** | Ctrl+Z | 撤销 |
| | Ctrl+Shift+Z | 重做 |
| | Ctrl+C | 复制 |
| | Ctrl+V | 粘贴 |
| | Ctrl+X | 剪切 |
| | Ctrl+A | 全选 |
| | Delete | 删除选中 |
| | Ctrl+G | 编组 |
| | Ctrl+Shift+G | 取消编组 |
| **视图** | F | 适应视图 |
| | R | 重置相机 |
| | Ctrl+F | 搜索 |
| | Ctrl+/ | 快捷键面板 |
| **工具** | V | 选择工具 |
| | N | 添加节点工具 |
| | E | 添加边工具 |
| | H | 平移工具 |

---

## R5：平台分享

### R5-01 通用分享架构

**目标**：用户可以通过"分享"按钮将图分享到飞书、Notion、Confluence 等平台。

#### 分享方式矩阵

| 平台 | 集成方式 | 交互形式 | 前置条件 |
|------|---------|---------|---------|
| 飞书（Lark） | 飞书开放平台 URL 预览 + 飞书小组件 | 粘贴链接自动展开为卡片 | 注册飞书开放平台应用 |
| Notion | oEmbed + Notion embed block | `/embed` 命令粘贴链接 | 部署 oEmbed endpoint |
| Confluence | Atlassian Connect iframe macro | 管理员安装应用后插入 | 注册 Atlassian Connect 应用 |
| 通用 | oEmbed 2.0 标准 | 任何支持 oEmbed 的平台 | 部署 oEmbed provider |

---

### R5-02 分享对话框

**文件位置**：`src/components/editor/ShareDialog.tsx`

#### UI 规格

```
┌──────────────────────────────────────────┐
│  分享                               [x]  │
├──────────────────────────────────────────┤
│                                          │
│  只读查看链接                             │
│  ┌──────────────────────────────┐ [复制] │
│  │ https://app.zedlo.dev/v/ │        │
│  │ {graphId}                    │        │
│  └──────────────────────────────┘        │
│                                          │
│  ── 分享到平台 ──                         │
│                                          │
│  ┌────────┐ ┌────────┐ ┌────────────┐   │
│  │  飞书  │ │ Notion │ │ Confluence │    │
│  └────────┘ └────────┘ └────────────┘   │
│                                          │
│  ── 嵌入代码 ──                           │
│                                          │
│  ┌──────────────────────────────┐ [复制] │
│  │ <iframe src="..." ...>      │        │
│  └──────────────────────────────┘        │
│                                          │
│  宽度 [800] pt  高度 [600] pt            │
│                                          │
└──────────────────────────────────────────┘
```

---

### R5-03 飞书集成

#### 集成方式

1. **URL 预览（Link Preview）**
   - 用户在飞书消息/文档中粘贴 Zedlo 查看链接
   - 飞书调用 Zedlo 的 URL 预览 API，返回卡片（标题 + 缩略图 + 描述）
   - 点击卡片在新标签页打开 Zedlo 查看器

2. **飞书小组件（Block Extension）**
   - 在飞书多维表格/文档中插入 Zedlo 小组件
   - 小组件内嵌 iframe 加载查看器
   - 支持调整尺寸

#### 后端 API 需求

```
GET /api/link-preview?url={viewerUrl}
Response:
{
  "title": "项目名称",
  "description": "节点数/边数/层数",
  "image": "https://...thumbnail.png",
  "url": "https://app.zedlo.dev/v/{graphId}"
}
```

#### 前端操作

点击"飞书"按钮：
1. 复制查看链接到剪贴板
2. Toast 提示"链接已复制，粘贴到飞书即可预览"
3. 可选：打开飞书桌面客户端（`lark://` scheme）

---

### R5-04 Notion 集成

#### 集成方式

1. **oEmbed Provider**
   - Notion 支持通过 oEmbed 协议自动展开链接
   - 需要向 Notion 提交 oEmbed provider 申请

2. **Embed Block**
   - 用户在 Notion 中输入 `/embed`，粘贴 Zedlo 查看链接
   - Notion 加载 iframe 嵌入查看器

#### oEmbed Endpoint

```
GET /api/oembed?url={viewerUrl}&format=json

Response:
{
  "version": "1.0",
  "type": "rich",
  "title": "Zedlo - 项目名称",
  "author_name": "Zedlo",
  "author_url": "https://zedlo.dev",
  "provider_name": "Zedlo",
  "provider_url": "https://zedlo.dev",
  "html": "<iframe src='https://app.zedlo.dev/embed/{graphId}' ...></iframe>",
  "width": 800,
  "height": 600,
  "thumbnail_url": "https://...thumbnail.png",
  "thumbnail_width": 400,
  "thumbnail_height": 300
}
```

#### 前端操作

点击"Notion"按钮：
1. 复制 `/embed https://app.zedlo.dev/v/{graphId}` 到剪贴板
2. Toast 提示"已复制 Notion embed 命令，粘贴到 Notion 页面即可"

---

### R5-05 Confluence 集成

#### 集成方式

1. **Atlassian Connect App**
   - 注册为 Atlassian Connect 应用
   - 提供 `atlassian-connect.json` 描述文件
   - 安装后在 Confluence 编辑器中出现"Zedlo"宏

2. **iframe Macro**
   - 宏配置：用户输入 Zedlo 查看链接或 graphId
   - 渲染：iframe 加载嵌入式查看器
   - 尺寸：自适应 Confluence 内容宽度，高度可配

#### atlassian-connect.json 关键片段

```json
{
  "name": "Zedlo for Confluence",
  "key": "com.zedlo.confluence",
  "baseUrl": "https://app.zedlo.dev",
  "modules": {
    "dynamicContentMacros": [{
      "key": "zedlo-viewer",
      "name": { "value": "Zedlo 3D Diagram" },
      "url": "/confluence/macro?graphId={graphId}",
      "description": { "value": "Embed an interactive 3D architecture diagram" },
      "parameters": [{
        "identifier": "graphId",
        "name": { "value": "Graph ID" },
        "type": "string",
        "required": true
      }]
    }]
  }
}
```

#### 前端操作

点击"Confluence"按钮：
1. 复制 macro 语法到剪贴板：`{zedlo-viewer:graphId={graphId}}`
2. Toast 提示"已复制 Confluence 宏代码"
3. 附带文字说明：需要管理员先安装 Zedlo for Confluence 应用

---

### R5-06 缩略图生成服务

**目标**：为分享卡片预览、模板画廊提供静态缩略图。

#### 方案

由于 Zedlo 是纯前端应用（SQLite WASM），缩略图需在客户端生成：

```typescript
// src/utils/thumbnail.ts

/**
 * 从当前 Canvas 生成缩略图 Data URL。
 * @param width 缩略图宽度，默认 400
 * @param height 缩略图高度，默认 300
 */
export function generateThumbnail(width?: number, height?: number): string | null;
```

- 调用时机：保存项目时自动生成缩略图
- 存储：缩略图 Data URL 存入 `projects` 表的 `thumbnail` 字段
- 用途：项目列表卡片、模板画廊、oEmbed preview

#### 数据库变更

`projects` 表新增字段：

```sql
ALTER TABLE projects ADD COLUMN thumbnail TEXT;
```

纳入下次 `DB_VERSION` 升级（V3→V4）。

---

### R5-07 i18n 词条

en.json 新增 share 命名空间：
```json
"share": {
  "title": "Share",
  "viewLink": "Read-only view link",
  "copyLink": "Copy Link",
  "copied": "Copied",
  "shareTo": "Share to",
  "lark": "Lark (Feishu)",
  "notion": "Notion",
  "confluence": "Confluence",
  "embedCode": "Embed Code",
  "copyCode": "Copy Code",
  "larkHint": "Link copied. Paste in Lark to preview.",
  "notionHint": "Notion embed command copied. Paste in Notion.",
  "confluenceHint": "Confluence macro copied. Requires Zedlo app installation.",
  "width": "Width",
  "height": "Height"
}
```

zh.json 新增 share 命名空间：
```json
"share": {
  "title": "分享",
  "viewLink": "只读查看链接",
  "copyLink": "复制链接",
  "copied": "已复制",
  "shareTo": "分享到平台",
  "lark": "飞书",
  "notion": "Notion",
  "confluence": "Confluence",
  "embedCode": "嵌入代码",
  "copyCode": "复制代码",
  "larkHint": "链接已复制，粘贴到飞书即可预览",
  "notionHint": "Notion embed 命令已复制，粘贴到 Notion 页面即可",
  "confluenceHint": "Confluence 宏代码已复制，需管理员先安装 Zedlo 应用",
  "width": "宽度",
  "height": "高度"
}
```

---

## 附录 A：完整新增/修改文件清单

| 文件路径 | 操作 | 所属需求 |
|----------|------|---------|
| `src/types/graph.ts` | 修改 | R1, R4-04, R4-08 |
| `src/services/fontService.ts` | 新增 | R1-02 |
| `src/utils/unitUtils.ts` | 新增 | R3-01 |
| `src/utils/colorUtils.ts` | 新增 | R2-02 |
| `src/utils/thumbnail.ts` | 新增 | R5-06 |
| `src/utils/exportSVG.ts` | 新增 | R4-10 |
| `src/components/editor/ColorPicker.tsx` | 新增 | R2-01 |
| `src/components/editor/colorPicker.css` | 新增 | R2-01 |
| `src/components/editor/ContextMenu.tsx` | 新增 | R4-01 |
| `src/components/editor/contextMenu.css` | 新增 | R4-01 |
| `src/components/editor/SearchBar.tsx` | 新增 | R4-03 |
| `src/components/editor/Tooltip.tsx` | 新增 | R4-05 |
| `src/components/editor/Minimap.tsx` | 新增 | R4-06 |
| `src/components/editor/minimap.css` | 新增 | R4-06 |
| `src/components/editor/Rulers.tsx` | 新增 | R4-07 |
| `src/components/editor/ShortcutsPanel.tsx` | 新增 | R4-12 |
| `src/components/editor/ShareDialog.tsx` | 新增 | R5-02 |
| `src/components/editor/ExportDialog.tsx` | 新增 | R4-10 |
| `src/components/editor/PropertiesPanel.tsx` | 修改 | R1-04, R2-03, R3-03 |
| `src/components/editor/MenuBar.tsx` | 修改 | R4-10, R4-12, R5 |
| `src/components/NodeLabel.tsx` | 修改 | R1-03 |
| `src/components/FlowEdge.tsx` | 修改 | R1-03 |
| `src/components/LayerPlane.tsx` | 修改 | R1-03 |
| `src/components/FlowNode.tsx` | 修改 | R4-04 |
| `src/store/selectionSlice.ts` | 修改 | R4-03 |
| `src/store/appSlice.ts` | 修改 | R4-11 |
| `src/store/graphSlice.ts` | 修改 | R4-08 |
| `src/commands/` | 新增命令 | R4-01, R4-02, R4-08 |
| `src/services/templateService.ts` | 新增 | R4-09 |
| `src/templates/*.json` | 新增 | R4-09 |
| `src/components/project/TemplateGallery.tsx` | 新增 | R4-09 |
| `src/i18n/en.json` | 修改 | R1-05, R5-07 |
| `src/i18n/zh.json` | 修改 | R1-05, R5-07 |
| `src/db/schema.ts` | 修改 | R5-06 (DB V4) |

---

## 附录 B：不在 Phase 4 范围内

以下功能明确不在 Phase 4 范围内：

- 实时多人协作（Phase 5+）
- VR/AR 模式（Phase 5+）
- AI 辅助生成图（Phase 5+）
- 自定义形状编辑器（Phase 5+）
- 插件市场（Phase 5+）
- 用户账户系统和云端存储（Phase 5+）
