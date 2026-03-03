# 组件与模块架构

> 本文档定义 Zedlo 的组件设计规范、模块分层规则和扩展契约。
> 关联文档：[overview.md](./overview.md)（总览）、[data-model.md](./data-model.md)（类型）、[rendering-pipeline.md](./rendering-pipeline.md)（渲染管线）

---

## 1. 模块分层

### 1.1 六层依赖模型

```
┌──────────────────────────────────────────────────────┐
│ L6  components/  App.tsx  main.tsx                    │  React 组件层
├──────────────────────────────────────────────────────┤
│ L5  hooks/  sdk/                                     │  React Hooks / SDK
├──────────────────────────────────────────────────────┤
│ L4  commands/  services/                             │  业务逻辑层
├──────────────────────────────────────────────────────┤
│ L3  store/                                           │  状态管理层
├──────────────────────────────────────────────────────┤
│ L2  layouts/  plugins/  shapes/  db/                  │  算法 / IO 层
├──────────────────────────────────────────────────────┤
│ L1  types/  utils/  i18n/                            │  基础层
└──────────────────────────────────────────────────────┘
```

### 1.2 依赖规则

| 规则 | 说明 |
|------|------|
| **只能向下依赖** | 上层可以导入下层，禁止反向 |
| **同层可互相导入** | 但避免循环 |
| **types/ 是零依赖层** | 只定义接口和类型，不导入任何其他模块 |
| **store/ 不导入 components/** | 状态层不依赖 UI 层 |
| **commands/ 通过 store API 交互** | Command 接收 `FlowStore` 实例，不直接导入 slice |

### 1.3 层间依赖表

```
types/  ← 所有层都可导入
utils/  ← L2~L6 可导入
db/     ← services/ 可导入
layouts/, plugins/ ← store/, commands/, hooks/, components/ 可导入
store/  ← commands/, services/, hooks/, components/ 可导入
commands/ ← hooks/, components/ 可导入
hooks/  ← components/ 可导入
```

**禁止的依赖方向：**
- `store/` → `components/`（状态不依赖 UI）
- `types/` → 任何其他模块（保持零依赖）
- `layouts/` → `store/`（布局是纯函数，输入 FlowGraph，输出 LayoutResult）
- `plugins/` → `store/`（解析器是纯函数，输入字符串，输出 FlowGraph）

---

## 2. 组件设计规范

### 2.1 组合优于继承

Zedlo 不使用类组件继承。所有组件均为函数组件，通过以下方式复用：

| 复用方式 | 适用场景 | 示例 |
|----------|---------|------|
| **Props 组合** | 父组件向子组件注入数据和回调 | `FlowGraph3D` → `FlowNode3D` |
| **Slot 注入** | 布局框架接收 `ReactNode` 插槽 | `EditorLayout({ toolbar, panel, children })` |
| **委托模式** | 根据 key 分发到具体实现 | `ShapeDelegate` 根据 `shape` 字符串分发 |
| **自定义 Hook** | 跨组件共享有状态逻辑 | `useKeyboardShortcuts`, `usePersistence` |

### 2.2 组件分类

| 类别 | 特征 | Store 访问 | 示例 |
|------|------|-----------|------|
| **桥接组件** | 唯一读 store，计算派生数据，分发 props | `useFlowStore` | `FlowGraph3D` |
| **纯展示组件** | 只接收 props，无副作用 | 无 | `FlowNode3D`, `FlowEdge3D`, `LayerPlane`, `NodeLabel` |
| **形状组件** | 渲染特定 3D 几何体 | 无 | `BoxNode`, `SphereNode`, `DiamondNode` 等 |
| **编辑器 UI** | HTML DOM 组件，读 store | `useFlowStore` | `Toolbar`, `PropertiesPanel`, `MenuBar` |
| **页面组件** | 路由入口，组装子组件 | `useFlowStore` | `EditorPage`, `ViewerPage` |
| **基础设施** | 错误边界、通知 | 视情况 | `ErrorBoundary`, `Toast` |

### 2.3 单一桥接原则

3D 场景树中，**只有 `FlowGraph3D` 读取 Zustand store**。所有 3D 子组件（FlowNode3D、FlowEdge3D、LayerPlane、NodeLabel、AlignmentGuides3D）通过 props 接收数据。

**目的：**
- 渲染性能：Zustand selector 集中在一个组件，子组件只在 props 变化时重渲染
- 可测试性：纯 props 组件可以独立测试，不需要 mock store
- 职责清晰：数据获取和展示分离

**例外：** `InstancedNodes` 和 `ResizeHandles` 直接用 `useThree`（R3F 内部状态），不违反此原则——它们不读 Zustand store。

### 2.4 Props 契约规范

**3D 场景组件 Props 模式：**

```typescript
interface FlowNodeProps {
  // 数据 — 只读，来自 store
  node: FlowNodeType;
  position: Vec3;

  // 状态 — 布尔值，由桥接组件计算
  isHovered: boolean;
  isSelected: boolean;
  isPendingEdgeSource?: boolean;
  isDraggable?: boolean;

  // 回调 — 事件冒泡到桥接组件
  onPointerOver: () => void;
  onPointerOut: () => void;
  onClick: (shiftKey: boolean) => void;
  onDragStart?: () => void;
  onDrag?: (newPosition: Vec3) => void;
  onDragEnd?: () => void;
}
```

**规范要点：**

| 约定 | 说明 |
|------|------|
| 数据 props 只读 | 子组件不修改接收的对象 |
| 状态用 `is` 前缀 | `isHovered`, `isSelected`, `isDraggable` |
| 回调用 `on` 前缀 | `onClick`, `onDragStart`, `onPointerOver` |
| 可选回调用 `?` | 不是所有模式都需要拖拽，如 viewer 模式 |
| 回调参数最小化 | `onClick(shiftKey)` 而非 `onClick(event)` — 子组件不暴露实现细节 |

**编辑器 UI 组件 Props 模式（Slot 注入）：**

```typescript
interface EditorLayoutProps {
  toolbar: ReactNode;   // 工具栏插槽
  panel: ReactNode;     // 属性面板插槽
  children: ReactNode;  // 3D 视口插槽
  onSave?: () => void;
}
```

### 2.5 事件冒泡模型

3D 场景中的事件处理遵循**逐层冒泡**模式：

```
用户操作（pointer/click）
    → ShapeComponent（如 BoxNode）：无事件处理
    → FlowNode3D：stopPropagation + 调用 props 回调（onClick/onDrag）
    → FlowGraph3D：回调函数内执行业务逻辑（selectNode/execute(Command)）
    → Store：状态更新
```

每层职责：
- **Shape 组件**：纯渲染，不处理事件
- **FlowNode3D**：事件拦截（`e.stopPropagation()`）、基础交互（拖拽计算）、调用 props 回调
- **FlowGraph3D**：业务决策（根据 `activeTool` 选择行为）、Command 创建与执行

---

## 3. 形状系统

### 3.1 注册模式

形状使用 **string + registry + resolve** 模式，非枚举。`shape` 字段是 `string` 类型（别名 `NodeShape`），新增形状不需要修改类型定义。

```
FlowNode.shape: string  →  resolveShapeComponent(name)  →  ShapeDefinition.component
```

Shape Registry（`src/shapes/index.ts`）维护 `Map<string, ShapeDefinition>` + 有序数组双存储，提供 `registerShape()` / `getShape()` / `resolveShapeComponent()` 等 API。

### 3.2 形状组件模板

所有形状组件遵循统一的 Props 接口和渲染模式：

```typescript
interface ShapeNodeProps {
  color: string;
  emissive?: string;
  emissiveIntensity?: number;
  width: number;
  height: number;
  depth: number;
  isHovered: boolean;
  isSelected: boolean;
}
```

**渲染模式（以 BoxNode 为例）：**

```typescript
export function BoxNode({ color, emissive, emissiveIntensity, width, height, depth, isHovered, isSelected }: BoxNodeProps) {
  const scale = isHovered ? 1.15 : 1;

  return (
    <mesh scale={scale}>
      <boxGeometry args={[width, height, depth]} />
      <meshStandardMaterial
        color={color}
        emissive={emissive ?? color}
        emissiveIntensity={emissiveIntensity ?? (isSelected ? 0.4 : isHovered ? 0.25 : 0.1)}
        roughness={0.4}
        metalness={0.3}
      />
      {isSelected && <Outlines thickness={2} screenspace color="#4a90d9" />}
    </mesh>
  );
}
```

**必须遵守的约定：**

| 约定 | 说明 |
|------|------|
| 统一 Props 接口 | 所有形状接收 `ShapeNodeProps`（字段可多不可少） |
| hover 缩放 `1.15` | `isHovered ? 1.15 : 1` |
| 选中高亮 `Outlines` | `isSelected && <Outlines thickness={2} screenspace color="#4a90d9" />` |
| emissive 三档 | 默认 0.1、hover 0.25、selected 0.4 |
| 返回 `<mesh>` 根节点 | 或 `<group>` 包裹多个 mesh（如 DiamondNode） |
| 无副作用 | 不使用 `useEffect`、不读 store、不发网络请求 |

### 3.3 ShapeDelegate 分发

```typescript
function ShapeDelegate({ shape, ...rest }: { shape: string } & ShapeNodeProps) {
  const C = resolveShapeComponent(shape);
  return <C {...rest} />;
}
```

`resolveShapeComponent()` 未找到形状时自动回退到默认形状（box）— 未知形状名不会崩溃。

### 3.4 双渲染路径

为了性能优化，FlowGraph3D 将节点分为两组：

| 路径 | 条件 | 渲染方式 | 组件 |
|------|------|---------|------|
| **InstancedMesh** | `INSTANCED_SHAPES` 包含且未选中 | 相同形状共享一个 InstancedMesh | `InstancedNodes` |
| **Individual** | 不在白名单 或 已选中 | 每个节点独立渲染 | `FlowNode3D` → `ShapeDelegate` |

`INSTANCED_SHAPES = getInstancedShapeNames()`：动态从 registry 计算，包含所有声明了 `instanced` 字段的形状（当前：box, sphere, cylinder, cone）。

选中的节点移回 Individual 路径以支持 `Outlines` 选中效果。

### 3.5 新增形状清单

添加新形状只需 **2 个新文件 + 1 行注册代码 + i18n 数据**：

| 步骤 | 文件 | 说明 |
|------|------|------|
| 1 | 新建 `src/components/shapes/XxxNode.tsx` | 实现 `ShapeNodeProps` 接口的渲染组件 |
| 2 | 新建 `src/shapes/xxxShape.tsx` | 定义 `ShapeDefinition`（icon + 可选 instanced config） |
| 3 | 编辑 `src/shapes/index.ts` | +2 行：import + `registerShape(xxxShape)` |
| 4 | 编辑 `src/i18n/en.json` + `zh.json` | 各 +1 行翻译 |

无需修改 FlowNode、InstancedNodes、ShapePanel、PropertiesPanel 等消费端。

---

## 4. 扩展契约

Zedlo 有三套 registry 系统，设计各异：

### 4.1 Plugin Registry（导入插件）

```typescript
// 数据结构：Array（有序）
const registry: PluginParser[] = [];

// 注册
registerPlugin(plugin: PluginParser): void

// 查询
detectPlugin(content: string): PluginParser | undefined  // 顺序遍历 detect()
getPluginByName(name: string): PluginParser | undefined   // 顺序遍历 name 匹配
```

**接口：**

```typescript
interface PluginParser {
  name: string;                       // 插件名称
  extensions: string[];               // 支持的文件扩展名
  detect(content: string): boolean;   // 内容检测
  parse(content: string): FlowGraph;  // 解析为 FlowGraph
}
```

**设计特点：**
- **Array + 顺序检测** — `detectPlugin` 按注册顺序调用 `detect()`，第一个返回 true 的胜出
- **注册顺序重要** — JSON 检测更精确，应先注册以优先匹配
- **纯函数** — 不依赖 store 或外部状态
- 当前 5 个内置插件：JSON、Mermaid、DrawIO、PlantUML、DOT

### 4.2 Layout Registry（布局算法）

```typescript
// 数据结构：Map<string, LayoutAlgorithm>（O(1) 查找）
const registry = new Map<string, LayoutAlgorithm>();

// 注册
registerLayout(algo: LayoutAlgorithm): void

// 查询
getLayout(name: string): LayoutAlgorithm | undefined  // Map.get
listLayouts(): string[]                                // 所有名称
```

**接口：**

```typescript
interface LayoutAlgorithm {
  name: string;                             // 算法名（registry key）
  compute(graph: FlowGraph): LayoutResult;  // 输入图 → 输出坐标
}
```

**设计特点：**
- **Map + 名称查找** — 按 name 精确匹配，O(1) 复杂度
- **纯函数** — `compute()` 输入 FlowGraph 输出 LayoutResult，不依赖 store
- 当前 3 个内置布局：Precomputed、Hierarchical、ForceDirected

### 4.3 Shape Registry（形状）

```typescript
// 数据结构：Map<string, ShapeDefinition>（O(1) 查找）+ Array（有序列表）
const shapeMap = new Map<string, ShapeDefinition>();
const shapeList: ShapeDefinition[] = [];

// 注册
registerShape(shape: ShapeDefinition): void

// 查询
getShape(name: string): ShapeDefinition | undefined   // Map.get
getDefaultShape(): ShapeDefinition                     // 第一个注册的
listShapes(): string[]                                 // 所有名称（按注册顺序）
listShapeDefinitions(): readonly ShapeDefinition[]     // 所有定义
getInstancedShapeNames(): Set<string>                  // 支持 InstancedMesh 的形状
resolveShapeComponent(name: string): ComponentType     // 未找到则回退默认
```

**接口：**

```typescript
interface ShapeDefinition {
  name: string;                        // 形状名（registry key）
  component: ComponentType<ShapeNodeProps>;  // 3D 渲染组件
  icon: ComponentType;                 // SVG 图标（ShapePanel 用）
  instanced?: InstancedShapeConfig;    // 可选，声明是否支持 InstancedMesh
}

interface InstancedShapeConfig {
  geometry: ComponentType<{ lod: LODLevel }>;  // 实例化几何体（带 LOD）
  material: { roughness: number; metalness: number };
  computeScale: (w, h, d, interactionScale) => [number, number, number];
}
```

**设计特点：**
- **Map + Array 双存储** — Map 提供 O(1) 查找，Array 保持注册顺序（影响 ShapePanel 显示）
- **重复注册覆盖但保持原顺序** — 方便外部覆盖内置形状
- **instanced 可选声明** — 有 `instanced` 字段的形状走 InstancedMesh 批量渲染，没有的走独立渲染
- 当前 8 个内置形状：box、sphere、cylinder、diamond、cone、torus、rounded-box、capsule

### 4.4 Command 系统（undo/redo）

```typescript
interface Command {
  readonly type: string;
  execute(): void;
  undo(): void;
  merge?(prev: Command): Command | null;
}
```

**设计特点：**
- **不是 registry** — Command 在使用处直接 `new`，不需要注册
- **Store 注入** — 每个 Command 通过构造函数接收 `store: FlowStore`
- **merge** — 可选的合并方法，用于优化连续同类操作（如连续拖拽只保留首尾位置）
- **CompoundCommand** — 复合容器，将多个 Command 打包为原子操作

**execute vs record：**

```typescript
// execute：立即执行 + 入栈（如按钮点击创建节点）
store.getState().execute(new AddNodeCommand(store, node, pos));

// record：只入栈不执行（如拖拽结束，位置已通过 setNodePosition 实时更新）
store.getState().record(new MoveNodeCommand(store, nodeId, from, to));
```

**当前 15 个 Command 类：**

| 文件 | Command | 说明 |
|------|---------|------|
| `graphCommands.ts` | AddNodeCommand | 添加节点 |
| | RemoveNodeCommand | 删除节点（级联删除关联边） |
| | UpdateNodeCommand | 更新节点属性 |
| | AddEdgeCommand | 添加边 |
| | RemoveEdgeCommand | 删除边 |
| | UpdateEdgeCommand | 更新边属性 |
| | AddLayerCommand | 添加层 |
| | RemoveLayerCommand | 删除层（级联删除层上节点和关联边） |
| | UpdateLayerCommand | 更新层属性 |
| `layoutCommands.ts` | MoveNodeCommand | 移动节点（含 merge） |
| | MoveLayerCommand | 移动层 |
| | RelayoutCommand | 重新布局 |
| `resizeCommand.ts` | ResizeNodeCommand | 调整节点大小 |
| `compoundCommand.ts` | CompoundCommand | 复合命令容器 |
| `versionCommands.ts` | RestoreVersionCommand | 恢复版本快照 |

### 4.5 扩展点对比

| 维度 | Plugin | Layout | Shape | Command |
|------|--------|--------|-------|---------|
| 数据结构 | `Array` | `Map` | `Map` + `Array` | 无 registry |
| 查找方式 | 顺序遍历 detect() | 名称精确匹配 | 名称精确匹配 | 直接实例化 |
| 是否有状态 | 无 | 无 | 无 | 有（持有 store 引用） |
| 纯函数 | 是 | 是 | 是 | 否 |
| 注册顺序 | 重要（detect 优先级） | 不重要 | 重要（面板显示顺序） | N/A |
| 新增方式 | 实现接口 + registerPlugin() | 实现接口 + registerLayout() | 实现接口 + registerShape() | 实现接口 + new |

---

## 5. Store 与数据流

### 5.1 Store 架构

采用 Zustand v5 vanilla store + React Context 模式，支持多实例隔离：

```
createFlowStore() ← 工厂函数，创建独立 store 实例
    │
    ▼
FlowStoreProvider ← React Context 注入
    │
    ├── useFlowStore(selector) ← 响应式读取（组件渲染内）
    └── useFlowStoreApi()      ← store API（回调/副作用内）
```

**8 个 Slice 的职责划分：**

| Slice | 职责 | 被谁读取 | 被谁写入 |
|-------|------|---------|---------|
| `graphSlice` | 图数据（nodes/edges/layers） | FlowGraph3D, PropertiesPanel | Commands, 导入 |
| `layoutSlice` | 坐标（nodePositions/manualOverrides/positionVersion） | FlowGraph3D, PropertiesPanel | Commands, 拖拽 |
| `selectionSlice` | 选中/悬停状态 | FlowGraph3D, PropertiesPanel | 点击/框选 |
| `cameraSlice` | 相机位置/FOV | SpaceCanvas | OrbitControls, 重置 |
| `uiSlice` | 工具/面板/网格吸附 | Toolbar, FlowGraph3D | 工具栏按钮 |
| `appSlice` | 应用视图模式 | EditorPage/ViewerPage | 路由 |
| `toastSlice` | 通知消息 | Toast | 任意操作 |
| `historySlice` | undo/redo 栈 | Toolbar（canUndo/canRedo） | Commands |

### 5.2 Selector 使用规范

```typescript
// 正确：每个 selector 只选取需要的最小数据
const nodes = useFlowStore((s) => s.nodes);
const edges = useFlowStore((s) => s.edges);

// 错误：选取整个 state（任何字段变化都触发重渲染）
const state = useFlowStore((s) => s);
```

**回调中访问 store：**

```typescript
const storeApi = useFlowStoreApi();

const handleClick = useCallback(() => {
  // 回调中用 storeApi.getState() 获取最新值
  const s = storeApi.getState();
  s.execute(new AddNodeCommand(storeApi, node, pos));
}, [storeApi, node, pos]);
```

不要在回调中用 `useFlowStore`（它是 React hook，不能在回调中调用）。

### 5.3 数据流方向

**单向数据流：**

```
用户操作 → Command → store.setState → selector 触发 → 组件重渲染
```

**拖拽的特殊路径（延迟 Command）：**

```
pointerdown → setDragging(true)
pointermove → setNodePosition(id, pos)  ← 实时更新，不产生 Command
pointerup   → record(MoveNodeCommand)   ← 拖拽结束，记录 Command
             → setDragging(false)
```

这避免了拖拽过程中每帧创建一个 Command，只保留首尾位置。

---

## 6. 错误处理

### 6.1 三级错误处理

| 级别 | 机制 | 适用场景 | 用户感知 |
|------|------|---------|---------|
| **致命** | `ErrorBoundary` | 渲染崩溃、未捕获异常 | 替换为错误页面 + 重试按钮 |
| **可恢复** | `Toast` | 导入失败、保存失败、格式错误 | 弹出通知，操作中断但应用可用 |
| **静默** | 代码内 `try/catch` + console | 文字渲染降级、非关键功能失败 | 用户不感知 |

### 6.2 ErrorBoundary 用法

```tsx
// 应用级 — 捕获整个应用的渲染错误
<ErrorBoundary variant="app">
  <FlowStoreProvider store={appStore}>
    <App />
  </FlowStoreProvider>
</ErrorBoundary>
```

`variant="app"` 显示重载按钮；子组件级的 ErrorBoundary 可以更细粒度地隔离错误。

### 6.3 Toast 通知

```typescript
storeApi.getState().addToast({
  type: 'error',           // 'success' | 'error' | 'info'
  message: t('import.failed'),
  duration: 5000,
});
```

---

## 7. 测试架构

### 7.1 测试分层

| 层 | 工具 | 目标 |
|----|------|------|
| **Store slices** | Vitest + `createStore` | 每个 slice 的 mutation 和 selector |
| **Commands** | Vitest + 独立 store 实例 | execute/undo/merge 正确性 |
| **Layouts / Plugins** | Vitest | 纯函数输入输出 |
| **Hooks** | Vitest + `renderHook` | 副作用和状态变化 |
| **Components** | Vitest + `@testing-library/react` | 渲染输出和事件响应 |
| **E2E** | Playwright | 关键用户流程 |

### 7.2 Store 测试模式

Store slice 测试直接用 `createStore` 创建独立实例，不依赖 React Context：

```typescript
import { createStore } from 'zustand/vanilla';
import { createGraphSlice } from '../store/graphSlice';

test('addNode', () => {
  const store = createStore(createGraphSlice);
  store.getState().addNode({ id: 'n1', label: 'Test', layerId: 'l1', shape: 'box', color: '#fff' });
  expect(store.getState().nodes).toHaveLength(1);
});
```

### 7.3 Command 测试模式

Command 测试创建完整 store 实例，验证 execute/undo 对称性：

```typescript
const store = createFlowStore();
store.getState().loadGraph(testGraph);

const cmd = new AddNodeCommand(store, newNode, position);
cmd.execute();
expect(store.getState().nodes).toContainEqual(newNode);

cmd.undo();
expect(store.getState().nodes).not.toContainEqual(newNode);
```

### 7.4 组件 Mock 模式

3D 组件测试通常需要 mock R3F：

```typescript
vi.mock('@react-three/fiber', () => ({
  Canvas: ({ children }) => <div>{children}</div>,
  useThree: () => ({ camera: {}, gl: { domElement: document.createElement('canvas') } }),
  useFrame: () => {},
}));
```

编辑器 UI 组件测试 mock `useFlowStore`：

```typescript
vi.mock('../../store', () => ({
  useFlowStore: (selector) => selector(mockState),
  useFlowStoreApi: () => mockStoreApi,
}));
```

### 7.5 纯函数提取

复杂 hook 的核心逻辑提取为纯函数，便于独立测试：

```typescript
// useKeyboardShortcuts.ts
export function handleKeyDown(e: KeyboardEvent, state: StoreState, storeApi: FlowStore): void {
  // 纯逻辑，可独立测试
}

export function useKeyboardShortcuts() {
  const storeApi = useFlowStoreApi();
  useEffect(() => {
    const handler = (e: KeyboardEvent) => handleKeyDown(e, storeApi.getState(), storeApi);
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [storeApi]);
}
```

测试时直接调用 `handleKeyDown(mockEvent, mockState, mockStore)` 验证行为。
