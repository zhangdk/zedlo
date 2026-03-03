# 2D 模式实施指南

> 里程碑：3.4（ID: 3.4.5）
> 创建日期：2026-02-27
> 需求规格：`docs/product/features/view-mode-2d.md`
> 关联路线图：`docs/product/roadmap.md` → 里程碑 3.4.5

本文档是**程序员直接执行的实施指南**，包含技术方案、修改文件清单、代码示例和验收标准。

---

## 技术方案决策

### 选择：R3F 内 2D 适配（方案 A）

在同一个 R3F Canvas 内，通过切换形状组件和压扁几何体实现 2D 渲染。

**否决的替代方案**：引入独立 2D 渲染器（React Flow 等）。理由：
- 增加 ~100KB gzip 包体积
- 所有交互逻辑（拖拽、选中、resize、框选）需重新实现
- 违反 CLAUDE.md 的"FlowGraph3D 是唯一读 store 的组件"原则
- 数据同步复杂度翻倍

### 混合策略：压扁 + 独立 2D 组件

| 策略 | 适用形状 | 说明 |
|------|---------|------|
| **直接压扁** | box, sphere, cylinder, rounded-box, capsule | 将 height 传为 0.01，俯视投影语义正确 |
| **独立 2D 组件** | diamond, cone, torus | 3D 压扁后投影语义错误，需要专用 2D 几何体 |

---

## 架构变更

### 类型扩展

**文件**：`src/types/shape.ts`

在 `ShapeDefinition` 接口新增可选字段：

```typescript
export interface ShapeDefinition {
  name: string;
  component: ComponentType<ShapeNodeProps>;        // 3D 渲染组件
  component2D?: ComponentType<ShapeNodeProps>;      // 2D 渲染组件（可选，无则回退到 component）
  icon: ComponentType;
  instanced?: InstancedShapeConfig;                 // 3D InstancedMesh 配置
  instanced2D?: InstancedShapeConfig;               // 2D InstancedMesh 配置（可选）
}
```

### Registry 扩展

**文件**：`src/shapes/index.ts`

新增两个函数：

```typescript
// 解析 2D 形状组件，无 component2D 时回退到 3D 组件
export function resolveShapeComponent2D(name: string): ComponentType<ShapeNodeProps> {
  const def = shapeMap.get(name) ?? shapeList[0];
  return def.component2D ?? def.component;
}

// 获取 2D 模式下可批量渲染的形状名称列表
export function getInstancedShapeNames2D(): string[] {
  return shapeList
    .filter(s => s.instanced2D || s.instanced)
    .map(s => s.name);
}
```

---

## 实施步骤

共 5 个 Phase，每个 Phase 可独立交付和验证。

### Phase 1：类型和 Registry 基础设施

**风险：低 | 预估：0.5 天**

| 步骤 | 文件 | 动作 | 验收 |
|------|------|------|------|
| 1.1 | `src/types/shape.ts` | 新增 `component2D` 和 `instanced2D` 可选字段 | 类型编译通过，现有代码无需修改 |
| 1.2 | `src/shapes/index.ts` | 新增 `resolveShapeComponent2D()` 和 `getInstancedShapeNames2D()` | 无 2D 组件时回退到 3D 组件 |
| 1.3 | `src/types/index.ts` | 确保新类型正确导出 | `import type { ShapeDefinition }` 可见新字段 |

### Phase 2：2D 形状组件

**风险：中 | 预估：1.5 天**

#### 2.1 独立 2D 组件（必须新建 3 个文件）

| 文件 | 形状 | 几何体 | 说明 |
|------|------|--------|------|
| `src/components/shapes/DiamondNode2D.tsx` | diamond | `ShapeGeometry` 四顶点菱形 | 水平放置在 Y=0 平面，尺寸由 width/depth 决定 |
| `src/components/shapes/ConeNode2D.tsx` | cone | `ShapeGeometry` 三顶点三角形 | 底边=width，高=depth，水平放置 |
| `src/components/shapes/TorusNode2D.tsx` | torus | `RingGeometry(innerR, outerR)` | 水平放置，rotation-x = -PI/2 |

每个 2D 组件的接口与现有 `ShapeNodeProps` 完全一致，只需渲染不同的几何体。

**DiamondNode2D.tsx 参考实现：**

```typescript
import { useMemo } from 'react';
import * as THREE from 'three';
import type { ShapeNodeProps } from '../../types/shape';

export function DiamondNode2D({ width, depth, color, opacity, emissive }: ShapeNodeProps) {
  const geometry = useMemo(() => {
    const hw = width / 2;
    const hd = depth / 2;
    const shape = new THREE.Shape();
    shape.moveTo(0, -hd);    // 上（Z 负方向 = 俯视上方）
    shape.lineTo(hw, 0);     // 右
    shape.lineTo(0, hd);     // 下
    shape.lineTo(-hw, 0);    // 左
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }, [width, depth]);

  return (
    <mesh geometry={geometry} rotation={[-Math.PI / 2, 0, 0]}>
      <meshStandardMaterial
        color={color}
        opacity={opacity}
        transparent={opacity < 1}
        emissive={emissive}
      />
    </mesh>
  );
}
```

**ConeNode2D.tsx 参考实现：**

```typescript
import { useMemo } from 'react';
import * as THREE from 'three';
import type { ShapeNodeProps } from '../../types/shape';

export function ConeNode2D({ width, depth, color, opacity, emissive }: ShapeNodeProps) {
  const geometry = useMemo(() => {
    const hw = width / 2;
    const hd = depth / 2;
    const shape = new THREE.Shape();
    shape.moveTo(0, -hd);       // 顶点
    shape.lineTo(hw, hd);       // 右下
    shape.lineTo(-hw, hd);      // 左下
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }, [width, depth]);

  return (
    <mesh geometry={geometry} rotation={[-Math.PI / 2, 0, 0]}>
      <meshStandardMaterial
        color={color}
        opacity={opacity}
        transparent={opacity < 1}
        emissive={emissive}
      />
    </mesh>
  );
}
```

**TorusNode2D.tsx 参考实现：**

```typescript
import type { ShapeNodeProps } from '../../types/shape';

export function TorusNode2D({ width, depth, color, opacity, emissive }: ShapeNodeProps) {
  const outerR = Math.max(width, depth) / 2;
  const innerR = outerR * 0.6; // 60% 外径

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[innerR, outerR, 32]} />
      <meshStandardMaterial
        color={color}
        opacity={opacity}
        transparent={opacity < 1}
        emissive={emissive}
        side={2} // DoubleSide
      />
    </mesh>
  );
}
```

#### 2.2 注册 2D 组件到形状定义

修改以下 8 个文件，在 ShapeDefinition 中补充 `component2D` 和/或 `instanced2D`：

| 文件 | 动作 |
|------|------|
| `src/shapes/boxShape.tsx` | 无需 `component2D`（压扁即可），补充 `instanced2D` 的 `computeScale` |
| `src/shapes/sphereShape.tsx` | 同上 |
| `src/shapes/cylinderShape.tsx` | 同上 |
| `src/shapes/diamondShape.tsx` | 设置 `component2D: DiamondNode2D`，配置 `instanced2D` |
| `src/shapes/coneShape.tsx` | 设置 `component2D: ConeNode2D`，配置 `instanced2D` |
| `src/shapes/torusShape.tsx` | 设置 `component2D: TorusNode2D`，配置 `instanced2D` |
| `src/shapes/roundedBoxShape.tsx` | 无需 `component2D`（压扁即可） |
| `src/shapes/capsuleShape.tsx` | 无需 `component2D`（压扁即可） |

**`instanced2D` 的 computeScale 示例（box）：**

```typescript
instanced2D: {
  geometry: new THREE.BoxGeometry(1, 1, 1),
  computeScale: (node) => [node.width ?? 2, 0.01, node.depth ?? 2],
}
```

### Phase 3：渲染管线适配

**风险：中高 | 预估：2 天**

这是最关键的 Phase，需要修改渲染管线中的多个组件。

#### 3.1 FlowNode — 形状组件选择

**文件**：`src/components/FlowNode.tsx`

修改 `ShapeDelegate` 组件：

```typescript
// 当前代码
const ShapeComponent = resolveShapeComponent(shape);

// 改为
const ShapeComponent = is2D
  ? resolveShapeComponent2D(shape)
  : resolveShapeComponent(shape);
```

同时，2D 模式下传给形状组件的 `height` 强制为 `0.01`：

```typescript
const effectiveHeight = is2D ? 0.01 : height;
```

**SelectionWireframe 简化**：2D 模式下只渲染 4 条线段（XZ 平面矩形），而非 12 条 3D 线框。

#### 3.2 InstancedNodes — 2D 实例化配置

**文件**：`src/components/InstancedNodes.tsx`

`ShapeGroup` 根据 `is2D` 选择 instanced 配置：

```typescript
const instancedConfig = is2D
  ? (shapeDef.instanced2D ?? shapeDef.instanced)
  : shapeDef.instanced;
```

2D 模式下 `computeScale` 返回 Y=0.01：

```typescript
const scale = is2D
  ? [node.width ?? 2, 0.01, node.depth ?? 2]
  : instancedConfig.computeScale(node);
```

#### 3.3 PortHandles — 隐藏 +-Y 端口

**文件**：`src/components/PortHandles.tsx`

新增 `is2D` prop。2D 模式下过滤掉 +-Y 方向端口：

```typescript
const directions = is2D
  ? PORT_DIRECTIONS.filter(d => d.name !== '+Y' && d.name !== '-Y')
  : PORT_DIRECTIONS;
```

端口球体在 2D 模式下可选压扁（`scaleY: 0.3`）。

#### 3.4 FlowEdge — 边扁平化

**文件**：`src/components/FlowEdge.tsx`

新增 `is2D` prop：

- `mid` 计算中 Y 分量固定为 sourcePos.y：
  ```typescript
  const midY = is2D ? sourcePos.y : (sourcePos.y + targetPos.y) / 2 + offset;
  ```
- 箭头（cone）在 2D 模式下高度压缩为 0.05

#### 3.5 FlowGraph3D — 传递 is2D

**文件**：`src/components/FlowGraph3D.tsx`

确保 `is2D` 传递给：
- 每个 `FlowEdge3D` 实例（当前可能已传节点但未传边）
- `PortHandles`（如果是独立组件调用处）

#### 3.6 LayerPlane — 2D 层视觉

**文件**：`src/components/LayerPlane.tsx`

新增 `is2D` prop：

- 2D 模式下增大 opacity 差异，每层使用更饱和的颜色
- 禁止层 Y 方向拖拽
- 层标签位置调整（从 Y 偏移改为 Z 偏移，放在层的边缘而非上方）

#### 3.7 NodeLabel — 标签位置

**文件**：`src/components/NodeLabel.tsx`

2D 模式下：
- `yOffset` 从 ~1.0 减小为 ~0.3（节点厚度只有 0.01）
- 或将标签放在节点中心（Z 偏移）

#### 3.8 portUtils — 2D 端口选择

**文件**：`src/utils/portUtils.ts`

`autoSelectPort` 在 2D 模式下忽略 Y 分量：

```typescript
if (is2D) {
  // 只比较 X/Z 方向距离，忽略 Y
  const dx = targetCenter.x - sourceCenter.x;
  const dz = targetCenter.z - sourceCenter.z;
  return Math.abs(dx) > Math.abs(dz)
    ? (dx > 0 ? '+X' : '-X')
    : (dz > 0 ? '+Z' : '-Z');
}
```

### Phase 4：视觉打磨与 UI 适配

**风险：低 | 预估：1 天**

| 步骤 | 文件 | 动作 |
|------|------|------|
| 4.1 | `src/components/editor/PropertiesPanel.tsx` | 2D 模式下隐藏 height 编辑字段或标注"仅 3D" |
| 4.2 | `src/components/editor/StatusBar.tsx` | 2D 模式下隐藏"Shift+拖拽跨层"提示 |
| 4.3 | `src/components/editor/ExportDialog.tsx` | 导出时根据 viewMode 使用相应相机参数 |
| 4.4 | `src/hooks/useKeyboardShortcuts.ts` | 新增 2/3 快捷键切换视图模式（可选） |
| 4.5 | `src/i18n/en.json` + `zh.json` | 补充 2D 模式相关 UI 文本 |

### Phase 5：测试

**风险：低 | 预估：1 天**

#### 5.1 单元测试

| 测试文件 | 覆盖范围 |
|---------|---------|
| `src/__tests__/shapes/registry2D.test.ts` | `resolveShapeComponent2D()` 回退逻辑、`getInstancedShapeNames2D()` |
| `src/__tests__/components/DiamondNode2D.test.ts` | 几何体顶点验证、尺寸映射 |
| `src/__tests__/components/ConeNode2D.test.ts` | 几何体顶点验证 |
| `src/__tests__/components/TorusNode2D.test.ts` | 内外径计算 |

#### 5.2 集成测试

```
describe('2D mode integration', () => {
  it('viewMode 切换后节点使用 2D 组件渲染')
  it('viewMode 切换后边 Y 分量固定')
  it('viewMode 切换后端口只显示 4 方向')
  it('2D 模式下拖拽仅限 XZ 平面')
  it('2D 模式下 resize 隐藏 Y 轴把手')
  it('切回 3D 后所有属性恢复')
})
```

#### 5.3 E2E 测试

```
describe('2D mode E2E', () => {
  it('点击工具栏 2D 按钮 → 视口切换无白屏无报错')
  it('2D 模式下创建节点 → 形状正确')
  it('2D 模式下连边 → 箭头可见且方向正确')
  it('2D 模式下拖拽节点 → 仅限 XZ')
  it('切回 3D → 所有元素恢复')
})
```

---

## 修改文件总清单

### 新建文件（3 个）

| 文件 | 说明 |
|------|------|
| `src/components/shapes/DiamondNode2D.tsx` | 菱形 2D 平面组件 |
| `src/components/shapes/ConeNode2D.tsx` | 三角形 2D 平面组件 |
| `src/components/shapes/TorusNode2D.tsx` | 圆环 2D 平面组件 |

### 修改文件（18 个）

| 文件 | 改动量 | 说明 |
|------|--------|------|
| `src/types/shape.ts` | 小 | 新增 `component2D`、`instanced2D` 可选字段 |
| `src/types/index.ts` | 小 | 确保新类型导出 |
| `src/shapes/index.ts` | 中 | 新增 `resolveShapeComponent2D()`、`getInstancedShapeNames2D()` |
| `src/shapes/boxShape.tsx` | 小 | 补充 `instanced2D` |
| `src/shapes/sphereShape.tsx` | 小 | 同上 |
| `src/shapes/cylinderShape.tsx` | 小 | 同上 |
| `src/shapes/diamondShape.tsx` | 小 | 补充 `component2D` + `instanced2D` |
| `src/shapes/coneShape.tsx` | 小 | 同上 |
| `src/shapes/torusShape.tsx` | 小 | 同上 |
| `src/shapes/roundedBoxShape.tsx` | 小 | 补充 `instanced2D` |
| `src/shapes/capsuleShape.tsx` | 小 | 同上 |
| `src/components/FlowNode.tsx` | 中 | ShapeDelegate 2D 分支 + SelectionWireframe 简化 |
| `src/components/InstancedNodes.tsx` | 中 | 2D instanced 配置选择 + scaleY 压缩 |
| `src/components/PortHandles.tsx` | 小 | 过滤 +-Y 端口 |
| `src/components/FlowEdge.tsx` | 小 | mid Y 固定 + 箭头压扁 |
| `src/components/FlowGraph3D.tsx` | 小 | 传递 is2D 给 FlowEdge |
| `src/components/LayerPlane.tsx` | 中 | 2D 层视觉增强 |
| `src/components/NodeLabel.tsx` | 小 | 标签 Y 偏移调整 |
| `src/utils/portUtils.ts` | 小 | 2D 端口选择算法 |
| `src/components/editor/PropertiesPanel.tsx` | 小 | 隐藏 height 字段 |
| `src/components/editor/StatusBar.tsx` | 小 | 隐藏跨层拖拽提示 |
| `src/i18n/en.json` | 小 | 2D 模式相关文案 |
| `src/i18n/zh.json` | 小 | 同上 |

---

## 风险与缓解

| 风险 | 严重度 | 缓解策略 |
|------|--------|---------|
| Canvas 重建性能（`key={viewMode}` 触发 WebGL context 销毁重建） | 中 | 切换频率低（用户操作），可接受。长期可优化为同 Canvas 内动态切换相机。 |
| Y~0 附近 z-fighting 闪烁（节点、层、边深度值接近） | 中 | 使用 `renderOrder` 分层：层(0) < 边(1) < 节点(2)。必要时用 `polygonOffset`。 |
| 标签在正交俯视角遮挡节点 | 中 | 2D 模式下减小 yOffset 或改为节点中心内嵌。 |
| 外部形状包（AWS）无 `component2D` | 低 | `resolveShapeComponent2D()` 自动回退到 3D 组件，不崩溃。 |
| 数据模型完整性（切换后 height 丢失） | 低 | 2D 只影响渲染，store 中 height 始终保留原值。 |

---

## 执行检查清单

### Phase 1 类型和 Registry

- [ ] `ShapeDefinition` 新增 `component2D` 和 `instanced2D` 字段
- [ ] `resolveShapeComponent2D()` 实现且回退逻辑正确
- [ ] `getInstancedShapeNames2D()` 实现
- [ ] `npm run build` 编译通过

### Phase 2 2D 形状组件

- [ ] `DiamondNode2D.tsx` 创建，菱形几何体正确
- [ ] `ConeNode2D.tsx` 创建，三角形几何体正确
- [ ] `TorusNode2D.tsx` 创建，圆环几何体正确
- [ ] 8 个 shapeDefinition 文件补充 2D 配置
- [ ] `npm run build` 编译通过

### Phase 3 渲染管线适配

- [ ] FlowNode ShapeDelegate 根据 is2D 选择组件
- [ ] FlowNode 2D 模式 height 强制为 0.01
- [ ] SelectionWireframe 2D 简化为 4 条线段
- [ ] InstancedNodes 2D instanced 配置 + scaleY=0.01
- [ ] PortHandles 2D 隐藏 +-Y 端口
- [ ] FlowEdge mid Y 固定 + 箭头压扁
- [ ] FlowGraph3D 传递 is2D 给 FlowEdge
- [ ] LayerPlane 2D 视觉增强
- [ ] NodeLabel 标签位置调整
- [ ] portUtils 2D 端口选择
- [ ] Playwright 验证：切换 2D 无白屏无报错

### Phase 4 视觉打磨

- [ ] PropertiesPanel 隐藏 height 字段
- [ ] StatusBar 隐藏跨层提示
- [ ] ExportDialog 适配
- [ ] i18n 文案完整
- [ ] `npm run test` 全量通过
- [ ] `npm run build` 构建通过

### Phase 5 测试

- [ ] Registry 2D 函数单元测试
- [ ] 3 个 2D 形状组件单元测试
- [ ] viewMode 切换集成测试
- [ ] E2E 测试：2D 模式完整流程
- [ ] `npm run test` 全量通过
- [ ] `npm run build` 构建通过
