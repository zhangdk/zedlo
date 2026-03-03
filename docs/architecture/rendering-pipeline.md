# 渲染流水线

## 概述

Zedlo 基于 React Three Fiber (R3F) 构建 3D 渲染管线。R3F 将 Three.js 的命令式 API 转化为声明式 React 组件，使得 Node/Edge/Layer 天然映射为 React 组件树。

---

## 组件层次结构

```
FlowStoreProvider (React Context, store 注入)
└── App
    └── EditorPage / ViewerPage
        └── SpaceCanvas (Canvas 容器)
            ├── SceneSetup (场景基础设施)
            │   ├── ambientLight          — 环境光 intensity=0.6
            │   ├── directionalLight ×2   — 主光源 + 补光
            │   ├── OrbitControls         — 轨道控制器（旋转/缩放/平移）
            │   └── Grid                  — 无限网格地面
            │
            └── FlowGraph3D (场景根组件，唯一读 store)
                ├── LayerPlane ×N         — 层平面（renderOrder=0）
                ├── FlowNode3D ×N         — 节点
                │   ├── ShapeDelegate     — 形状代理（registry resolve）
                │   │   └── BoxNode / SphereNode / CylinderNode / ...
                │   ├── NodeLabel         — Billboard 文字标签
                │   └── ResizeHandles     — 调整大小手柄（选中时）
                ├── FlowEdge3D ×N         — 边
                │   ├── QuadraticBezierLine — 贝塞尔曲线
                │   └── Billboard > Text   — 边标签（可选）
                ├── InstancedNodes        — 批量渲染（同形状共享 InstancedMesh）
                ├── BoxSelection          — 框选矩形（HTML overlay）
                └── AlignmentGuides3D     — 对齐辅助线（3D Line）
```

---

## 渲染链路详解

### 1. Canvas 初始化（SpaceCanvas）

```typescript
<Canvas
  camera={{
    position: [cameraPosition.x, cameraPosition.y, cameraPosition.z],
    fov,          // 默认 50
    near: 0.1,
    far: 1000,
  }}
  style={{ background: '#0f172a' }}  // 深蓝色背景
>
```

`SpaceCanvas` 通过 `useFlowStore` 从 Context 中读取 `cameraPosition` 和 `fov`，配置 R3F 的 Canvas。背景色为深蓝 `#0f172a`。

### 2. 场景基础设施（SceneSetup）

```typescript
<ambientLight intensity={0.6} />
<directionalLight position={[10, 15, 10]} intensity={1} castShadow />
<directionalLight position={[-5, 10, -5]} intensity={0.3} />
<OrbitControls
  target={[cameraTarget.x, cameraTarget.y, cameraTarget.z]}
  enableDamping
  dampingFactor={0.1}
  maxPolarAngle={Math.PI * 0.85}
/>
<Grid
  args={[30, 30]}
  position={[0, -1, 0]}
  cellSize={1}
  cellThickness={0.5}
  cellColor="#334155"
  sectionSize={5}
  sectionThickness={1}
  sectionColor="#475569"
  fadeDistance={40}
  infiniteGrid
/>
```

**光照配置：**
- 环境光（ambientLight）：强度 0.6，提供基础照明
- 主方向光：位置 `[10, 15, 10]`，强度 1，投射阴影
- 补光：位置 `[-5, 10, -5]`，强度 0.3，减少暗面

**轨道控制：**
- OrbitControls 提供旋转/缩放/平移
- `enableDamping` 启用阻尼平滑
- `maxPolarAngle` 限制为 0.85π，防止翻转到底面

**网格地面：**
- 无限网格（`infiniteGrid`），位于 Y=-1
- 小格 1 单位，大格 5 单位
- 40 单位距离渐隐

### 3. 数据桥接（FlowGraph3D）

`FlowGraph3D` 是**唯一读取 Zustand store 的组件**。它完成以下工作：

1. 从 store 读取所有必要状态
2. 订阅 `positionVersion` 确保坐标变化触发重渲染
3. 通过 `useMemo` + `positionVersion` 依赖计算有效坐标
4. 构建 `nodeLayerMap`（节点到层的映射）
5. 判断边是否跨层，计算跨越的层列表
6. 通过 props 将数据分发给子组件

```typescript
// 唯一的 store 读取点（通过 React Context 获取）
const storeApi = useFlowStoreApi();
const layers = useFlowStore((s) => s.layers);
const nodes = useFlowStore((s) => s.nodes);
const edges = useFlowStore((s) => s.edges);
// positionVersion 变化触发重渲染，从 storeApi 取最新有效坐标
const positionVersion = useFlowStore((s) => s.positionVersion);
const effectivePositions = useMemo(
  () => storeApi.getState().getEffectiveNodePositions(),
  [storeApi, positionVersion],
);
```

> **为什么不直接订阅 `getEffectiveNodePositions` 函数引用？** 因为函数引用永远不变，订阅它不会触发重渲染。`positionVersion` 是一个递增计数器，每次坐标变化（`applyLayout`、`setNodePosition`、`batchUpdatePositions` 等）都会递增，确保组件正确重渲染。

**渲染顺序：**
1. LayerPlane（层平面）— 先渲染，renderOrder=0
2. FlowNode3D（节点）— 在层平面之上
3. FlowEdge3D（边）— 最后渲染，穿过透明层平面可见

---

## 层平面渲染（LayerPlane）

层是 Zedlo 的核心差异点。每个层渲染为一个半透明的 XZ 水平面。

```typescript
<mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={0}>
  <planeGeometry args={size} />
  <meshStandardMaterial
    color={layer.color}
    transparent
    opacity={opacity}       // 默认 0.15
    side={2}                // DoubleSide
    depthWrite={false}      // 关键：不写入深度缓冲
  />
</mesh>
```

**关键渲染技术：**

| 属性 | 值 | 作用 |
|------|----|----|
| `rotation` | `[-PI/2, 0, 0]` | 平面从 XY 旋转到 XZ（水平放置） |
| `renderOrder` | `0` | 确保层平面先渲染 |
| `depthWrite` | `false` | 不写入深度缓冲，边和节点不会被层遮挡 |
| `transparent` | `true` | 启用透明度 |
| `side` | `2` (DoubleSide) | 从上下两面都可见 |
| `opacity` | `0.15` | 低透明度，不干扰视觉 |

**层平面自动尺寸：**

层平面不是固定大小，而是根据其子节点的 XZ 边界框自动扩展，使层真正成为节点的"容器"。

- **计算位置**：`FlowGraph3D` 中通过 `useMemo` 计算每层节点的 XZ 边界框
- **最小尺寸**：`[14, 6]`（即使没有节点或节点分布很近，也保证最小可见面积）
- **padding**：2 单位（节点到层边缘的最小间距）
- **center 偏移**：层平面中心跟随节点重心偏移（通过 `center: [xOffset, zOffset]` prop），确保节点始终在层平面范围内

```typescript
// FlowGraph3D.tsx 中计算 layerBounds
const width = Math.max(maxX - minX + PADDING * 2, MIN_SIZE[0]);
const depth = Math.max(maxZ - minZ + PADDING * 2, MIN_SIZE[1]);
const centerX = (minX + maxX) / 2 - layerPos.x;
const centerZ = (minZ + maxZ) / 2 - layerPos.z;
```

**层标签（半 Billboard）：**

层标签使用"半 Billboard"技术 — 仅绕 Y 轴旋转面向相机，不跟随 X/Z 轴旋转，保持直立状态：

```typescript
useFrame(({ camera }) => {
  if (!labelRef.current) return;
  const dx = camera.position.x - labelRef.current.position.x;
  const dz = camera.position.z - labelRef.current.position.z;
  labelRef.current.rotation.y = Math.atan2(dx, dz);
});
```

**高亮行为：**
- 当鼠标悬停在跨层边上时，经过的所有层会被高亮
- 高亮时 opacity 变为 `min(baseOpacity * 2.5, 0.5)`
- 高亮时显示白色 wireframe 边框（opacity 0.4），与选中态（蓝色 `#4a90d9`，opacity 0.6）区分
- 选中和高亮共用同一个边框 mesh，条件为 `isSelected || isHighlighted`

---

## 节点渲染（FlowNode3D）

### 组件结构

```typescript
<group position={[position.x, position.y, position.z]}
       onPointerOver={...} onPointerOut={...} onClick={...}>
  <ShapeDelegate shape={...} color={...} ... />
  <NodeLabel text={node.label} />
</group>
```

### 形状代理（ShapeDelegate）

通过 Shape Registry 将 `shape` 字符串解析为具体形状组件：

```typescript
import { resolveShapeComponent } from '../shapes';

function ShapeDelegate({ shape, ...rest }: { shape: string } & ShapeNodeProps) {
  const C = resolveShapeComponent(shape);
  return <C {...rest} />;
}
```

`resolveShapeComponent()` 从 `src/shapes/` registry 中查找对应的 `ShapeDefinition.component`，未找到时回退到默认形状（box）。

### 形状材质参数

所有形状共享统一的材质策略：

```typescript
<meshStandardMaterial
  color={color}
  emissive={emissive ?? color}
  emissiveIntensity={
    emissiveIntensity ?? (isSelected ? 0.4 : isHovered ? 0.25 : 0.1)
  }
  roughness={0.3~0.4}
  metalness={0.3~0.4}
/>
```

| 状态 | emissiveIntensity | scale |
|------|-------------------|-------|
| 默认 | 0.1 | 1.0 |
| 悬停 | 0.25 | 1.15 |
| 选中 | 0.4 | 1.08 |

### Diamond 形状（特殊）

Diamond（菱形/双锥体）由两个 ConeGeometry 组合：

```typescript
<group scale={scale}>
  {/* 上锥体（尖朝上） */}
  <mesh position={[0, 0.3, 0]}>
    <coneGeometry args={[0.55, 0.6, 4]} />
    ...
  </mesh>
  {/* 下锥体（尖朝下） */}
  <mesh position={[0, -0.3, 0]} rotation={[Math.PI, 0, 0]}>
    <coneGeometry args={[0.55, 0.6, 4]} />
    ...
  </mesh>
</group>
```

---

## 节点标签渲染（NodeLabel）

### Billboard 文字

节点标签使用 drei 的 `Billboard` 组件，始终面向相机：

```typescript
<Billboard position={[0, yOffset, 0]} follow lockX={false} lockY={false} lockZ={false}>
  <Text
    fontSize={0.35}
    color="#e2e8f0"
    anchorX="center"
    anchorY="bottom"
    outlineWidth={0.03}
    outlineColor="#0f172a"
    visible={visible}
  >
    {text}
  </Text>
</Billboard>
```

### 远距离自动隐藏

标签在相机距离超过 `hideDistance`（默认 25 单位）时自动隐藏，避免远景标签杂乱：

```typescript
useFrame(({ camera }) => {
  groupRef.current.getWorldPosition(_worldPos);
  const dist = camera.position.distanceTo(_worldPos);
  const shouldShow = dist < hideDistance;
  if (shouldShow !== visible) setVisible(shouldShow);
});
```

**优化：**
- 使用预分配的 `_worldPos` 向量避免每帧 GC
- 只在可见性状态变化时触发 setState

---

## 边渲染（FlowEdge3D）

### 贝塞尔曲线

边使用 drei 的 `QuadraticBezierLine` 渲染二次贝塞尔曲线：

```typescript
<QuadraticBezierLine
  start={[sourcePos.x, sourcePos.y, sourcePos.z]}
  end={[targetPos.x, targetPos.y, targetPos.z]}
  mid={mid}           // 控制点
  color={...}
  lineWidth={...}
  dashed={isDashed}
  dashScale={10}
  dashSize={0.4}
  gapSize={0.2}
/>
```

**控制点计算：**

```typescript
const mx = (sourcePos.x + targetPos.x) / 2;
const my = (sourcePos.y + targetPos.y) / 2;
const mz = (sourcePos.z + targetPos.z) / 2;
const dx = targetPos.x - sourcePos.x;
const dz = targetPos.z - sourcePos.z;
const offset = Math.sqrt(dx * dx + dz * dz) * 0.3 + 0.5;
mid = new THREE.Vector3(mx + offset * 0.5, my, mz + offset * 0.5);
```

控制点在源和目标的中点基础上，沿 XZ 方向偏移，偏移量与水平距离成正比。这使得曲线在节点距离近时略微弯曲，距离远时弯曲更明显。

### 跨层边策略

跨层边需要穿过半透明的层平面，采用以下策略：

1. **depthWrite=false（层平面）** — 层平面不写入深度缓冲，边不会被层遮挡
2. **自动虚线** — 跨层边和 `animated=true` 的边自动使用虚线渲染
3. **hover 高亮** — 悬停跨层边时，经过的所有层同时高亮

```typescript
const isCrossLayer = sourceLayerId !== targetLayerId;
const isDashed = isCrossLayer || edge.animated;

// hover 时高亮经过的层
const passedLayers = isCrossLayer
  ? getLayersBetween(sourceLayerId, targetLayerId, layers)
  : [];
```

**`getLayersBetween` 算法：**

```typescript
function getLayersBetween(sourceLayerId, targetLayerId, layers) {
  const sourceLayer = layers.find(l => l.id === sourceLayerId);
  const targetLayer = layers.find(l => l.id === targetLayerId);
  const minZ = Math.min(sourceLayer.zIndex, targetLayer.zIndex);
  const maxZ = Math.max(sourceLayer.zIndex, targetLayer.zIndex);
  return layers
    .filter(l => l.zIndex >= minZ && l.zIndex <= maxZ)
    .map(l => l.id);
}
```

### 边标签

边标签使用 Billboard + Text 渲染在贝塞尔曲线 t=0.5 处上方：

```typescript
// 贝塞尔曲线 t=0.5 的坐标（二次贝塞尔公式：0.25*P0 + 0.5*P1 + 0.25*P2）
const lx = 0.25 * sourcePos.x + 0.5 * mid.x + 0.25 * targetPos.x;
const ly = 0.25 * sourcePos.y + 0.5 * mid.y + 0.25 * targetPos.y + 0.4; // 上移 0.4
const lz = 0.25 * sourcePos.z + 0.5 * mid.z + 0.25 * targetPos.z;
```

```typescript
<Billboard position={labelPos} follow>
  <Text
    fontSize={0.28}
    color="#cbd5e1"
    anchorX="center"
    anchorY="middle"
    outlineWidth={0.025}
    outlineColor="#0f172a"
  >
    {edge.label}
  </Text>
</Billboard>
```

### 边交互状态

| 状态 | color | lineWidth |
|------|-------|-----------|
| 默认 | `edge.color ?? '#94a3b8'` | `edge.style?.lineWidth ?? 2` |
| 悬停 | `'#ffffff'` | baseWidth + 1.5 |

---

## 性能优化（已实现）

### 基础优化

- `NodeLabel` 使用 `useFrame` 每帧检测距离，使用预分配向量减少 GC
- `useMemo` 缓存贝塞尔曲线控制点和标签位置计算
- FlowGraph3D 使用 Zustand selector 精确订阅，减少不必要的重渲染
- 远距离（>25 单位）自动隐藏文字标签

### Phase 2 已完成的优化

| 优化 | 组件 | 效果 |
|------|------|------|
| **InstancedMesh 批量渲染** | `InstancedNodes.tsx` | 相同形状的节点共享一个 InstancedMesh，大幅减少 draw call |
| **LOD 细节层次** | FlowGraph3D | 根据相机距离自动切换几何体精度，远处用低面数模型 |
| **视锥裁剪** | FlowGraph3D | 跳过视口外节点的渲染和交互检测 |
| **嵌入模式降级** | SpaceCanvas | 嵌入时降低渲染分辨率、关闭阴影、减少边曲线段数 |

### 性能目标达成

| 场景 | 帧率 | 状态 |
|------|------|------|
| 200 节点 + 300 边 | 60fps（Chrome Desktop） | 已达成 |
| 1000 节点 + 2000 边 | 30fps（Desktop） | 已达成 |
| 100 节点 + 150 边 | 30fps（嵌入/移动端） | 已达成 |

### 远期优化方向

| 优化 | 触发条件 | 说明 |
|------|----------|------|
| 边捆绑（Edge Bundling） | 密集连接 | 视觉简化密集区域 |
| Web Worker 布局计算 | 大规模图布局 | 避免阻塞主线程 |
| 虚拟化 | 10000+ 节点 | 只渲染可视区域 |

---

## 交互事件模型

### 两套并行的事件体系

Zedlo 中有两套事件处理机制在同一个 Canvas 上运行：

| 体系 | 注册方式 | 处理对象 | 触发时机 |
|------|----------|---------|---------|
| **R3F 事件** | React JSX `onPointerDown` 等 | 3D 对象（节点、层、手柄） | React 事件委托（根节点冒泡） |
| **原生 DOM 事件** | `canvas.addEventListener()` | 2D 覆盖层（BoxSelection、OrbitControls） | 直接绑定在 canvas 元素 |

### 事件触发顺序

当用户在 Canvas 上按下鼠标时，事件处理顺序为：

```
pointerdown 事件
│
├─ 1. 原生 DOM 监听器（先触发）
│    ├─ BoxSelection.handlePointerDown
│    └─ OrbitControls（drei 内部）
│
└─ 2. React 事件委托（后触发）
     └─ R3F 事件处理
          ├─ 射线检测（raycasting）
          └─ 命中对象的 onPointerDown
               ├─ FlowNode3D / InstancedNodes
               ├─ LayerPlane
               └─ ResizeHandles
```

**关键事实：原生 DOM 监听器比 R3F 的 React 事件委托先触发。**

### isDragging 互斥锁

所有交互行为通过 Zustand store 中的 `isDragging: boolean` 标志互斥。同一时刻只有一个交互行为持有此标志。

| 获取者 | 获取位置 | 释放位置 |
|--------|---------|---------|
| 节点拖拽 | `FlowGraph3D.handleDragStart` | `FlowGraph3D.handleDragEnd` |
| 层拖拽 | `FlowGraph3D.handleLayerDragStart` | `FlowGraph3D.handleLayerDragEnd` |
| Resize | `ResizeHandles.onPointerDown` | `ResizeHandles.onPointerUp` |
| 框选 | `BoxSelection.handlePointerMove`（延迟提交） | `BoxSelection.handlePointerUp` |

OrbitControls 通过 Zustand subscription（非 React 渲染）实时同步 `isDragging` 状态：

```typescript
// SceneSetup.tsx — 确保同一事件循环内生效
storeApi.subscribe((state) => {
  controlsRef.current.enableRotate = !state.isDragging;
  controlsRef.current.enablePan = !state.isDragging;
});
```

### 框选 vs 节点拖拽的竞争解决（延迟提交模式）

由于原生 DOM 监听器先于 R3F 触发，BoxSelection 采用**延迟提交**（delayed commit）模式，在 `pointermove` 阶段才决定是否启动框选，而非在 `pointerdown` 时立即决定：

```typescript
// BoxSelection.tsx — 三阶段设计
const handlePointerDown = (e: PointerEvent) => {
  if (state.isDragging) return;
  // 只记录起点，不设置 isDragging — 意图待定
  startPointRef.current = { x, y };
  isTrackingRef.current = true;   // 开始跟踪
  isCommittedRef.current = false; // 尚未提交
};

const handlePointerMove = (e: PointerEvent) => {
  if (!isTrackingRef.current) return;

  // 意图检查：如果其他交互（节点/层/Resize 拖拽）已占有 isDragging，立即放弃
  if (!isCommittedRef.current && storeApi.getState().isDragging) {
    isTrackingRef.current = false;
    return;
  }

  // 移动超过 5px 阈值后，提交框选
  if (!isCommittedRef.current) {
    if (storeApi.getState().isDragging) return; // 最终检查
    isCommittedRef.current = true;
    storeApi.getState().setDragging(true); // 占有互斥锁
  }
  // 更新选框 rect...
};

const handlePointerUp = (e: PointerEvent) => {
  if (isCommittedRef.current) {
    // 已提交：执行框选逻辑，释放 isDragging
  } else if (!state.isDragging) {
    // 未提交且无其他拖拽：视为空白区域点击，清除选中
  }
};
```

**为什么不用延迟（queueMicrotask/setTimeout）？**

延迟机制依赖时序假设，而用户拖动速度不可预测。延迟提交模式在 `pointermove` 的每一帧都检查 `isDragging` 状态，完全基于状态互斥，不依赖任何时序假设。

**时间线保证：**

```
[pointerdown]
  ├─ 原生 DOM: BoxSelection 记录起点，isTracking=true
  └─ React 委托: R3F 射线检测 → 命中节点 → setDragging(true)

[pointermove — 第 1 帧]
  └─ BoxSelection 检查 isDragging → true → isTracking=false → 放弃框选 ✓

[后续 pointermove]
  └─ 只有节点拖拽在运行 ✓
```

### 修改此模块的注意事项

1. **新增拖拽行为时**：必须在 R3F 的 `onPointerDown` 中同步调用 `setDragging(true)`，否则 BoxSelection 和 OrbitControls 可能同时响应
2. **BoxSelection 不在 pointerdown 中设置 isDragging**：这是延迟提交模式的核心——意图在 pointermove 中解析
3. **isDragging 必须成对设置**：每个 `setDragging(true)` 必须有对应的 `setDragging(false)`，否则编辑器将卡死
4. **R3F 的 `e.stopPropagation()` 只阻止 R3F 内部冒泡**，不影响 DOM 事件传播
5. **Zustand `setState` 是同步的**：这是 pointermove 中状态检查可靠的前提

### 跨层拖拽交互

用户通过 **Shift+拖拽** 在垂直方向（Y 轴）移动节点，实现跨层转移。

**吸附机制：**
- 吸附阈值：`LAYER_SNAP_THRESHOLD = 1.5`（节点 Y 距离层 Y 在此范围内自动吸附）
- 拖拽结束时：吸附到目标层则更新 `layerId`，未吸附则回退到原层 Y 坐标

**视觉反馈（三重反馈）：**

| 反馈 | 组件 | 效果 |
|------|------|------|
| 层平面高亮 | `LayerPlane` | 目标层 opacity 提升 + 白色 wireframe 边框 |
| 目标层名称 | `FlowGraph3D` | 节点上方 Billboard Text 显示 `→ 层名称` |
| 状态栏提示 | `StatusBar` | 选中节点时显示 `Shift+拖拽 = 跨层移动`（低调斜体） |

```
拖拽吸附时的视觉效果：

           → 服务层        ← Billboard Text（白色，fontSize=0.35）
              ○
  ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈   ← 目标层（高亮 + wireframe）
```

`dragSnapTarget` 状态在 `handleDrag` 的 `isVerticalMove` 分支中设置，在 `handleDragEnd` 和水平拖拽分支中清除。
