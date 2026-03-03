# 架构概览

## 项目定位

Zedlo 是一个 **3D 流程图/架构图编辑与可视化工具**。支持导入已有格式（Mermaid、DrawIO 等），在 3D 空间中编辑和交互式查看。用户不限于开发者和架构师。

### 为什么是 3D

| 维度 | 2D 流程图 | Zedlo 3D |
|------|-----------|-------------|
| 层级表达 | 泳道/颜色暗示 | 逻辑层级 = 空间层级，一眼看到分层结构 |
| 规模容纳 | 30~50 节点即拥挤 | 多一个轴 + 旋转/缩放/透视，同等节点量更稀疏 |
| 探索方式 | "看图" | "进入图"：飞到某层看细节，拉远看全局 |

### 产品方向

- **编辑 -> 展现闭环** — 先把 3D 展现做扎实，再做编辑，但架构从一开始就考虑编辑能力
- **编辑器形态** — 3D 视口 + 侧边栏属性面板 + 工具栏
- **导入导出** — 插件接口，核心只关注抽象设计，具体格式按需扩展
- **分发策略** — 嵌入式插件集成到 Notion、Confluence、飞书等（iframe/embed）
- **VR** — 远期方向，R3F 技术选型天然兼容 `@react-three/xr`

---

## 技术选型

| 技术 | 选择 | 理由 |
|------|------|------|
| 3D 引擎 | React Three Fiber (R3F) + drei | Node/Edge/Layer 天然映射 React 组件；drei 提供 OrbitControls/Text/Billboard 等 |
| 状态管理 | Zustand (slices pattern) | 轻量，支持 store 切片，R3F 场景内外都能用 |
| 构建 | Vite + TypeScript | 快速 HMR，严格类型 |
| 国际化 | i18next + react-i18next | React 生态标准方案，支持 en/zh |
| 数据库 | sql.js (WASM) | 浏览器端 SQLite 持久化，无需后端 |
| 测试 | Vitest + @testing-library/react | 与 Vite 深度集成 |

### 关键依赖版本

```json
{
  "@react-three/fiber": "^9.5.0",
  "@react-three/drei": "^10.7.7",
  "three": "^0.183.1",
  "zustand": "^5.0.11",
  "sql.js": "^1.14.0",
  "react": "^19.2.0"
}
```

---

## 目录结构

```
zedlo/
├── src/
│   ├── components/           # React + R3F 组件
│   │   ├── FlowGraph3D.tsx   # 场景根组件，唯一读 store 的组件
│   │   ├── FlowNode.tsx      # 节点组件（形状代理 + 标签）
│   │   ├── FlowEdge.tsx      # 边组件（贝塞尔曲线 + 标签）
│   │   ├── LayerPlane.tsx    # 层平面组件（半透明 + 半 billboard 标签）
│   │   ├── NodeLabel.tsx     # 节点文字标签（Billboard + 远距离隐藏）
│   │   ├── SpaceCanvas.tsx   # Canvas 容器（相机配置）
│   │   ├── SceneSetup.tsx    # 场景基础设施（灯光、控制器、网格）
│   │   ├── EditorPage.tsx    # 编辑器页面
│   │   ├── ViewerPage.tsx    # 只读查看器页面
│   │   ├── LazyViewer3D.tsx # 两阶段渲染封装（React.lazy）
│   │   ├── BoxSelection.tsx  # 框选组件
│   │   ├── AlignmentGuides.tsx # 对齐辅助线
│   │   ├── ResizeHandles.tsx # 节点调整大小手柄
│   │   ├── InstancedNodes.tsx # InstancedMesh 批量渲染
│   │   ├── ErrorBoundary.tsx # 错误边界
│   │   ├── Toast.tsx         # Toast 通知
│   │   ├── editor/           # 编辑器 UI
│   │   │   ├── EditorLayout.tsx    # 编辑器布局框架
│   │   │   ├── Toolbar.tsx         # 工具栏
│   │   │   ├── PropertiesPanel.tsx # 属性面板
│   │   │   ├── MenuBar.tsx         # 菜单栏（文件/编辑/视图/格式）
│   │   │   ├── ShapePanel.tsx     # 形状面板（拖拽创建节点）
│   │   │   ├── StatusBar.tsx       # 状态栏
│   │   │   ├── EmbedDialog.tsx    # 嵌入/分享对话框
│   │   │   └── VersionHistoryPanel.tsx # 版本历史面板
│   │   ├── import/           # 导入对话框
│   │   │   └── ImportDialog.tsx
│   │   ├── project/          # 项目管理
│   │   │   └── ProjectListPage.tsx
│   │   └── shapes/           # 8 种 3D 形状组件
│   │       ├── BoxNode.tsx / SphereNode.tsx / CylinderNode.tsx
│   │       ├── DiamondNode.tsx / ConeNode.tsx / TorusNode.tsx
│   │       └── RoundedBoxNode.tsx / CapsuleNode.tsx
│   ├── store/                # Zustand 状态管理（Context-based 多实例）
│   │   ├── index.ts          # 统一导出 + 主应用 store 实例
│   │   ├── StoreContext.tsx   # FlowStoreProvider + useFlowStore + useFlowStoreApi
│   │   ├── graphSlice.ts     # 图数据 slice
│   │   ├── layoutSlice.ts    # 布局结果 slice
│   │   ├── selectionSlice.ts # 选择/交互状态 slice
│   │   ├── cameraSlice.ts    # 相机状态 slice
│   │   ├── uiSlice.ts        # UI 状态 slice（工具、面板可见性）
│   │   ├── appSlice.ts       # 应用状态 slice（视图模式）
│   │   ├── toastSlice.ts     # Toast 通知 slice
│   │   └── historySlice.ts   # undo/redo 历史 slice
│   ├── commands/             # Command Pattern（undo/redo）
│   │   ├── graphCommands.ts  # 9 种图编辑命令
│   │   ├── layoutCommands.ts # 布局相关命令
│   │   ├── resizeCommand.ts  # 节点调整大小命令
│   │   ├── compoundCommand.ts # 复合命令
│   │   └── versionCommands.ts # 版本回滚命令
│   ├── types/                # TypeScript 类型定义
│   │   ├── index.ts          # 统一导出
│   │   ├── graph.ts          # FlowGraph / FlowNode / FlowEdge / Layer
│   │   ├── layout.ts         # Vec3 / LayoutResult / LayoutAlgorithm
│   │   ├── scene.ts          # CameraState / SelectionState / SceneConfig
│   │   ├── command.ts        # Command 接口
│   │   └── common.ts         # 通用类型
│   ├── layouts/              # 布局算法 registry
│   │   ├── index.ts          # 注册表 + 内置布局注册
│   │   ├── hierarchicalLayout.ts # 层次布局
│   │   └── forceDirectedLayout.ts # 力导向布局
│   ├── plugins/              # 导入插件 registry
│   │   ├── index.ts          # 注册表 + 自动检测
│   │   ├── jsonPlugin.ts     # JSON 格式
│   │   ├── mermaidPlugin.ts  # Mermaid 格式
│   │   ├── drawioPlugin.ts   # DrawIO XML 格式
│   │   ├── plantumlPlugin.ts # PlantUML 格式
│   │   └── dotPlugin.ts      # Graphviz DOT 格式
│   ├── db/                   # SQLite 数据库层
│   │   ├── index.ts          # 数据库初始化
│   │   ├── schema.ts         # 表结构定义
│   │   └── repositories/     # 数据仓库
│   ├── services/             # 业务逻辑
│   │   └── persistenceService.ts # 持久化服务
│   ├── hooks/                # React hooks
│   │   ├── useKeyboardShortcuts.ts # 快捷键
│   │   ├── usePersistence.ts      # 自动保存
│   │   └── usePostMessage.ts      # iframe 通信
│   ├── sdk/                  # SDK 导出
│   │   ├── index.ts          # SDK 入口
│   │   └── ZedloViewer.tsx # SDK 查看器组件（独立 store）
│   ├── utils/                # 工具函数
│   ├── i18n/                 # 国际化（中/英）
│   ├── mock/                 # 示例数据
│   ├── App.tsx               # 应用路由
│   ├── main.tsx              # React 挂载点 + FlowStoreProvider
│   └── vite-env.d.ts         # Vite + R3F 类型声明
├── docs/                     # 项目文档
├── public/                   # 静态资源（含 sql-wasm.wasm）
├── e2e/                      # E2E 测试 (Playwright)
├── examples/                 # 示例文件
├── CLAUDE.md                 # Claude Code 指引
├── package.json
├── tsconfig.json
├── vite.config.ts
├── vitest.config.ts
├── playwright.config.ts
└── eslint.config.js
```

---

## 核心设计原则

### 1. 数据模型统一

无论导入什么格式（JSON、Mermaid、DrawIO），统一转成内部 `FlowGraph`。这是核心不变量。

```
外部格式 --(PluginParser)--> FlowGraph --(LayoutAlgorithm)--> LayoutResult --> 3D 渲染
```

### 2. 坐标与数据分离

`FlowGraph`（nodes + edges + layers）**不含坐标**。坐标由 `LayoutAlgorithm` 计算，存入独立的 `LayoutResult`。同一份图数据可以用不同布局算法渲染。

三层坐标模型：

```
FlowGraph（纯逻辑数据，无坐标）
    │
    ▼
LayoutResult（布局引擎计算的坐标）
    │
    ▼
EffectivePositions = LayoutResult + manualOverrides（最终渲染坐标）
```

### 3. 渲染桥接

`FlowGraph3D` 是**唯一读取 Zustand store 的组件**。所有子组件（`FlowNode3D`、`FlowEdge3D`、`LayerPlane`）通过 props 接收数据，保持纯净可测试。

### 4. 可扩展性

形状、布局算法、导入导出插件都是 **registry 模式**，可插拔：

- **形状注册** — `shape` 是 string 类型（非枚举），新增形状不需要改类型定义
- **布局注册** — 实现 `LayoutAlgorithm` 接口，调用 `registerLayout()` 注册
- **插件注册** — 实现 `PluginParser` 接口，调用 `registerPlugin()` 注册

### 5. Schema AI 友好

FlowGraph JSON 是 AI 与 3D 场景之间的桥梁。AI 只需要读写结构化的 FlowGraph 数据——字段自描述、有 JSON Schema 定义、有示例数据。坐标与数据分离在此发挥关键作用：AI 只生成逻辑关系，坐标交给布局引擎。

### 6. 嵌入友好

核心渲染能力以组件/iframe 形式嵌入第三方产品。`SpaceCanvas` 是独立的 Canvas 容器，可以灵活嵌入。

### 8. 组件设计规范

详见 [component-architecture.md](./component-architecture.md)：模块六层依赖模型、组件分类与 Props 契约、形状系统、扩展契约对比、Store 数据流、错误处理三级策略、测试架构。

### 7. Command Pattern + undo/redo

已实现完整的撤销/重做系统。15 种 Command 类（含 CompoundCommand 复合容器）覆盖所有编辑操作，`historySlice` 管理 undo/redo 栈（最多 100 条），支持连续同类操作自动合并。

```typescript
export interface Command {
  readonly type: string;
  execute(): void;
  undo(): void;
  merge?(prev: Command): Command | null;
}
```

每个 Command 通过构造函数接收 `store: FlowStore` 参数，不依赖全局 store 单例，支持多实例场景。

---

## 坐标系

- **Y-up**（Three.js 默认）
- `Layer.zIndex` 是逻辑排序，由布局引擎映射为 **Y 坐标**
- Layer 渲染为不同 Y 高度的 **XZ 水平面**
- 默认相机位置：`{ x: 12, y: 8, z: 12 }`，目标：`{ x: 0, y: 5, z: 0 }`，FOV: 50

---

## 数据流

```
┌──────────────────────────────────────────────────────────────┐
│                        用户交互                                │
│  导入文件 / 编辑节点 / 拖拽 / 旋转视角 / 选择 / 悬停          │
└──────────┬───────────────────────────────────────────────────┘
           │
           ▼
┌──────────────────────────────────────────────────────────────┐
│            Zustand Store (8 slices, Context-based)            │
│  ┌─────────────┐  ┌──────────────┐  ┌───────────┐  ┌──────┐ │
│  │ graphSlice   │  │ layoutSlice  │  │ selection │  │camera│ │
│  │ layers       │  │ nodePositions│  │ selected  │  │pos   │ │
│  │ nodes        │  │ layerPositions│ │ hovered   │  │target│ │
│  │ edges        │  │ manualOverrides││ highlighted│ │fov   │ │
│  └─────────────┘  └──────────────┘  └───────────┘  └──────┘ │
│  ┌─────────────┐  ┌──────────────┐  ┌───────────┐  ┌──────┐ │
│  │ uiSlice     │  │ appSlice     │  │ toastSlice│  │history│ │
│  │ activeTool  │  │ appView      │  │ toasts    │  │undo  │ │
│  │ gridSnap    │  │ (editor/     │  │           │  │redo  │ │
│  │ panels      │  │  viewer)     │  │           │  │      │ │
│  └─────────────┘  └──────────────┘  └───────────┘  └──────┘ │
│                                                               │
│  FlowStoreProvider → useFlowStore / useFlowStoreApi           │
│  每个 SDK <ZedloViewer> 拥有独立 store 实例               │
└──────────┬───────────────────────────────────────────────────┘
           │
           ▼
┌──────────────────────────────────────────────────────────────┐
│                    FlowGraph3D (桥接层)                        │
│  唯一读 store 的组件，计算 effectivePositions                  │
└──────────┬───────────────────────────────────────────────────┘
           │ props
           ▼
┌──────────────────────────────────────────────────────────────┐
│                     纯 Props 组件                              │
│  LayerPlane  │  FlowNode3D (ShapeDelegate + NodeLabel)        │
│              │  FlowEdge3D (QuadraticBezierLine + Text)       │
└──────────────────────────────────────────────────────────────┘
           │
           ▼
┌──────────────────────────────────────────────────────────────┐
│                   R3F / Three.js 渲染                          │
│  Canvas → Scene → Meshes → WebGL                              │
└──────────────────────────────────────────────────────────────┘
```
