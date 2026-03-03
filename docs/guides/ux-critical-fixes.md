# UX 关键修复实施指南

> 里程碑：3.4
> 创建日期：2026-02-24
> 关联路线图：`docs/product/roadmap.md` → 里程碑 3.4

本文档是**程序员直接执行的实施指南**，包含根因分析、修改文件清单、代码方案和验收标准。

---

## 总览

2026-02-24 产品体验审视发现 Zedlo 在 3D 交互、编辑流程、导入质量等方面存在 10 项体验差距。按优先级分为三批：

| 优先级 | 任务 | ID | 一句话描述 |
|--------|------|----|-----------|
| **P0** | 节点拖拽深空修复 | 3.4.1 | Raycaster 交点溢出，节点飞入深空 |
| **P0** | 双击 inline 编辑文字 | 3.4.2 | 节点/边标签只能在属性面板改，缺少双击直接编辑 |
| **P0** | 新手引导 | 3.4.3 | 3D 流程图无心智模型，学习曲线陡峭 |
| **P1** | DrawIO 导入层级增强 | 3.4.4 | 泳道/嵌套容器未解析，层级丢失 |
| **P1** | 2D 模式回退 | 3.4.5 | 简单场景被强制进入 3D |
| **P1** | 边创建交互增强 | 3.4.6 | 缺少从节点 port 拖出连线 |
| **P1** | 右键上下文菜单 | 3.4.7 | 高频操作路径过长 |
| **P2** | 导出视角一致性 | 3.4.8 | 截图随相机角度变化，分享不一致 |
| **P2** | 3D Resize 体验优化 | 3.4.9 | 拖拽方向受相机角度影响 |
| **P2** | 嵌入式小尺寸适配 | 3.4.10 | 400~600px iframe 空间不足 |

**执行顺序**：P0 三项先行（3.4.1 → 3.4.2 → 3.4.3），P1 四项可并行，P2 三项最后做。

---

## 任务 3.4.1：节点拖拽深空修复（P0）

### 问题描述

用户拖拽节点时，在特定相机角度下节点会被拖入"深空"——变得极小、极远，几乎无法找回。这是高频操作的严重体验缺陷。

### 根因分析

拖拽使用 `raycaster.ray.intersectPlane()` 计算鼠标射线与拖拽平面的交点。当**相机视线接近与拖拽平面平行**时，交点坐标趋于无穷大。当前代码直接使用该交点作为新坐标，**没有任何边界检查**。

```
用户鼠标移动 → Raycaster 射线 → 与拖拽平面求交 → 交点坐标 → setNodePosition()
                                                     ↑ 此处缺少验证
```

**三个高危场景：**

| 场景 | 原因 |
|------|------|
| 相机低角度俯视（几乎平视） | 射线与水平拖拽平面（Y-up）近乎平行，交点 X/Z 溢出 |
| Shift+拖拽跨层 | 垂直拖拽平面法线 = `camDir.y=0` 后的投影，接近平行时 Y 溢出 |
| 鼠标快速移出画布边界 | 屏幕坐标超出 [-1,1] NDC 范围，raycaster 交点极远 |

**现有缓冲机制为何失效：**

层吸附阈值 `LAYER_SNAP_THRESHOLD = 1.5`（FlowGraph3D.tsx:31），当交点 Y=1000 时 `nearestDist >> 1.5`，吸附逻辑被绕过。

### 修改文件清单

| 文件 | 改动 | 说明 |
|------|------|------|
| `src/components/FlowNode.tsx` | **主改** | 水平拖拽（~L348）和垂直拖拽（~L341）的交点计算后增加钳制 |
| `src/components/InstancedNodes.tsx` | **主改** | 同等拖拽逻辑，与 FlowNode 保持一致（~L220） |
| `src/components/FlowGraph3D.tsx` | **辅改** | `handleDrag` 中增加最终防线校验（~L381） |
| `src/__tests__/` | **新增** | 拖拽边界条件测试 |

### 修复方案

#### 方案 A：坐标钳制（Clamp）— 必须实现

在每次 `intersectPlane` 成功后、更新坐标前，对结果做边界钳制。

**FlowNode.tsx 水平拖拽（~L346-352）：**

```typescript
// 在 raycaster.ray.intersectPlane(horizontalPlane, intersection) 之后：
if (raycaster.ray.intersectPlane(horizontalPlane, intersection)) {
  // === 新增：钳制到合理范围 ===
  const MAX_DRAG_RADIUS = 100; // 世界坐标单位，覆盖最大合理图尺寸
  const dx = intersection.x - dragStart.x;
  const dz = intersection.z - dragStart.z;
  if (dx * dx + dz * dz > MAX_DRAG_RADIUS * MAX_DRAG_RADIUS) {
    // 交点超出合理范围，忽略此帧
    return;
  }
  curX = intersection.x;
  curZ = intersection.z;
}
```

**FlowNode.tsx 垂直拖拽 / Shift+Drag（~L339-344）：**

```typescript
if (moveEvent.shiftKey) {
  if (raycaster.ray.intersectPlane(verticalPlane, intersection)) {
    // === 新增：Y 轴钳制 ===
    const MAX_Y_RANGE = 50; // 覆盖 10+ 层的极端场景
    if (Math.abs(intersection.y - dragStartY) > MAX_Y_RANGE) {
      return;
    }
    curY = intersection.y;
    onDrag?.({ x: curX, y: curY, z: curZ });
  }
}
```

**InstancedNodes.tsx 同步修改**（~L220-231），逻辑完全一致。

#### 方案 B：每帧最大位移限速 — 推荐实现

单帧位移不超过阈值（防止突变）：

```typescript
const MAX_MOVE_PER_FRAME = 2.0; // 世界坐标单位/帧
const newX = intersection.x;
const newZ = intersection.z;
curX += Math.max(-MAX_MOVE_PER_FRAME, Math.min(MAX_MOVE_PER_FRAME, newX - curX));
curZ += Math.max(-MAX_MOVE_PER_FRAME, Math.min(MAX_MOVE_PER_FRAME, newZ - curZ));
```

#### 方案 C：handleDrag 最终防线 — 必须实现

在 `FlowGraph3D.tsx` 的 `handleDrag` 回调中增加全局安全校验，作为最后一道防线：

```typescript
// FlowGraph3D.tsx handleDrag (~L381)
const handleDrag = useCallback((nodeId: string, newPosition: Vec3) => {
  // === 新增：最终防线 ===
  if (Math.abs(newPosition.x) > 200 ||
      Math.abs(newPosition.y) > 100 ||
      Math.abs(newPosition.z) > 200) {
    console.warn('[Zedlo] Drag position out of bounds, ignored:', newPosition);
    return; // 丢弃极端坐标
  }
  // ... 原有逻辑 ...
}, [...]);
```

### 实施顺序

1. 先实现方案 A（钳制）+ 方案 C（最终防线），这两个互为备份
2. 测试确认后再加方案 B（限速），进一步平滑体验
3. 所有常量（`MAX_DRAG_RADIUS`、`MAX_Y_RANGE`、`MAX_MOVE_PER_FRAME`）提取为文件顶部 const，方便后续调参

### 验收标准

- [ ] 将相机调到几乎平视角度（约 5~10 度俯角），拖拽节点 → 节点不会飞出视口
- [ ] Shift+拖拽跨层，快速移动鼠标 → Y 坐标不会超出 ±50 范围
- [ ] 鼠标快速移出画布再移回 → 节点位置保持合理
- [ ] 正常角度（30~60 度俯角）下拖拽体验无退化（不会感到"卡顿"或"被限制"）
- [ ] Ctrl+Z 可撤销拖拽操作（现有功能不受影响）
- [ ] InstancedNodes 和 FlowNode 两条渲染路径行为一致

### 测试要点

```
describe('drag boundary clamp', () => {
  it('水平拖拽：交点超过 MAX_DRAG_RADIUS 时忽略此帧')
  it('垂直拖拽：Y 偏移超过 MAX_Y_RANGE 时忽略此帧')
  it('handleDrag：坐标超过绝对上限时丢弃')
  it('正常范围内拖拽不受影响')
})
```

---

## 任务 3.4.2：节点/边标签双击 inline 编辑（P0）

### 问题描述

2D 流程图工具（draw.io、Mermaid Live Editor）的标配操作：双击节点直接编辑文字。Zedlo 当前只能通过右侧属性面板的 input 修改标签，操作路径过长。

### 根因分析

3D 场景内的文字是 troika-three-text SDF 渲染（drei `<Text>` Billboard 组件），不是 DOM 元素，无法原生输入。需要在 3D 对象位置叠加 HTML 输入层。

### 修改文件清单

| 文件 | 改动 | 说明 |
|------|------|------|
| `src/components/FlowNode.tsx` | **主改** | 双击事件 → 进入编辑态 |
| `src/components/NodeLabel.tsx` | **主改** | 编辑态渲染 `<Html>` overlay 的 input |
| `src/components/FlowEdge.tsx` | **辅改** | 边标签双击编辑（同理） |
| `src/components/FlowGraph3D.tsx` | **辅改** | 管理编辑态 ID（`editingLabelId`） |

### 修复方案

使用 drei `<Html>` 组件在节点 3D 位置叠加一个 DOM input：

```typescript
// NodeLabel.tsx 编辑态示意
import { Html } from '@react-three/drei';

function NodeLabel({ label, isEditing, onEdit, onCommit, position }) {
  if (isEditing) {
    return (
      <Html position={position} center>
        <input
          autoFocus
          defaultValue={label}
          onBlur={(e) => onCommit(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onCommit(e.currentTarget.value);
            if (e.key === 'Escape') onCommit(label); // 取消
          }}
          style={{ /* 匹配 3D 文字的视觉大小 */ }}
        />
      </Html>
    );
  }
  return <Text ...>{label}</Text>;
}
```

**关键设计点：**
- 双击触发：`onDoubleClick` 事件在 FlowNode 的 mesh 上
- 编辑态互斥：同一时刻只有一个标签在编辑（`editingLabelId` 状态）
- 提交方式：Enter 确认、Escape 取消、失焦自动确认
- 走 Command：`UpdateNodeCommand` 保证可撤销
- 拖拽期间不触发（`isDragging` 检查）

### 验收标准

- [ ] 双击节点 → 出现 input 覆盖在节点上方，光标聚焦
- [ ] 输入文字 + Enter → 标签更新，input 消失
- [ ] Escape → 取消编辑，恢复原文字
- [ ] 点击空白区域（失焦）→ 自动确认
- [ ] Ctrl+Z 可撤销编辑
- [ ] 双击边标签同理（边中点位置）
- [ ] 拖拽中双击不触发编辑态

---

## 任务 3.4.3：新手引导 Onboarding（P0）

### 问题描述

3D 流程图是全新品类，用户没有心智模型。需要理解 Layer 概念 + 3D 相机控制 + 跨层边语义，预估 1~2 小时才能高效使用。没有引导流程，用户在"学不会"这个点上流失。

### 修复方案

#### 5 步交互式引导

| 步骤 | 聚焦区域 | 教学内容 |
|------|---------|---------|
| 1 | 3D 视口 | "鼠标右键旋转视角，滚轮缩放" — 自动旋转演示 |
| 2 | Layer 平面 | "这些平面是层（Layer），代表逻辑层级" — 高亮闪烁 Layer |
| 3 | ShapePanel | "从左侧拖入形状到层上创建节点" — 箭头指引 |
| 4 | 两个节点 | "按 E 键，依次点击两个节点连线" — 高亮节点 |
| 5 | PropertiesPanel | "点击节点，在右侧面板编辑属性" — 高亮面板 |

#### 内置示例图

首次打开时提供 "打开示例项目" 按钮，加载一个预置的微服务架构图（3 层、8 节点、10 边），让用户有东西可以交互探索。

### 修改文件清单

| 文件 | 改动 | 说明 |
|------|------|------|
| `src/components/editor/OnboardingOverlay.tsx` | **新建** | 5 步引导 UI（半透明遮罩 + 高亮区域 + 说明文字 + 下一步按钮） |
| `src/components/editor/EditorLayout.tsx` | **辅改** | 首次打开时渲染 OnboardingOverlay |
| `src/store/appSlice.ts` | **辅改** | `hasCompletedOnboarding` 状态（localStorage 持久化） |
| `src/i18n/en.json` + `zh.json` | **辅改** | 引导文案国际化 |
| `public/sample-project.json` 或内嵌 | **新建** | 示例微服务架构图数据 |

### 验收标准

- [ ] 首次打开编辑器 → 自动展示 5 步引导
- [ ] 每步有明确的高亮区域和文字说明
- [ ] 可随时跳过（"跳过引导"按钮）
- [ ] 完成后不再自动展示（localStorage 记录）
- [ ] 菜单中有"重新查看引导"入口
- [ ] 示例图可从项目列表页一键打开
- [ ] 中英文文案完整

---

## 任务 3.4.4：DrawIO 导入层级增强（P1）

### 问题描述

DrawIO 文件导入后所有节点平铺在同一层，没有按 DrawIO 中的泳道、容器、分组结构映射为 Zedlo 的 Layer。对比 Mermaid 的 subgraph → Layer 映射效果显著更好。

### 根因分析

当前 `drawioPlugin.ts` 的容器检测逻辑（L155-181）：

```
扫描所有 mxCell → 如果某 cell 被其他 cell 作为 parent 引用 → 认为是容器 → 创建 Layer
```

**遗漏的 DrawIO 容器类型：**

| DrawIO 结构 | XML 特征 | 当前是否检测 |
|-------------|----------|-------------|
| Group（分组） | `style` 含 `group` | 部分检测（仅通过 parent 引用） |
| Swimlane（泳道） | `style` 含 `swimlane` | **未检测** |
| Container（容器） | `container="1"` 属性 | **未检测** |
| 嵌套容器 | 多级 parent chain（A→B→C→Node） | **仅检测一级 parent** |

**Mermaid 为何做得好：** 使用栈式解析（`subgraphStack`），遇到 `subgraph` 入栈、`end` 出栈，层级关系天然保留。PlantUML 和 DOT 插件也用相同的栈模式。

### 修改文件清单

| 文件 | 改动 | 说明 |
|------|------|------|
| `src/plugins/drawioPlugin.ts` | **主改** | 重写容器检测 + 层级构建逻辑 |
| `src/__tests__/plugins/drawioPlugin.test.ts` | **扩充** | 新增泳道、嵌套容器、container 属性测试 |

### 修复方案

#### 步骤 1：增强容器类型检测（L155-162 区域）

当前只通过 parent 引用推断。需改为**多信号综合判断**：

```typescript
function isContainer(cell: Element): boolean {
  const style = cell.getAttribute('style') || '';
  const container = cell.getAttribute('container');

  // 信号 1：style 字符串包含容器关键字
  if (/swimlane/i.test(style)) return true;
  if (/group/i.test(style)) return true;

  // 信号 2：显式 container 属性
  if (container === '1') return true;

  // 信号 3：被其他 vertex 作为 parent 引用（保留原有逻辑）
  // 这个在外层循环中处理
  return false;
}
```

#### 步骤 2：构建 parent chain 支持多级层级（L165-181 区域）

当前只取直接 parent。改为**向上遍历 parent chain 找到最近的容器祖先**：

```typescript
function findAncestorLayer(
  cellId: string,
  parentMap: Map<string, string>,   // cellId → parentId
  layerMap: Map<string, string>,    // containerId → layerId
): string | null {
  let current = cellId;
  const visited = new Set<string>(); // 防循环
  while (parentMap.has(current) && !visited.has(current)) {
    visited.add(current);
    current = parentMap.get(current)!;
    if (layerMap.has(current)) {
      return layerMap.get(current)!;
    }
  }
  return null;
}
```

#### 步骤 3：层级 zIndex 从嵌套深度推导（新增逻辑）

```typescript
function getDepth(cellId: string, parentMap: Map<string, string>): number {
  let depth = 0;
  let current = cellId;
  const visited = new Set<string>();
  while (parentMap.has(current) && !visited.has(current)) {
    visited.add(current);
    current = parentMap.get(current)!;
    if (current !== '0' && current !== '1') depth++;
  }
  return depth;
}
```

#### 步骤 4：泳道特殊处理

Pool 是最外层容器，Lane 是实际的层。规则：**如果自身是 pool 且有 swimlane 子节点，则跳过 pool（让子 swimlane 作为 Layer）**，避免创建过多空层。

### 验收标准

- [ ] 包含 `style="swimlane;..."` 的 DrawIO 文件导入后，泳道映射为独立 Layer
- [ ] 包含 `container="1"` 的容器映射为 Layer
- [ ] 三级嵌套（A→B→C→Node）导入后，A/B/C 映射为 3 个 Layer 且 zIndex 递增
- [ ] Pool+Swimlane 结构只创建 Swimlane 层，不创建多余的 Pool 层
- [ ] 无容器结构的简单 DrawIO 文件导入行为不变（回归测试）
- [ ] 原有 15+ 形状映射不受影响

---

## 任务 3.4.5：2D 视图模式（P1）

### 问题描述

用户可能只需要画一个简单流程图，但被强制进入 3D 环境。对比 Figma（2D 为主，3D 可选增强），Zedlo 没有提供纯 2D 工作模式。

此任务范围已扩展为完整的 2D 视图模式支持，不仅是相机锁定，还包括形状扁平化、端口过滤、边渲染适配等。

### 详细文档

- **需求规格**：`docs/product/features/view-mode-2d.md`（10 个用户故事 VM-01~VM-10）
- **实施指南**：`docs/guides/2d-mode-implementation.md`（5 Phase 分步实施、修改文件清单、代码示例）

### 技术方案摘要

**方案**：R3F 内 2D 适配（非独立 2D 渲染器），混合策略：
- 5 个形状（box、sphere、cylinder、rounded-box、capsule）直接压扁 height=0.01
- 3 个形状（diamond、cone、torus）需要独立 2D 组件（俯视投影语义错误）

**已有基础设施**：viewMode 状态、正交相机、俯视锁定、is2D prop 传递、Y 轴 resize 隐藏 — 均已实现。

**需要新增**：
- `ShapeDefinition.component2D` + `ShapeDefinition.instanced2D` 可选字段
- `resolveShapeComponent2D()` + `getInstancedShapeNames2D()` Registry 函数
- 3 个 2D 形状组件：`DiamondNode2D`、`ConeNode2D`、`TorusNode2D`
- 渲染管线 18 个文件适配

### 验收标准

- [ ] 8 种内置形状在 2D 模式下各有正确的扁平视觉呈现
- [ ] 2D 模式：俯视正交相机，不可旋转，只能平移和缩放
- [ ] 2D 模式：节点只能在 XZ 平面移动，无跨层拖拽
- [ ] 2D 模式：端口只显示 4 方向（+-X, +-Z），隐藏 +-Y
- [ ] 2D 模式：边扁平化，箭头可见且方向正确
- [ ] 2D 模式：Layer 叠合为同一平面，用颜色区分
- [ ] 2D 模式：SelectionWireframe 简化为 2D 边框
- [ ] 切换 2D/3D 后数据模型不丢失（height 等字段保留）
- [ ] 无白屏、无控制台报错
- [ ] 所有现有测试通过

---

## 任务 3.4.6：边创建交互增强（P1）

### 问题描述

当前创建边需要：切换到 Add Edge 工具（E 键）→ 点击源节点 → 点击目标节点。2D 工具标配操作是：hover 节点时出现连接点 → 从连接点拖出线 → 拖到目标节点松开。

### 修复方案

在 Select 工具模式下，hover 节点时显示 6 方向 port 小球（±X/±Y/±Z）。从 port 拖出即开始创建边，无需切换工具。

### 修改文件清单

| 文件 | 改动 | 说明 |
|------|------|------|
| `src/components/FlowNode.tsx` | **主改** | hover 时渲染 port 指示器 + port 拖拽事件 |
| `src/components/FlowGraph3D.tsx` | **辅改** | 管理 port-drag 状态和边预览线 |
| `src/components/FlowEdge.tsx` | **辅改** | 边预览线渲染（复用已有逻辑） |

### 验收标准

- [ ] Select 工具下 hover 节点 → 显示 6 个 port 小球
- [ ] 从 port 拖出 → 显示预览线跟随鼠标
- [ ] 拖到目标节点松开 → 创建边
- [ ] 拖到空白区域松开 → 取消
- [ ] 原有 E 键工具模式仍然可用（不删除）
- [ ] port 不遮挡节点点击（层级正确）

---

## 任务 3.4.7：右键上下文菜单（P1）

### 问题描述

2D 工具标配操作：右键节点 → 复制/删除/改形状/改颜色。Zedlo 当前没有右键菜单，所有操作分散在工具栏和属性面板。

### 注意

此任务与 Phase 4D (4D-01, 4D-02) 的 ContextMenu 完全重合。实施时直接按 Phase 4D 方案执行，完成后同时标记 3.4.7 和 4D-01/4D-02 为已完成。

详细方案见 `docs/product/features/phase4-enhancements.md` 中 R4-01 需求。

### 验收标准

- [ ] 右键节点 → 菜单：编辑标签 / 复制 / 删除 / 改形状 / 改颜色
- [ ] 右键边 → 菜单：编辑标签 / 反转方向 / 删除 / 改线型
- [ ] 右键层 → 菜单：编辑名称 / 添加节点到此层 / 删除层
- [ ] 右键空白 → 菜单：粘贴 / 添加节点 / 全选 / 重新布局
- [ ] ESC 或点击其他位置关闭菜单
- [ ] 菜单项显示快捷键提示

---

## 任务 3.4.8：导出视角一致性（P2）

### 问题描述

PNG 导出是当前相机视角的截图。分享给别人时，接收者看到的和制作者的"心中所想"可能差异很大。

### 修复方案

导出对话框增加视角选项：

| 选项 | 说明 |
|------|------|
| 当前视角 | 保持现有行为 |
| 俯视图（Top View） | 自动切换到 Top View 截图，类似 2D 俯瞰 |
| 等距视角（Isometric） | 45° 固定角度，3D 感最强 |
| 多视角拼图 | 俯视 + 正视 + 侧视三合一拼图 |

### 修改文件清单

| 文件 | 改动 | 说明 |
|------|------|------|
| `src/components/editor/ExportDialog.tsx` | **新建或扩展** | 导出选项对话框 |
| `src/utils/exportUtils.ts` | **新建** | 视角切换 + 截图 + 拼图逻辑 |

### 验收标准

- [ ] 导出对话框有视角选项（当前/俯视/等距/多视角）
- [ ] 各视角截图正确
- [ ] 多视角拼图排版合理

---

## 任务 3.4.9：3D Resize 体验优化（P2）

### 问题描述

当前 8 角 + 6 面把手在某些视角下，拖拽方向与实际缩放方向不一致。用户从侧面拖角点可能导致意外的深度方向缩放。

### 修复方案

- **视角感知**：根据当前相机方向自动隐藏背面的 resize 把手
- **轴约束提示**：拖拽开始时显示受影响的轴（X/Y/Z 彩色线条）
- **2D 模式下简化**：只显示 4 角 + 4 边（标准 2D resize 模式）

### 修改文件清单

| 文件 | 改动 | 说明 |
|------|------|------|
| `src/components/ResizeHandles.tsx` | **主改** | 视角感知隐藏 + 轴提示 |

### 验收标准

- [ ] 背面把手自动隐藏（相机法线点积检测）
- [ ] 拖拽时显示受影响轴的彩色线条
- [ ] 2D 模式下切换为 4 角 + 4 边

---

## 任务 3.4.10：嵌入式小尺寸适配（P2）

### 问题描述

Notion/Confluence 嵌入 iframe 通常只有 400~600px 宽度。当前编辑器布局（ShapePanel 200px + PropertiesPanel 280px）在小尺寸 iframe 中视口几乎不剩空间。

### 修复方案

嵌入模式（Viewer）的 UI 精简：
- `<768px`：隐藏所有面板，只保留 3D 视口 + 浮动工具按钮
- 浮动按钮：全屏、缩放、重置视角
- 触摸手势：双指缩放、单指平移（已有）

### 修改文件清单

| 文件 | 改动 | 说明 |
|------|------|------|
| `src/components/ViewerPage.tsx` | **主改** | 小尺寸布局适配 |
| `src/components/viewer.css` | **辅改** | 响应式断点样式 |

### 验收标准

- [ ] 400px 宽度 iframe 中 3D 视口占满空间
- [ ] 浮动按钮可操作且不遮挡主要内容
- [ ] 768px 以上恢复正常布局

---

## 通用注意事项

1. **不要改动无关代码** — 只修改本文档列出的文件和区域
2. **保持 strict TypeScript** — 所有新增代码需有类型标注
3. **i18n** — 用户可见文本需国际化（en.json + zh.json）
4. **测试先行** — 建议先写失败测试，再改代码让测试通过
5. **commit 粒度** — 每个 3.4.x 任务独立 commit

---

## 执行检查清单

### 3.4.1 深空拖拽修复（P0）

- [ ] FlowNode.tsx 水平拖拽增加坐标钳制
- [ ] FlowNode.tsx 垂直拖拽增加 Y 范围钳制
- [ ] InstancedNodes.tsx 同步修改
- [ ] FlowGraph3D.tsx handleDrag 增加最终防线
- [ ] 新增单元测试
- [ ] 手动验证：低角度相机 + 快速拖拽不飞出
- [ ] 手动验证：正常操作无退化
- [ ] `npm run test` 全量通过
- [ ] `npm run build` 构建通过

### 3.4.2 双击 inline 编辑（P0）

- [ ] NodeLabel.tsx 增加 `<Html>` overlay 编辑态
- [ ] FlowNode.tsx 双击事件 → 进入编辑态
- [ ] FlowEdge.tsx 边标签双击编辑
- [ ] 走 UpdateNodeCommand 保证可撤销
- [ ] 新增单元测试
- [ ] `npm run test` 全量通过
- [ ] `npm run build` 构建通过

### 3.4.3 新手引导（P0）

- [ ] OnboardingOverlay 组件（5 步引导）
- [ ] EditorLayout 首次打开触发
- [ ] appSlice hasCompletedOnboarding 状态
- [ ] 示例项目数据
- [ ] i18n 文案（中/英）
- [ ] 菜单"重新查看引导"入口
- [ ] `npm run test` 全量通过
- [ ] `npm run build` 构建通过

### 3.4.4 DrawIO 层级增强（P1）

- [ ] 新增 isContainer() 函数
- [ ] 实现 parent chain 遍历
- [ ] 实现嵌套深度 → zIndex 映射
- [ ] 实现 Pool/Swimlane 特殊处理
- [ ] 新增测试用例
- [ ] 原有 drawioPlugin 测试全量通过
- [ ] `npm run test` 全量通过
- [ ] `npm run build` 构建通过

### 3.4.5 2D 视图模式（P1）

> 完整检查清单见 `docs/guides/2d-mode-implementation.md` → "执行检查清单"

- [ ] Phase 1：ShapeDefinition 类型扩展 + Registry 函数
- [ ] Phase 2：3 个 2D 形状组件 + 8 个 shapeDefinition 2D 配置
- [ ] Phase 3：渲染管线适配（FlowNode/InstancedNodes/PortHandles/FlowEdge/LayerPlane/NodeLabel/portUtils）
- [ ] Phase 4：PropertiesPanel/StatusBar/ExportDialog/i18n
- [ ] Phase 5：单元测试 + 集成测试 + E2E
- [ ] Playwright 验证：2D 切换无白屏无报错
- [ ] `npm run test` 全量通过
- [ ] `npm run build` 构建通过

### 3.4.6 边创建增强（P1）

- [ ] hover 节点显示 port 指示器
- [ ] port 拖拽创建边
- [ ] 边预览线
- [ ] 原有 E 键工具不受影响
- [ ] `npm run test` 全量通过
- [ ] `npm run build` 构建通过

### 3.4.7 右键菜单（P1）

- [ ] ContextMenu 组件
- [ ] 节点/边/层/空白 4 种菜单
- [ ] 快捷键提示
- [ ] ESC 关闭
- [ ] i18n 文案
- [ ] `npm run test` 全量通过
- [ ] `npm run build` 构建通过

### 3.4.8 导出视角一致性（P2）

- [ ] ExportDialog 视角选项
- [ ] 4 种视角截图
- [ ] 多视角拼图
- [ ] `npm run test` 全量通过
- [ ] `npm run build` 构建通过

### 3.4.9 3D Resize 优化（P2）

- [ ] 视角感知隐藏背面把手
- [ ] 轴约束提示
- [ ] 2D 模式简化
- [ ] `npm run test` 全量通过
- [ ] `npm run build` 构建通过

### 3.4.10 嵌入小尺寸适配（P2）

- [ ] 小尺寸布局精简
- [ ] 浮动工具按钮
- [ ] 响应式断点测试
- [ ] `npm run test` 全量通过
- [ ] `npm run build` 构建通过
