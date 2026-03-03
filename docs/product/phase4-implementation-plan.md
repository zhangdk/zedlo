# Phase 4 实施计划

> 版本：1.0
> 最后更新：2026-02-24
> 对应需求：`docs/product/features/phase4-enhancements.md`

---

## 阶段总览

Phase 4 分为 7 个子阶段，按依赖关系排序。每个阶段可独立交付、独立测试。

```
Phase 4A: 基础设施层（pt 单位 + 颜色工具）
    ↓
Phase 4B: ColorPicker 组件
    ↓
Phase 4C: 字体与文字样式系统  ←依赖 4A + 4B
    ↓
Phase 4D: 编辑体验增强（右键菜单 + 复制粘贴 + 搜索 + 锁定 + Tooltip）
    ↓
Phase 4E: 高级功能（Minimap + 标尺 + 分组 + 模板 + 导出增强）
    ↓
Phase 4F: 保存指示器 + 快捷键面板
    ↓
Phase 4G: 平台分享（飞书 + Notion + Confluence）
```

---

## Phase 4A：基础设施层

**目标**：提供 pt 单位工具和颜色工具函数，供后续阶段消费。

### 任务列表

| ID | 任务 | 文件 | 预估 | 验收标准 |
|----|------|------|------|---------|
| 4A-01 | 实现 `unitUtils.ts` | `src/utils/unitUtils.ts`（新增） | 1h | `ptToUnit(72)` 返回 `1.0`，`unitToPt(1)` 返回 `72.0`，`roundPt(1.005)` 返回 `1.01`，`formatPt(72)` 返回 `"72.00 pt"` |
| 4A-02 | 实现 `colorUtils.ts` | `src/utils/colorUtils.ts`（新增） | 2h | HSV↔RGB↔HEX 相互转换正确，`lighten('#ef4444', 0.3)` 返回更浅的红色，`autoTextColor('#000000')` 返回 `'#ffffff'`，`contrastRatio()` 符合 WCAG 算法 |
| 4A-03 | `unitUtils` 单元测试 | `src/__tests__/utils/unitUtils.test.ts`（新增） | 0.5h | 覆盖率 100%，含边界值测试（0, 负数, 极大值） |
| 4A-04 | `colorUtils` 单元测试 | `src/__tests__/utils/colorUtils.test.ts`（新增） | 1h | 覆盖率 100%，含色域边界（黑/白/纯色/透明） |
| 4A-05 | 实现 `PtInput` 通用控件 | `src/components/editor/PtInput.tsx`（新增） | 1.5h | 数字输入 + "pt" 后缀，步进 1pt，Shift+上下 10pt，min/max 校验，保留 2 位小数 |
| 4A-06 | 属性面板尺寸字段替换为 PtInput | `src/components/editor/PropertiesPanel.tsx`（修改） | 1h | width/height/depth 显示 pt 值，修改后正确转换为世界坐标写入 store |

**交付物**：`unitUtils.ts`、`colorUtils.ts`、`PtInput.tsx`，全部有 100% 单元测试。属性面板尺寸字段使用 pt 单位。

---

## Phase 4B：ColorPicker 组件

**目标**：实现完整的颜色选择器，替换浏览器原生 color input。

**依赖**：Phase 4A（colorUtils.ts）

### 任务列表

| ID | 任务 | 文件 | 预估 | 验收标准 |
|----|------|------|------|---------|
| 4B-01 | HSV 面板 Canvas 渲染 | `src/components/editor/ColorPicker.tsx`（新增） | 3h | 256x160 Canvas 正确渲染饱和度-明度渐变，鼠标拖拽实时更新选择点，色相条 0~360 度 |
| 4B-02 | 预设色板（48 色） | 同上 | 1h | 4 行 x 12 列色块正确显示，点击色块更新颜色值，色值基于 Tailwind 调色板 |
| 4B-03 | HEX/RGB 输入 | 同上 | 1h | HEX 输入实时同步到 HSV 面板和 RGB 输入，无效输入不提交 |
| 4B-04 | 最近使用颜色 | 同上 | 0.5h | 选择颜色后自动加入最近使用列表（最多 10 个），持久化到 localStorage |
| 4B-05 | Popover 弹出逻辑 | 同上 | 1h | 点击色块弹出，点击外部关闭，ESC 恢复原色并关闭，自动方向调整 |
| 4B-06 | 键盘无障碍 | 同上 | 0.5h | Tab 在区域间切换，预设色板方向键导航，Enter 选中 |
| 4B-07 | CSS 样式 | `src/components/editor/colorPicker.css`（新增） | 1h | 面板宽 300px，阴影、圆角、动画过渡 |
| 4B-08 | 替换 PropertiesPanel 中所有 color input | `src/components/editor/PropertiesPanel.tsx`（修改） | 1h | 节点颜色、边颜色、层颜色全部使用 ColorPicker |
| 4B-09 | ColorPicker 单元测试 | `src/__tests__/components/ColorPicker.test.ts`（新增） | 1.5h | 预设色板点击、HEX 输入、RGB 输入、最近使用持久化 |

**交付物**：完整的 ColorPicker 组件，替换所有原生 color input，含单元测试。

---

## Phase 4C：字体与文字样式系统

**目标**：所有对象支持设置字体和文字样式。

**依赖**：Phase 4A（PtInput, unitUtils）+ Phase 4B（ColorPicker）

### 任务列表

| ID | 任务 | 文件 | 预估 | 验收标准 |
|----|------|------|------|---------|
| 4C-01 | 定义 `TextStyle` 接口和 `resolveTextStyle()` | `src/types/graph.ts`（修改） | 0.5h | TextStyle 接口含 fontFamily/fontSize/bold/italic/fontColor/textAlign，resolveTextStyle() 返回默认值填充 |
| 4C-02 | FlowNode/FlowEdge/Layer 添加 textStyle 字段 | `src/types/graph.ts`（修改） | 0.5h | 三个类型均新增 `textStyle?: TextStyle`，类型导出更新 |
| 4C-03 | 实现 `fontService.ts` | `src/services/fontService.ts`（新增） | 2h | `getAvailableFonts()` 返回 4 种内置字体，`loadWebFont()` 通过 FontFace API 加载，`isFontReady()` 检测就绪状态 |
| 4C-04 | 实现 `ptToWorld()` 转换函数 | `src/utils/unitUtils.ts`（修改） | 0.5h | `ptToWorld(12)` 返回 `0.3`，`ptToWorld(24)` 返回 `0.6` |
| 4C-05 | 改造 `NodeLabel.tsx` | `src/components/NodeLabel.tsx`（修改） | 1.5h | 从 node.textStyle 读取字体/字号/粗体/斜体/颜色/对齐，映射到 troika `<Text>` props |
| 4C-06 | 改造 `FlowEdge.tsx` 边标签 | `src/components/FlowEdge.tsx`（修改） | 1h | 边标签支持 textStyle 属性 |
| 4C-07 | 改造 `LayerPlane.tsx` 层标签 | `src/components/LayerPlane.tsx`（修改） | 1h | 层标签支持 textStyle 属性 |
| 4C-08 | 属性面板文字样式编辑器 | `src/components/editor/PropertiesPanel.tsx`（修改） | 3h | 节点/边/层属性面板新增"文字样式"折叠区域，含字体下拉、字号 PtInput、B/I 切换、颜色 ColorPicker、对齐按钮组 |
| 4C-09 | 批量编辑支持文字样式 | 同上 | 1h | 多选节点时，不一致属性显示"混合"，修改应用到所有选中节点 |
| 4C-10 | Command 兼容 textStyle | 无需新文件 | 0.5h | UpdateNodeCommand/UpdateEdgeCommand/UpdateLayerCommand 已支持 partial update，验证 textStyle 变更的 undo/redo |
| 4C-11 | i18n 词条 | `src/i18n/en.json` + `src/i18n/zh.json`（修改） | 0.5h | 新增 panel.textStyle/fontFamily/fontSize/fontColor/textAlign/bold/italic/alignLeft/alignCenter/alignRight |
| 4C-12 | JSON 导入兼容 | 无需修改 | 0.5h | 验证旧 JSON（不含 textStyle）导入后使用默认值渲染，新 JSON 导出含 textStyle |
| 4C-13 | fontService 单元测试 | `src/__tests__/services/fontService.test.ts`（新增） | 1h | 字体列表、加载状态、就绪检测 |
| 4C-14 | TextStyle 单元测试 | `src/__tests__/types/textStyle.test.ts`（新增） | 0.5h | resolveTextStyle 默认值、部分覆盖、完全覆盖 |

**交付物**：TextStyle 数据模型 + fontService + 3D 渲染适配 + 属性面板编辑器 + 批量编辑 + i18n，含单元测试。

---

## Phase 4D：编辑体验增强

**目标**：右键菜单、复制粘贴、搜索、节点锁定、Tooltip。

**依赖**：无硬依赖（可与 4C 并行）

### 任务列表

| ID | 任务 | 文件 | 预估 | 验收标准 |
|----|------|------|------|---------|
| **右键菜单** | | | | |
| 4D-01 | ContextMenu 组件 | `src/components/editor/ContextMenu.tsx`（新增） | 2h | 渲染菜单项列表，支持分隔线、disabled、checked 状态 |
| 4D-02 | contextMenu.css | `src/components/editor/contextMenu.css`（新增） | 0.5h | 阴影、圆角、hover 高亮、动画 |
| 4D-03 | 右键节点菜单 | `src/components/FlowNode.tsx`（修改）+ ContextMenu | 1.5h | onContextMenu 阻止默认菜单，显示：复制/粘贴/删除/移至顶层/移至底层/锁定/属性 |
| 4D-04 | 右键边菜单 | `src/components/FlowEdge.tsx`（修改） | 1h | 显示：删除/反转方向/属性 |
| 4D-05 | 右键层菜单 | `src/components/LayerPlane.tsx`（修改） | 1h | 显示：添加节点/层属性/锁定/隐藏 |
| 4D-06 | 右键空白区域菜单 | `src/components/SpaceCanvas.tsx`（修改） | 1h | 显示：粘贴/全选/适应视图/重置相机 |
| 4D-07 | ReverseEdgeCommand | `src/commands/graphCommands.ts`（修改） | 0.5h | 交换 source/target，支持 undo |
| **复制粘贴** | | | | |
| 4D-08 | ClipboardService | `src/services/clipboardService.ts`（新增） | 2h | `copySelection()` 序列化选中节点+边为 ClipboardData JSON，写入 navigator.clipboard + 内存 fallback |
| 4D-09 | PasteCommand | `src/commands/graphCommands.ts`（修改） | 2h | 解析 ClipboardData，生成新 ID，位置偏移 (+1,0,+1)，layerId 不存在时回退到第一个 Layer，形状不存在时回退到 box |
| 4D-10 | Ctrl+C/V/X 快捷键注册 | `src/hooks/useKeyboardShortcuts.ts`（修改） | 1h | Ctrl+C 复制，Ctrl+V 粘贴（到视口中心），Ctrl+X 剪切 |
| **搜索** | | | | |
| 4D-11 | SearchBar 组件 | `src/components/editor/SearchBar.tsx`（新增） | 2h | 输入框 + 结果计数 + 上/下导航 + ESC 关闭，防抖 200ms |
| 4D-12 | 搜索高亮 store 状态 | `src/store/selectionSlice.ts`（修改） | 0.5h | 新增 searchHighlightIds/searchFocusIndex/setSearchHighlights/clearSearchHighlights |
| 4D-13 | 搜索结果 3D 高亮 | `src/components/FlowNode.tsx`（修改） | 1h | 搜索时匹配节点 emissive 增强，非匹配节点 opacity 降至 0.2 |
| 4D-14 | 搜索结果相机跳转 | `src/components/editor/SearchBar.tsx`（修改） | 1h | 上/下箭头切换结果时，相机 flyTo 目标节点（lerp 动画 300ms） |
| 4D-15 | Ctrl+F 注册 | `src/hooks/useKeyboardShortcuts.ts`（修改） | 0.5h | Ctrl+F 打开搜索栏，阻止浏览器默认搜索 |
| **节点锁定** | | | | |
| 4D-16 | FlowNode 新增 locked 字段 | `src/types/graph.ts`（修改） | 0.5h | `locked?: boolean` 默认 false |
| 4D-17 | 拖拽锁定检查 | `src/components/FlowNode.tsx`（修改） | 0.5h | locked 节点 onPointerDown 不进入拖拽，cursor 显示 not-allowed |
| 4D-18 | 属性面板锁定状态 | `src/components/editor/PropertiesPanel.tsx`（修改） | 0.5h | locked 节点所有输入 disabled，顶部显示"已锁定"提示 |
| 4D-19 | Delete 键锁定检查 | `src/hooks/useKeyboardShortcuts.ts`（修改） | 0.5h | 选中锁定节点按 Delete 时 Toast 提示"节点已锁定" |
| 4D-20 | 锁定视觉提示 | `src/components/FlowNode.tsx`（修改） | 1h | 锁定节点右上角 Billboard 显示锁图标 |
| **Tooltip** | | | | |
| 4D-21 | Tooltip 组件 | `src/components/editor/Tooltip.tsx`（新增） | 2h | hover 300ms 后显示，含节点/边两种模板，3D→2D 坐标投影定位 |
| 4D-22 | Tooltip 触发逻辑 | `src/components/FlowNode.tsx` + `FlowEdge.tsx`（修改） | 1h | onPointerEnter/Leave 触发 Tooltip 显示/隐藏，拖拽期间不显示 |
| **测试** | | | | |
| 4D-23 | ContextMenu 单元测试 | `src/__tests__/components/ContextMenu.test.ts`（新增） | 1h | 菜单项渲染、键盘导航、ESC 关闭 |
| 4D-24 | ClipboardService 单元测试 | `src/__tests__/services/clipboardService.test.ts`（新增） | 1.5h | 复制序列化、粘贴反序列化、ID 重生成、layerId 回退 |
| 4D-25 | ReverseEdgeCommand 单元测试 | 已有测试文件中补充 | 0.5h | execute 交换 source/target，undo 恢复 |
| 4D-26 | i18n 词条 | `src/i18n/en.json` + `zh.json`（修改） | 0.5h | contextMenu.\*/search.\*/lock.\* 命名空间 |

**交付物**：右键菜单 + 复制粘贴 + 搜索 + 节点锁定 + Tooltip，含快捷键集成和单元测试。

---

## Phase 4E：高级功能

**目标**：Minimap、标尺、分组、模板、导出增强。

**依赖**：Phase 4A（unitUtils，pt 标尺）、Phase 4D（分组需要右键菜单集成）

### 任务列表

| ID | 任务 | 文件 | 预估 | 验收标准 |
|----|------|------|------|---------|
| **Minimap** | | | | |
| 4E-01 | Minimap 组件 | `src/components/editor/Minimap.tsx`（新增） | 3h | 160x120 Canvas，节点显示为 4px 圆点（颜色匹配），边显示为 1px 线段，视口范围矩形 |
| 4E-02 | Minimap 交互 | 同上 | 1.5h | 点击 Minimap 跳转相机，拖拽视口矩形平移相机 |
| 4E-03 | minimap.css | `src/components/editor/minimap.css`（新增） | 0.5h | 右下角定位，半透明背景，圆角 |
| 4E-04 | View 菜单集成 | `src/components/editor/MenuBar.tsx`（修改） | 0.5h | 新增"缩略图"菜单项，checked 状态 |
| **标尺** | | | | |
| 4E-05 | Rulers 组件 | `src/components/editor/Rulers.tsx`（新增） | 3h | 水平+垂直标尺，Canvas 2D 渲染，pt 刻度，自适应间距 |
| 4E-06 | 标尺鼠标指示线 | 同上 | 1h | 鼠标位置在标尺上显示红色指示线 |
| 4E-07 | 标尺与 snapToGrid 联动 | 同上 | 0.5h | 开启网格吸附时标尺高亮吸附间距 |
| **分组** | | | | |
| 4E-08 | FlowGroup 类型定义 | `src/types/graph.ts`（修改） | 0.5h | FlowGroup 接口（id/label/color/collapsed），FlowNode.groupId，FlowGraph.groups |
| 4E-09 | graphSlice 分组 CRUD | `src/store/graphSlice.ts`（修改） | 2h | addGroup/removeGroup/updateGroup mutation |
| 4E-10 | CreateGroupCommand | `src/commands/graphCommands.ts`（修改） | 1h | 选中节点创建组，设置 groupId，undo 时恢复 |
| 4E-11 | UngroupCommand | 同上 | 0.5h | 清除组内节点的 groupId，删除组，undo 恢复 |
| 4E-12 | ToggleGroupCollapseCommand | 同上 | 1.5h | 折叠：隐藏组内节点，显示代表节点，边重定向。展开：恢复。undo/redo 完整支持 |
| 4E-13 | 分组包围盒渲染 | `src/components/FlowGraph3D.tsx`（修改） | 2h | 展开态：组内节点 AABB 半透明包围盒 + 组标签。折叠态：代表节点渲染 |
| 4E-14 | 分组拖拽 | `src/components/FlowNode.tsx`（修改） | 1.5h | 拖拽组内节点时整组移动 |
| 4E-15 | Ctrl+G / Ctrl+Shift+G 快捷键 | `src/hooks/useKeyboardShortcuts.ts`（修改） | 0.5h | 编组和取消编组 |
| **模板** | | | | |
| 4E-16 | 模板 JSON 文件 | `src/templates/microservices.json` 等（新增 4~5 个） | 2h | 每个模板是合法 FlowGraph JSON，节点有合理标签和形状 |
| 4E-17 | templateService | `src/services/templateService.ts`（新增） | 1h | `listTemplates()` 返回模板列表，`loadTemplate(id)` 返回 FlowGraph |
| 4E-18 | TemplateGallery 组件 | `src/components/project/TemplateGallery.tsx`（新增） | 2h | 卡片列表显示模板（名称+描述+节点数+层数），点击选中 |
| 4E-19 | 创建项目对话框集成模板 | `src/components/project/` 中对话框组件（修改） | 1h | 新增"选择模板"步骤，选中模板后创建项目时加载模板数据 |
| **导出增强** | | | | |
| 4E-20 | SVG 导出函数 | `src/utils/exportSVG.ts`（新增） | 3h | 俯视/正视/侧视 3 种视图投影，节点→SVG rect/circle，边→SVG path，保留颜色 |
| 4E-21 | ExportDialog 组件 | `src/components/editor/ExportDialog.tsx`（新增） | 2h | 格式选择（JSON/PNG/PDF/SVG）+ PNG/PDF 分辨率/背景选项 + SVG 视图选项 |
| 4E-22 | MenuBar 导出菜单更新 | `src/components/editor/MenuBar.tsx`（修改） | 0.5h | "导出..."打开 ExportDialog 替代直接导出 |
| **测试** | | | | |
| 4E-23 | 分组 Command 单元测试 | `src/__tests__/commands/groupCommands.test.ts`（新增） | 2h | CreateGroup/Ungroup/ToggleCollapse 的 execute/undo/redo |
| 4E-24 | SVG 导出单元测试 | `src/__tests__/utils/exportSVG.test.ts`（新增） | 1.5h | 3 种视图输出合法 SVG，节点/边正确转换 |
| 4E-25 | templateService 单元测试 | `src/__tests__/services/templateService.test.ts`（新增） | 0.5h | 模板列表、加载、FlowGraph 合法性 |
| 4E-26 | i18n 词条 | `src/i18n/en.json` + `zh.json`（修改） | 0.5h | minimap.\*/ruler.\*/group.\*/template.\*/export.\* |

**交付物**：Minimap + 标尺 + 分组（含折叠/展开）+ 模板系统 + SVG 导出 + 导出对话框，含单元测试。

---

## Phase 4F：保存指示器 + 快捷键面板

**目标**：提升用户对保存状态的感知，提供快捷键参考。

**依赖**：无硬依赖

### 任务列表

| ID | 任务 | 文件 | 预估 | 验收标准 |
|----|------|------|------|---------|
| 4F-01 | appSlice 新增保存状态字段 | `src/store/appSlice.ts`（修改） | 0.5h | 新增 lastSaveTime/lastSaveError/setLastSaveTime/setLastSaveError |
| 4F-02 | 保存指示器 UI | `src/components/editor/MenuBar.tsx`（修改） | 1.5h | 标题右侧显示保存状态（已保存/保存中/未保存/保存失败），颜色区分 |
| 4F-03 | persistenceService 集成 | `src/services/persistenceService.ts`（修改） | 0.5h | 保存成功/失败时调用 setLastSaveTime/setLastSaveError |
| 4F-04 | ShortcutsPanel 组件 | `src/components/editor/ShortcutsPanel.tsx`（新增） | 2h | 模态面板，按分类展示所有快捷键，支持搜索过滤 |
| 4F-05 | Ctrl+/ 注册 | `src/hooks/useKeyboardShortcuts.ts`（修改） | 0.5h | 打开/关闭快捷键面板 |
| 4F-06 | MenuBar 帮助菜单 | `src/components/editor/MenuBar.tsx`（修改） | 0.5h | 新增"帮助"菜单，含"快捷键"菜单项 |
| 4F-07 | i18n 词条 | `src/i18n/en.json` + `zh.json`（修改） | 0.5h | saveStatus.\*/shortcuts.\*/menubar.help |

**交付物**：保存状态指示器 + 快捷键面板 + 帮助菜单。

---

## Phase 4G：平台分享

**目标**：分享到飞书、Notion、Confluence。

**依赖**：Phase 4E（缩略图生成需要 thumbnail.ts）、已有嵌入模式

### 任务列表

| ID | 任务 | 文件 | 预估 | 验收标准 |
|----|------|------|------|---------|
| 4G-01 | `thumbnail.ts` 缩略图生成 | `src/utils/thumbnail.ts`（新增） | 1.5h | 从 Canvas 生成 400x300 缩略图 Data URL，降采样至指定尺寸 |
| 4G-02 | DB V3→V4 迁移 | `src/db/schema.ts`（修改） | 1h | projects 表新增 thumbnail TEXT 字段，DB_VERSION 升至 4 |
| 4G-03 | 保存时自动生成缩略图 | `src/services/persistenceService.ts`（修改） | 0.5h | saveGraph 时调用 generateThumbnail()，写入 projects.thumbnail |
| 4G-04 | ShareDialog 组件 | `src/components/editor/ShareDialog.tsx`（新增） | 3h | 查看链接 + 平台按钮（飞书/Notion/Confluence）+ 嵌入代码 + 宽高配置 |
| 4G-05 | 飞书按钮逻辑 | 同上 | 0.5h | 复制查看链接到剪贴板，Toast 提示"粘贴到飞书即可预览" |
| 4G-06 | Notion 按钮逻辑 | 同上 | 0.5h | 复制 `/embed {url}` 命令到剪贴板，Toast 提示 |
| 4G-07 | Confluence 按钮逻辑 | 同上 | 0.5h | 复制 macro 语法到剪贴板，Toast 提示含"需管理员安装"说明 |
| 4G-08 | MenuBar 集成分享按钮 | `src/components/editor/MenuBar.tsx`（修改） | 0.5h | File 菜单新增"分享..."菜单项，替代当前 EmbedDialog |
| 4G-09 | 项目列表卡片显示缩略图 | `src/components/project/ProjectListPage.tsx`（修改） | 1h | 项目卡片显示 thumbnail（如有），否则显示默认占位图 |
| 4G-10 | oEmbed endpoint 文档 | 无代码 | 1h | 记录 oEmbed API 规格，供后续后端实现参考 |
| 4G-11 | i18n 词条 | `src/i18n/en.json` + `zh.json`（修改） | 0.5h | share.\* 命名空间 |
| **测试** | | | | |
| 4G-12 | thumbnail 单元测试 | `src/__tests__/utils/thumbnail.test.ts`（新增） | 0.5h | mock canvas，验证降采样逻辑 |
| 4G-13 | DB V4 迁移测试 | `src/__tests__/db/schema.test.ts`（修改） | 0.5h | V3→V4 迁移不丢失数据，thumbnail 字段存在 |
| 4G-14 | ShareDialog 单元测试 | `src/__tests__/components/ShareDialog.test.ts`（新增） | 1h | 链接复制、平台按钮点击、Toast 触发 |

**交付物**：ShareDialog 替代 EmbedDialog + 缩略图生成 + DB 迁移 + 项目卡片缩略图 + i18n。

---

## 工作量汇总

| 阶段 | 任务数 | 预估总工时 | 关键交付 |
|------|--------|-----------|---------|
| 4A 基础设施 | 6 | 7h | unitUtils + colorUtils + PtInput |
| 4B ColorPicker | 9 | 12h | 完整颜色选择器 |
| 4C 字体样式 | 14 | 14h | TextStyle + fontService + 3D 渲染 |
| 4D 编辑增强 | 26 | 24h | 右键菜单 + 复制粘贴 + 搜索 + 锁定 + Tooltip |
| 4E 高级功能 | 26 | 33h | Minimap + 标尺 + 分组 + 模板 + 导出 |
| 4F 保存+快捷键 | 7 | 6h | 保存指示器 + 快捷键面板 |
| 4G 平台分享 | 14 | 12h | ShareDialog + 缩略图 + DB 迁移 |
| **总计** | **102** | **~108h** | |

---

## 依赖关系图

```
         ┌──────┐
         │  4A  │ 基础设施（pt + color utils）
         └──┬───┘
            │
    ┌───────┴───────┐
    ▼               ▼
┌──────┐       ┌──────┐
│  4B  │       │  4D  │ ← 可与 4B 并行
│ColorP│       │编辑增│
└──┬───┘       └──┬───┘
   │              │
   ▼              │
┌──────┐          │
│  4C  │ ←依赖4B  │
│字体  │          │
└──┬───┘          │
   │              │
   └──────┬───────┘
          ▼
     ┌──────┐
     │  4E  │ ← 依赖 4A(标尺) + 4D(右键菜单)
     │高级  │
     └──┬───┘
        │
   ┌────┴────┐
   ▼         ▼
┌──────┐  ┌──────┐
│  4F  │  │  4G  │ ← 依赖 4E(缩略图)
│保存  │  │分享  │
└──────┘  └──────┘
```

**推荐并行策略**：
- **第 1 周**：4A + 4D（基础设施和编辑增强并行）
- **第 2 周**：4B + 4D 收尾
- **第 3 周**：4C（字体样式，依赖 4B）
- **第 4 周**：4E（高级功能）
- **第 5 周**：4F + 4G（保存指示器和分享并行）

---

## 质量要求

1. **每个新增工具函数**（unitUtils, colorUtils, fontService, clipboardService, templateService, thumbnail）必须有单元测试，覆盖率 >= 95%
2. **每个新增 Command**（ReverseEdge, CreateGroup, Ungroup, ToggleGroupCollapse, Paste）必须测试 execute/undo/redo
3. **每个新增 UI 组件**（ColorPicker, ContextMenu, SearchBar, Tooltip, Minimap, Rulers, ShortcutsPanel, ShareDialog, ExportDialog, TemplateGallery）必须有基础渲染测试
4. **i18n**：每次新增词条后运行 `npm run i18n:check` 确保 en/zh 一致
5. **无障碍**：新增组件必须支持键盘操作，有 aria-label
6. **TypeScript**：strict 模式，零 any
