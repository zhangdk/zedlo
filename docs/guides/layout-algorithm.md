# 布局算法开发指南

## 概述

Zedlo 将**图数据与坐标分离**：`FlowGraph` 只包含逻辑关系（节点、边、层），坐标由 `LayoutAlgorithm` 计算并存入 `LayoutResult`。布局算法系统采用 registry 模式，支持注册多种布局算法并在运行时切换。

---

## LayoutAlgorithm 接口

```typescript
// src/types/layout.ts
import type { FlowGraph } from './graph';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface LayoutResult {
  nodePositions: Map<string, Vec3>;   // 节点 ID → 3D 坐标
  layerPositions: Map<string, Vec3>;  // 层 ID → 层平面中心坐标
}

export interface LayoutAlgorithm {
  name: string;                            // 算法名称（registry key）
  compute(graph: FlowGraph): LayoutResult; // 输入图数据，输出坐标
}
```

### 接口说明

| 属性/方法 | 类型 | 说明 |
|-----------|------|------|
| `name` | `string` | 算法唯一名称，用于 registry 查找 |
| `compute` | `(graph: FlowGraph) => LayoutResult` | 核心方法：读取图数据，计算所有节点和层的 3D 坐标 |

### 坐标系约定

- **Y-up** — Three.js 默认坐标系
- Layer 的 `zIndex` 映射为 **Y 轴高度**（值越大，Y 越高）
- Layer 平面在 **XZ 水平面**上
- 节点的 Y 坐标通常与所属层的 Y 坐标一致

```
  Y (上)
  │
  │    Layer zIndex=2 (Y=10)
  │    Layer zIndex=1 (Y=5)
  │    Layer zIndex=0 (Y=0)
  │
  └───── X (右)
       /
      Z (前)
```

---

## 布局注册 API

```typescript
// src/layouts/index.ts
import type { LayoutAlgorithm } from '../types';

const registry = new Map<string, LayoutAlgorithm>();

// 注册布局算法
export function registerLayout(algo: LayoutAlgorithm): void;

// 获取布局算法（按名称）
export function getLayout(name: string): LayoutAlgorithm | undefined;

// 列出所有已注册的布局算法名称
export function listLayouts(): string[];
```

---

## 内置布局：PrecomputedLayout

### 源码

```typescript
// src/layouts/precomputedLayout.ts
import type { FlowGraph, LayoutAlgorithm, LayoutResult, Vec3 } from '../types';

export class PrecomputedLayout implements LayoutAlgorithm {
  name = 'precomputed';

  compute(graph: FlowGraph): LayoutResult {
    const nodePositions = new Map<string, Vec3>();
    const layerPositions = new Map<string, Vec3>();

    // 按 zIndex 排序层
    const sortedLayers = [...graph.layers].sort((a, b) => a.zIndex - b.zIndex);
    const layerSpacing = 5;  // 层间距（Y 方向）

    sortedLayers.forEach((layer, layerIndex) => {
      const layerY = layerIndex * layerSpacing;
      layerPositions.set(layer.id, { x: 0, y: layerY, z: 0 });

      // 该层的所有节点
      const layerNodes = graph.nodes.filter((n) => n.layerId === layer.id);
      const totalWidth = (layerNodes.length - 1) * 4;  // 节点间距 4 单位
      const startX = -totalWidth / 2;                    // 居中

      layerNodes.forEach((node, nodeIndex) => {
        nodePositions.set(node.id, {
          x: startX + nodeIndex * 4,
          y: layerY,
          z: 0,
        });
      });
    });

    return { nodePositions, layerPositions };
  }
}
```

### 算法逻辑

1. 将层按 `zIndex` 升序排列
2. 每层分配 Y 坐标：`layerIndex * 5`（间距 5 单位）
3. 层平面中心坐标固定在 `(0, layerY, 0)`
4. 同层节点沿 X 轴等距排列，间距 4 单位，整体居中
5. 所有节点的 Z 坐标为 0

### 效果

```
Y=10  ─── Layer 2 ───
         [Node4]  [Node5]  [Node6]

Y=5   ─── Layer 1 ───
         [Node1]  [Node2]  [Node3]

Y=0   ─── Layer 0 ───
              [Node0]
```

---

## 自定义布局开发步骤

### 步骤 1：创建布局文件

在 `src/layouts/` 目录下创建新文件：

```
src/layouts/forceDirectedLayout.ts
```

### 步骤 2：实现 LayoutAlgorithm 接口

```typescript
// src/layouts/forceDirectedLayout.ts
import type { FlowGraph, LayoutAlgorithm, LayoutResult, Vec3 } from '../types';

export class ForceDirectedLayout implements LayoutAlgorithm {
  name = 'force-directed';

  // 可配置参数
  private iterations: number;
  private repulsionStrength: number;
  private attractionStrength: number;
  private layerSpacing: number;

  constructor(options?: {
    iterations?: number;
    repulsionStrength?: number;
    attractionStrength?: number;
    layerSpacing?: number;
  }) {
    this.iterations = options?.iterations ?? 100;
    this.repulsionStrength = options?.repulsionStrength ?? 50;
    this.attractionStrength = options?.attractionStrength ?? 0.1;
    this.layerSpacing = options?.layerSpacing ?? 5;
  }

  compute(graph: FlowGraph): LayoutResult {
    const nodePositions = new Map<string, Vec3>();
    const layerPositions = new Map<string, Vec3>();

    // 1. 计算层位置（Y 方向）
    const sortedLayers = [...graph.layers].sort((a, b) => a.zIndex - b.zIndex);
    const layerYMap = new Map<string, number>();

    sortedLayers.forEach((layer, index) => {
      const y = index * this.layerSpacing;
      layerYMap.set(layer.id, y);
      layerPositions.set(layer.id, { x: 0, y, z: 0 });
    });

    // 2. 初始化节点位置（随机分布在各层的 XZ 平面上）
    const positions: Record<string, { x: number; z: number }> = {};
    for (const node of graph.nodes) {
      positions[node.id] = {
        x: (Math.random() - 0.5) * 10,
        z: (Math.random() - 0.5) * 10,
      };
    }

    // 3. 力导向迭代（仅在 XZ 平面上，Y 由层决定）
    for (let iter = 0; iter < this.iterations; iter++) {
      const forces: Record<string, { fx: number; fz: number }> = {};
      for (const node of graph.nodes) {
        forces[node.id] = { fx: 0, fz: 0 };
      }

      // 斥力：同层节点之间
      for (const layer of graph.layers) {
        const layerNodes = graph.nodes.filter((n) => n.layerId === layer.id);
        for (let i = 0; i < layerNodes.length; i++) {
          for (let j = i + 1; j < layerNodes.length; j++) {
            const a = layerNodes[i];
            const b = layerNodes[j];
            const dx = positions[a.id].x - positions[b.id].x;
            const dz = positions[a.id].z - positions[b.id].z;
            const dist = Math.sqrt(dx * dx + dz * dz) + 0.01;
            const force = this.repulsionStrength / (dist * dist);
            const fx = (dx / dist) * force;
            const fz = (dz / dist) * force;
            forces[a.id].fx += fx;
            forces[a.id].fz += fz;
            forces[b.id].fx -= fx;
            forces[b.id].fz -= fz;
          }
        }
      }

      // 引力：相连节点之间（仅 XZ 方向）
      for (const edge of graph.edges) {
        const dx = positions[edge.target].x - positions[edge.source].x;
        const dz = positions[edge.target].z - positions[edge.source].z;
        const fx = dx * this.attractionStrength;
        const fz = dz * this.attractionStrength;
        forces[edge.source].fx += fx;
        forces[edge.source].fz += fz;
        forces[edge.target].fx -= fx;
        forces[edge.target].fz -= fz;
      }

      // 应用力
      const cooling = 1 - iter / this.iterations; // 降温
      for (const node of graph.nodes) {
        positions[node.id].x += forces[node.id].fx * cooling;
        positions[node.id].z += forces[node.id].fz * cooling;
      }
    }

    // 4. 写入最终位置
    for (const node of graph.nodes) {
      const y = layerYMap.get(node.layerId) ?? 0;
      nodePositions.set(node.id, {
        x: positions[node.id].x,
        y,
        z: positions[node.id].z,
      });
    }

    return { nodePositions, layerPositions };
  }
}
```

### 步骤 3：注册布局

在 `src/layouts/index.ts` 中添加：

```typescript
import { ForceDirectedLayout } from './forceDirectedLayout';

// 注册自定义布局
registerLayout(new ForceDirectedLayout());

// 也可以注册带配置的实例
registerLayout(new ForceDirectedLayout({
  iterations: 200,
  repulsionStrength: 80,
  layerSpacing: 8,
}));
```

### 步骤 4：使用布局

```typescript
import { getLayout } from './layouts';
import { useStore } from './store';

// 获取布局算法
const layout = getLayout('force-directed');
if (layout) {
  const graph = { version: '1.0.0', layers, nodes, edges };
  const result = layout.compute(graph);

  // 应用到 store
  useStore.getState().applyLayout(result);
}
```

---

## 三层坐标模型

布局算法的输出并不是最终渲染坐标。Zedlo 使用三层坐标模型：

```
┌─────────────────────┐
│   FlowGraph          │  纯逻辑数据，无坐标
│   (nodes + edges)    │
└─────────┬───────────┘
          │ LayoutAlgorithm.compute()
          ▼
┌─────────────────────┐
│   LayoutResult       │  布局引擎计算的坐标
│   (nodePositions)    │  存储在 layoutSlice.nodePositions
└─────────┬───────────┘
          │ + manualOverrides
          ▼
┌─────────────────────┐
│ EffectivePositions   │  最终渲染坐标
│ = layout + overrides │  getEffectiveNodePositions()
└─────────────────────┘
```

### manualOverrides

用户通过拖拽移动节点时，不修改布局结果，而是将新位置存入 `manualOverrides`。这样可以：

- 保留原始布局结果（切换布局时不丢失）
- 用户可以 `clearManualOverrides()` 恢复到布局结果
- 不同布局算法可以被快速切换对比

```typescript
// layoutSlice 中的合并逻辑
getEffectiveNodePositions() {
  const effective = new Map(nodePositions);       // 从布局结果开始
  for (const [nodeId, pos] of Object.entries(manualOverrides)) {
    effective.set(nodeId, pos);                    // manualOverrides 优先
  }
  return effective;
}
```

---

## 布局算法设计指南

### 必须遵循的规则

1. **Y 坐标由层决定** — 同层节点的 Y 坐标应相同，等于层平面的 Y 坐标
2. **层间距合理** — 推荐 5~8 单位，太小层会重叠，太大场景过于空旷
3. **所有节点和层都要有坐标** — `nodePositions` 和 `layerPositions` 必须覆盖输入中的所有节点和层
4. **层平面居中** — `layerPositions` 通常以 `(0, layerY, 0)` 为中心

### 建议的设计模式

**分层处理：**
```
1. 层排序 → 分配 Y 坐标
2. 按层分组节点
3. 每层独立计算 XZ 坐标
4. 可选：跨层边影响布局
```

**考虑 3D 空间特性：**
- 2D 布局算法通常只用 X/Y 两个维度。3D 可以利用 Z 轴提供额外的分布空间
- 避免所有节点聚集在 Z=0 平面上，利用 Z 轴深度创造 3D 感
- 节点间最小距离建议 >= 2 单位，避免重叠

### 性能建议

| 场景 | 节点数 | 建议 |
|------|--------|------|
| 小型 | < 50 | 任何算法都可以 |
| 中型 | 50~200 | 力导向迭代次数控制在 200 以内 |
| 大型 | 200~1000 | 使用空间分区加速（如四叉树） |
| 超大 | 1000+ | 考虑 Web Worker 异步计算 |

---

## 布局算法参考

### 布局类型

| 名称 | 适用场景 | 复杂度 | 状态 |
|------|----------|--------|------|
| `precomputed` | 已有坐标或简单排列 | O(n) | ✅ 已实现 |
| `force-directed` | 通用图 | O(n^2 * iter) | ✅ 已实现 |
| `hierarchical` | DAG / 树形结构 | O(n log n) | ✅ 已实现 |
| `circular` | 环形依赖展示 | O(n) | 待实现 |
| `grid` | 均匀分布 | O(n) | 待实现 |
| `radial` | 中心辐射式 | O(n) | 待实现 |

### 第三方库参考

如果需要复杂布局算法，可以考虑引入第三方库并包装为 `LayoutAlgorithm`：

- **d3-force-3d** — D3 力导向布局的 3D 版本
- **dagre** — 有向无环图层次布局
- **elkjs** — Eclipse Layout Kernel 的 JS 版本
- **graphology-layout** — 多种图布局算法

包装示例：

```typescript
import type { LayoutAlgorithm, FlowGraph, LayoutResult, Vec3 } from '../types';

export class DagreLayout implements LayoutAlgorithm {
  name = 'dagre';

  compute(graph: FlowGraph): LayoutResult {
    // 1. 将 FlowGraph 转换为 dagre 图结构
    // 2. 调用 dagre.layout()
    // 3. 将 dagre 的 2D 坐标映射到 3D：
    //    - dagre.x → Vec3.x
    //    - dagre.y → Vec3.z（or use as Z depth）
    //    - layer.Y → Vec3.y
    // 4. 返回 LayoutResult
  }
}
```
