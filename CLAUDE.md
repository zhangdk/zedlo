# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

全局使用中文回复。

## 项目定位

Zedlo 是一个 3D 流程图/架构图编辑与可视化工具。支持导入已有格式（mermaid、drawio 等），在 3D 空间里编辑和交互式查看。用户不限于开发者和架构师。

2D 流程图满足市场 90% 的需求，但在复杂场景（多层架构、大规模系统）下 2D 展现力不足。3D 流程图是一个市场空白，Zedlo 填补这个空白。

### 为什么是 3D

- **层级物理化** — 2D 用泳道/颜色暗示层次，3D 让逻辑层级变成空间层级，一眼看到分层结构。对复杂架构的认知效率提升最大。
- **规模容纳** — 2D 超过 30~50 节点就拥挤、连线交叉。3D 多一个轴 + 旋转/缩放/透视，同等节点量可以分布得更稀疏、更有结构感。
- **沉浸式探索** — 2D 是"看图"，3D 是"进入图"。飞到某层看细节，拉远看全局。远期结合 VR 进一步放大这个价值。

### 产品方向

- **编辑→展现闭环** — 不是只读查看器。市面上没有 3D 流程图编辑器，编辑能力本身就是产品价值。开发节奏上先把 3D 展现做扎实，再做编辑。
- **编辑器形态** — 参考主流 3D 编辑器模式：3D 视口 + 侧边栏属性面板 + 工具栏。
- **导入导出** — 都走插件接口，核心只关注抽象设计，具体格式按需扩展。
- **协作** — 先单人。
- **分发策略** — 作为嵌入式插件集成到 Notion、Confluence、飞书等产品生态。需要考虑 iframe/embed 集成方式。
- **VR** — 远期方向，不影响当前架构决策，但 3D 技术选型天然兼容。

## 核心概念

### Node（节点）

流程图的原子单元，代表一个事物或步骤。核心属性：

- **shape** — 形状，string 类型（非枚举），通过 registry 注册。2D 流程图用形状区分语义（矩形=处理、菱形=判断、圆柱=存储），3D 里形状是实际的 geometry + material 组合。
- **尺寸** — width / height / depth，三维可调，不由形状决定固定大小。
- **样式** — color、opacity、emissive（3D 特有的发光感）。3D 的光照系统天然提供阴影/高光，不需要像 2D 那样手动模拟。
- MVP 内置形状：box、sphere、cylinder、cone、torus、diamond（双锥体）、rounded-box、capsule。

### Edge（边）

节点之间的有向连接。核心属性：

- **方向** — source → target，是流程图的根本语义。
- **箭头** — 至少 endArrow，让方向可视化。MVP 阶段一种箭头类型。
- **标签** — 边上的文字（如"是/否"分支条件），3D 里用 billboard 文字贴在边中点。
- **线条样式** — solid / dashed、颜色、线宽。
- **路由** — MVP 只用曲线，3D 里曲线最自然（直角折线在旋转视角后观感差）。

### Layer（层）

Zedlo 的核心差异点。2D 流程图里泳道/分组只是背景色矩形，表达力弱。3D 里 Layer 是真实的空间平面，节点"站"在上面，层与层之间有物理距离，边跨层时自然有纵深感。

**Layer 让逻辑层级变成空间层级**——这是 3D 流程图相比 2D 的核心价值。

### 连接点（Port）

2D 里边从矩形左侧出、右侧入。3D 里形状有体积（立方体 6 个面，球体连续表面），port 概念需要适配。MVP 方案：每个形状 6 方向（±X, ±Y, ±Z），自动选最近的锚点。

## 技术选型

| 技术 | 选择 | 理由 |
|------|------|------|
| 3D 引擎 | React Three Fiber (R3F) + drei | Node/Edge/Layer 天然映射 React 组件；drei 提供 OrbitControls/Text/Billboard 等开箱即用；底层 Three.js 需要时可直接调用 |
| 状态管理 | Zustand (slices pattern) | 轻量，支持 store 切片，R3F 场景内外都能用 |
| 数据格式 | Open3DFlow (@open3dflow/core) | 开放标准，跨工具互操作，独立维护 |
| 构建 | Vite + TypeScript | 快速 HMR，严格类型 |
| 国际化 | i18next | React 生态标准方案 |
| VR（远期） | @react-three/xr | R3F 生态内，不需要换引擎 |

**对比过的替代方案：**
- Three.js 原生 — 灵活但命令式，流程图这种"大量同类组件"的场景声明式更合适
- Babylon.js — 更重，React 集成不如 R3F 自然
- A-Frame — VR 优先但 HTML 标签式，不适合复杂 React 应用

**已知性能风险：** R3F 在大规模节点（1000+）下需要特殊处理（InstancedMesh 批量渲染、LOD、视锥裁剪等）。复杂场景是产品核心，这个问题 Phase 2 必须解决。

## 设计原则

1. **数据模型统一** — 无论导入什么格式，统一转成内部 FlowGraph。这是核心不变量。
2. **可扩展性** — 形状、布局算法、导入导出插件都是 registry 模式，可插拔。
3. **编辑→展现闭环** — 先做好 3D 展现，再做编辑，但架构上从一开始就考虑编辑能力。
4. **嵌入友好** — 核心渲染能力要能以组件/iframe 形式嵌入第三方产品。
5. **Schema AI 友好** — FlowGraph JSON 是 AI 与 3D 场景之间的桥梁。AI 不需要理解图形，只需要读写结构化的 FlowGraph 数据。Schema 设计要求：字段自描述、有 JSON Schema 定义、有示例数据。坐标与数据分离在此发挥关键作用——AI 只生成逻辑关系（节点、连接、分层），坐标交给布局引擎。

> 组件设计规范、模块分层规则、扩展契约详见 `docs/architecture/component-architecture.md`。

## 数据库约定

- **禁止物理外键** — 不使用 `FOREIGN KEY` 约束和 `PRAGMA foreign_keys = ON`。所有表间关联通过代码逻辑（逻辑外键）实现。理由：物理外键在写入路径上增加额外检查开销，且 SQLite 的 `ON DELETE CASCADE` 在批量操作时性能差。
- **逻辑外键处理** — 创建子记录前在代码中验证父记录存在；删除父记录时在事务中手动级联删除子记录（先删子表再删父表）。
- **事务保证** — 涉及多表操作（级联删除、跨表写入）必须包在 `BEGIN ... COMMIT` 事务中，失败时 `ROLLBACK`。

## 设计决策

### 坐标与数据分离

FlowGraph（nodes + edges + layers）不含坐标。坐标由 LayoutAlgorithm 计算，存入独立的 LayoutResult。这样同一份图数据可以用不同布局算法渲染。

### 三层坐标模型

```
FlowGraph（纯逻辑，无坐标）
    ↓ LayoutAlgorithm
LayoutResult（自动计算坐标，只读）
    ↓ 用户拖拽覆盖
EffectivePositions（最终渲染坐标 = LayoutResult + manualOverrides）
```

- `layoutSlice.manualOverrides: Record<nodeId, Vec3>` 存用户手动调整的**绝对坐标**
- `getEffectiveNodePositions()` 合并 LayoutResult 和 manualOverrides
- 切换布局算法时应提示用户：重新布局会清除手动调整

### 坐标系

Y-up（Three.js 默认）。Layer.zIndex 是逻辑排序，由布局引擎映射为 Y 坐标。Layer 渲染为不同 Y 高度的 XZ 水平面。

### 形状注册表

形状使用 `registerShape(ShapeDefinition)` 集中注册模式。`shape` 字段是 string，新增形状不需要改类型定义。

每个 `ShapeDefinition` 包含：渲染组件（`component: ComponentType<ShapeNodeProps>`）、SVG 图标（`icon`）、可选的 InstancedMesh 配置（`instanced`）。消费端通过 `resolveShapeComponent(name)` 获取组件，未知形状自动回退到 box。

新增形状只需 2 个新文件（渲染组件 + 形状定义）+ 1 行注册代码 + i18n 数据，无需修改 FlowNode、InstancedNodes、ShapePanel 等消费端。

MVP 默认展示 4 种核心形状：box（处理/默认）、sphere（起止点）、diamond（判断/分支）、cylinder（数据/存储）。其余 4 种（cone、torus、rounded-box、capsule）保留在 registry 中可手动选用。

### 跨层边视觉策略

跨层边（source 和 target 在不同 Layer）的核心视觉问题：边可能被中间层遮挡。解决方案：

- Layer 平面 `depthWrite={false}` + 默认 `opacity: 0.15`，边始终可见
- 跨层边自动渲染为虚线，区分于同层边
- hover 跨层边时，高亮其经过的所有中间 Layer（opacity 提升到 0.3）
- 渲染顺序：Layers → Nodes → Edges

### 文字渲染策略

- **节点标签**：Billboard 模式（始终面向相机），节点正上方 Y 偏移
- **边标签**：Billboard 模式，贝塞尔曲线中点（t=0.5）
- **Layer 标签**：半 billboard（只绕 Y 轴旋转，保持直立），贴在平面边缘
- **中文支持**：drei `<Text>` 组件底层用 troika-three-text（SDF 渲染），无需额外配置
- **远距离优化**：相机距离超过 25 单位时隐藏文字标签，只显示形状

### 渲染桥接

FlowGraph3D 是唯一读取 Zustand store 的组件。所有子组件（FlowNode3D、FlowEdge3D、LayerPlane）通过 props 接收数据，保持纯净可测试。

### Open3DFlow 协议集成

Zedlo 使用 Open3DFlow 作为标准导入/导出格式：

- **协议包**：`@open3dflow/core`（类型定义 + JSON Schema）
- **转换器包**：`@open3dflow/converters`（Zedlo ↔ Open3DFlow 双向转换）
- **内部格式**：FlowGraph 保持不变，转换层在导入/导出边界
- **版本策略**：协议包独立版本号，Zedlo 通过 semver 依赖
- **向后兼容**：`src/types/open3dflow.ts` 和 `src/converters/open3dflow.ts` 保留为 re-export，避免破坏现有代码

### 交互事件互斥（isDragging）

3D 视口中多个交互行为（节点拖拽、框选、层拖拽、Resize、OrbitControls）共享同一个 Canvas，通过 `isDragging` 互斥锁保证同一时刻只有一个行为活跃。

**关键设计：延迟提交模式（Delayed Commit）。** 原生 DOM 事件监听器比 R3F 的 React 事件委托先触发，因此 BoxSelection 在 `pointerdown` 时只记录起点、不设置 `isDragging`，在 `pointermove` 的每一帧检查 `isDragging` 来判断是否有其他交互已占有。只有在无冲突且移动超过阈值后才"提交"框选并设置 `isDragging`。这种基于状态互斥的设计不依赖任何时序假设（如 queueMicrotask/setTimeout）。

修改规则：
- 新增拖拽行为必须在 R3F `onPointerDown` 中同步调用 `setDragging(true)`
- BoxSelection 不在 pointerdown 中设置 isDragging — 这是延迟提交模式的核心
- `isDragging` 必须成对设置（true/false），否则编辑器卡死
- 详见 `docs/architecture/rendering-pipeline.md` 的「交互事件模型」章节

### 编辑器布局

draw.io 风格布局：菜单栏(32px) + 水平工具栏(40px) + 左侧形状面板(200px) + 3D 视口 + 右侧属性面板(280px) + 状态栏(28px)。CSS Grid 控制整体布局，组件：MenuBar / Toolbar / ShapePanel / PropertiesPanel / StatusBar。ShapePanel 通过 HTML5 Drag API 拖拽创建节点，EditorLayout 的 viewport 处理 drop 事件（raycasting 到层 Y 平面）。

### History（撤销/重做）

采用 Command Pattern（`src/types/command.ts` + `src/commands/`），已实现完整 undo/redo 栈。

```typescript
interface Command {
  type: string;
  execute(): void;
  undo(): void;
  merge?(prev: Command): Command | null;
}
```

- 13 种 Command 类覆盖所有编辑操作（增删改节点/边/层、移动、调整大小、重新布局、版本回滚）
- `historySlice` 管理 undo/redo 栈，最多 100 条，支持操作合并
- 每个 Command 通过构造函数接收 `store: FlowStore`，不依赖全局 store

### 嵌入式分发约束

核心约束：Three.js ~200KB gzip、WebGL context 初始化 200~500ms、iframe postMessage 通信。

嵌入模式两阶段渲染：
1. **预览态**：静态缩略图 + "点击查看 3D" 按钮，零 JS 开销
2. **交互态**：点击后异步加载 Three.js，替换为 3D 交互视图

移动端降级为 2D 静态图 + 查看链接。

## MVP 范围

**包含：** 3D 形状集（6~8 种）、节点三维尺寸、节点基础样式（color/opacity/emissive）、边方向箭头、边标签、边线条样式（solid/dashed）、Layer 空间分层、简化版连接点（6 方向自动选择）。

**不含（Phase 2+）：** 容器/嵌套（3D 交互复杂度高，用 Layer 分组够了）、多种边路由算法、自定义 stencil 和形状库、渐变/玻璃等高级材质、多种箭头类型、节点文字排版控制、AI 功能（但 schema 设计确保 AI 友好）。

## 开发命令

- `npm run dev` — Vite dev server (port 5173)
- `npm run build` — `tsc -b` 类型检查 + Vite 打包
- `npm run lint` — ESLint (flat config)
- `npm run preview` — 预览生产构建

## TypeScript 约定

- strict 模式，`noUnusedLocals` + `noUnusedParameters`
- `verbatimModuleSyntax` 开启 — 类型导入必须用 `import type`
- R3F JSX 内置元素（mesh、boxGeometry 等）在 `src/vite-env.d.ts` 通过 ThreeElements 声明

## 性能基线

| 阶段 | 目标 | 帧率 |
|------|------|------|
| MVP | 200 节点 + 300 边 | 60fps（Chrome Desktop） |
| Phase 2 | 1000 节点 + 2000 边（InstancedMesh + LOD） | 30fps |
| 嵌入模式 | 100 节点 + 150 边 | 30fps（移动端降级） |

200 节点覆盖 80% 真实架构图场景（微服务 20~100 服务 + 中间件约 50~200 节点）。

## 状态管理

Zustand slices pattern + React Context，store 由 8 个 slice 组合。通过 `FlowStoreProvider` + `useFlowStore` 注入，支持多实例隔离（SDK 每个 `<ZedloViewer>` 拥有独立 store）。

- **graphSlice** — layers, nodes, edges + 可逆 CRUD mutation（addNode/removeNode/updateNode 等）
- **layoutSlice** — nodePositions, layerPositions, manualOverrides, getEffectiveNodePositions()
- **selectionSlice** — selectedNodeIds, hoveredNodeId, hoveredEdgeId, highlightedLayerIds
- **cameraSlice** — 相机位置、目标、FOV
- **uiSlice** — 当前工具、网格吸附、面板可见性
- **appSlice** — 应用视图模式（editor/viewer）
- **toastSlice** — Toast 通知队列
- **historySlice** — undo/redo 栈（Command Pattern，最多 100 条）

### Store 架构

- `createFlowStore()` — 工厂函数，创建独立 store 实例（`zustand/vanilla` 的 `createStore`）
- `FlowStoreProvider` — React Context Provider，注入 store 实例
- `useFlowStore(selector)` — 组件内读取状态（替代旧的 `useStore`）
- `useFlowStoreApi()` — 获取 store API（`getState`/`setState`/`subscribe`），用于回调和 Command 类
- Command 类通过构造函数接收 `store: FlowStore` 参数，不依赖全局单例

## 扩展点

- **形状**（`src/shapes/`）：registry 模式，实现 ShapeDefinition 接口并 `registerShape()` 注册。
- **布局算法**（`src/layouts/`）：registry 模式，实现 LayoutAlgorithm 接口并注册。
- **导入插件**（`src/plugins/`）：parser registry + 自动检测，实现 PluginParser 接口并注册。
- **i18n**（`src/i18n/`）：i18next，en/zh。
