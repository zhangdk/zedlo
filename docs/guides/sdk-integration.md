# SDK 集成指南

> 本指南面向第三方开发者，介绍如何将 Zedlo 3D 流程图查看器嵌入到你的 React 应用中。

---

## 概述

Zedlo SDK 提供 `<ZedloViewer>` React 组件，接收 FlowGraph 数据并渲染交互式 3D 流程图。用户可以旋转、缩放、平移场景，点击节点触发回调。支持同一页面多个独立实例。

---

## 安装

```bash
npm install @zedlo/sdk
```

### Peer Dependencies

SDK 不打包以下依赖，需要你的项目自行安装：

```bash
npm install react react-dom three @react-three/fiber @react-three/drei zustand i18next react-i18next
```

| 依赖 | 最低版本 |
|------|---------|
| react | ^18.0.0 |
| react-dom | ^18.0.0 |
| three | ^0.160.0 |
| @react-three/fiber | ^8.0.0 |
| @react-three/drei | ^9.0.0 |
| zustand | ^4.0.0 |
| i18next | ^23.0.0 |
| react-i18next | ^13.0.0 |

---

## 快速上手

```tsx
import { ZedloViewer } from '@zedlo/sdk';
import type { FlowGraph } from '@zedlo/sdk';

const myGraph: FlowGraph = {
  schemaVersion: 1,
  layers: [
    { id: 'layer-1', label: '服务层', zIndex: 0, color: '#4A90D9', opacity: 0.15 },
  ],
  nodes: [
    { id: 'n1', label: 'API Gateway', shape: 'box', layerId: 'layer-1' },
    { id: 'n2', label: 'User Service', shape: 'cylinder', layerId: 'layer-1' },
    { id: 'n3', label: 'Auth Service', shape: 'sphere', layerId: 'layer-1' },
  ],
  edges: [
    { id: 'e1', source: 'n1', target: 'n2', label: 'REST' },
    { id: 'e2', source: 'n1', target: 'n3', label: 'gRPC' },
  ],
};

function App() {
  return (
    <ZedloViewer
      graph={myGraph}
      width="800px"
      height="600px"
      onNodeClick={(id, label) => console.log('Clicked:', id, label)}
      onReady={() => console.log('3D scene ready')}
    />
  );
}
```

---

## API 参考

### `<ZedloViewer>` Props

| Prop | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `graph` | `FlowGraph` | **必填** | 要渲染的流程图数据 |
| `width` | `string \| number` | `'100%'` | 容器宽度 |
| `height` | `string \| number` | `'100%'` | 容器高度 |
| `backgroundColor` | `string` | `'#0f172a'` | 场景背景色 |
| `layout` | `string` | `'hierarchical'` | 布局算法名称 |
| `cameraPosition` | `Vec3` | 自动 | 初始相机位置 `{ x, y, z }` |
| `cameraTarget` | `Vec3` | 自动 | 相机看向的目标点 `{ x, y, z }` |
| `fov` | `number` | `50` | 视场角（度） |
| `showGrid` | `boolean` | `true` | 是否显示参考网格 |
| `onNodeClick` | `(nodeId: string, label: string) => void` | — | 节点点击回调 |
| `onReady` | `() => void` | — | 场景加载完成回调 |

### 内置布局算法

| `layout` 值 | 算法 | 说明 |
|-------------|------|------|
| `'hierarchical'` | 层次布局 | 按 Layer 分层，同层均匀排列（默认） |
| `'force-directed'` | 力导向布局 | 节点相互排斥，有边相互吸引 |

---

## 多实例支持

每个 `<ZedloViewer>` 拥有独立的 store 实例，同一页面可渲染多个 Viewer：

```tsx
<ZedloViewer graph={graphA} width="400px" height="300px" />
<ZedloViewer graph={graphB} width="400px" height="300px" />
```

两个实例的 graph、camera、selection 状态完全隔离。

### 高级：底层 Store API

SDK 还导出底层 store 工具供高级用法：

| 导出 | 说明 |
|------|------|
| `createFlowStore()` | 创建独立 store 实例 |
| `FlowStoreProvider` | React Context Provider |
| `useFlowStore(selector)` | 组件内读取 store 状态 |
| `useFlowStoreApi()` | 获取 store API（getState/setState/subscribe） |

---

## FlowGraph 数据格式

完整的 JSON Schema 定义见 [flowgraph-schema.json](../api/flowgraph-schema.json)。

### 核心结构

```typescript
interface FlowGraph {
  schemaVersion: number;        // 当前为 1
  layers: Layer[];               // 至少 1 个层
  nodes: FlowNode[];             // 节点列表
  edges: FlowEdge[];             // 边列表
  metadata?: GraphMetadata;      // 可选元数据
}
```

### Layer（层）

```typescript
interface Layer {
  id: string;                    // 唯一 ID
  label: string;                 // 显示名称
  zIndex: number;                // 层序（小 → 下，大 → 上）
  color?: string;                // 平面颜色（hex）
  opacity?: number;              // 透明度 0~1，默认 0.15
  visible?: boolean;             // 是否可见，默认 true
  locked?: boolean;              // 是否锁定，默认 false
}
```

### FlowNode（节点）

```typescript
interface FlowNode {
  id: string;                    // 唯一 ID
  label: string;                 // 显示标签
  shape: string;                 // 形状名称（见下表）
  layerId: string;               // 所属层 ID
  width?: number;                // 宽度，默认 1
  height?: number;               // 高度，默认 1
  depth?: number;                // 深度，默认 1
  style?: NodeStyle;             // 样式
}

interface NodeStyle {
  color?: string;                // 颜色（hex）
  opacity?: number;              // 透明度 0~1
  emissive?: string;             // 发光色（hex）
  emissiveIntensity?: number;    // 发光强度 0~1
}
```

### 内置形状

| shape 值 | 几何体 | 典型语义 |
|----------|--------|---------|
| `box` | 立方体 | 处理/服务（默认） |
| `sphere` | 球体 | 起止点/外部系统 |
| `cylinder` | 圆柱体 | 数据库/存储 |
| `diamond` | 双锥体 | 判断/分支 |
| `cone` | 锥体 | — |
| `torus` | 圆环体 | — |
| `rounded-box` | 圆角立方体 | — |
| `capsule` | 胶囊体 | — |

### FlowEdge（边）

```typescript
interface FlowEdge {
  id: string;                    // 唯一 ID
  source: string;                // 起点节点 ID
  target: string;                // 终点节点 ID
  label?: string;                // 边标签
  style?: EdgeStyle;             // 样式
}

interface EdgeStyle {
  color?: string;                // 颜色（hex）
  lineStyle?: 'solid' | 'dashed'; // 线型，默认 solid
  lineWidth?: number;            // 线宽，默认 2
}
```

---

## 高级用法

### 自定义相机

```tsx
<ZedloViewer
  graph={myGraph}
  cameraPosition={{ x: 15, y: 10, z: 15 }}
  cameraTarget={{ x: 0, y: 2, z: 0 }}
  fov={60}
/>
```

### 动态切换图数据

`graph` prop 变化时组件会自动重新加载和布局：

```tsx
const [graph, setGraph] = useState(graphA);

<button onClick={() => setGraph(graphB)}>切换到图 B</button>
<ZedloViewer graph={graph} />
```

### 注册自定义布局算法

```typescript
import { registerLayout } from '@zedlo/sdk';
import type { LayoutAlgorithm, LayoutResult, FlowGraph } from '@zedlo/sdk';

const myLayout: LayoutAlgorithm = {
  name: 'my-custom-layout',
  compute(graph: FlowGraph): LayoutResult {
    const nodePositions: Record<string, { x: number; y: number; z: number }> = {};
    const layerPositions: Record<string, number> = {};

    graph.nodes.forEach((node, i) => {
      nodePositions[node.id] = { x: i * 3, y: 0, z: 0 };
    });
    graph.layers.forEach((layer, i) => {
      layerPositions[layer.id] = i * 4;
    });

    return { nodePositions, layerPositions };
  },
};

registerLayout(myLayout);

// 使用
<ZedloViewer graph={myGraph} layout="my-custom-layout" />
```

### 注册自定义导入插件

```typescript
import { registerPlugin } from '@zedlo/sdk';
import type { PluginParser, FlowGraph } from '@zedlo/sdk';

const myPlugin: PluginParser = {
  name: 'my-format',
  detect(input: string): boolean {
    return input.startsWith('MY_FORMAT:');
  },
  parse(input: string): FlowGraph {
    // 解析逻辑，返回 FlowGraph
    return { schemaVersion: 1, layers: [], nodes: [], edges: [] };
  },
};

registerPlugin(myPlugin);
```

---

## SDK 导出清单

### 组件

| 导出 | 说明 |
|------|------|
| `ZedloViewer` | 3D 流程图查看组件 |

### Store 工具

| 导出 | 说明 |
|------|------|
| `createFlowStore` | 创建独立 store 实例 |
| `FlowStoreProvider` | React Context Provider |
| `useFlowStore` | 组件内读取 store 状态 |
| `useFlowStoreApi` | 获取 store API |

### 类型

| 导出 | 说明 |
|------|------|
| `ZedloViewerProps` | 组件 props 类型 |
| `FlowGraph` | 流程图数据 |
| `FlowNode` | 节点 |
| `FlowEdge` | 边 |
| `Layer` | 层 |
| `Vec3` | 三维坐标 `{ x, y, z }` |
| `NodeShape` | 形状名称 |
| `NodeStyle` | 节点样式 |
| `EdgeStyle` | 边样式 |
| `PortDirection` | 连接点方向 |
| `GraphMetadata` | 图元数据 |
| `PluginParser` | 导入插件接口 |
| `LayoutAlgorithm` | 布局算法接口 |
| `LayoutResult` | 布局计算结果 |

### 常量与函数

| 导出 | 说明 |
|------|------|
| `CURRENT_SCHEMA_VERSION` | 当前数据格式版本号 |
| `registerPlugin(parser)` | 注册导入插件 |
| `detectPlugin(input)` | 自动检测输入格式 |
| `getPluginByName(name)` | 按名称获取插件 |
| `registerLayout(algo)` | 注册布局算法 |
| `getLayout(name)` | 按名称获取布局 |
| `listLayouts()` | 列出所有已注册布局 |

---

## 构建 SDK

从源码构建 SDK：

```bash
npm run build:sdk
```

输出到 `dist-sdk/`：

```
dist-sdk/
├── zedlo.mjs         # ESM 格式
├── zedlo.cjs         # CommonJS 格式
├── zedlo.mjs.map     # Source map
├── zedlo.cjs.map
└── types/                # TypeScript 类型声明
    └── sdk/
        └── index.d.ts
```

---

## 限制与注意事项

1. **WebGL 要求**：需要浏览器支持 WebGL 2.0
2. **包体积**：Three.js 约 200KB gzip，建议按需加载（dynamic import）
3. **只读模式**：SDK 组件为只读查看器，不含编辑功能
4. **React 专属**：当前仅支持 React 应用，非 React 应用可使用 iframe 嵌入方式

---

## 相关文档

- [FlowGraph JSON Schema](../api/flowgraph-schema.json) — 完整数据格式定义
- [数据模型文档](../architecture/data-model.md) — 数据模型设计详解
- [插件开发指南](plugin-development.md) — 开发新的导入插件
- [布局算法指南](layout-algorithm.md) — 开发新的布局算法
