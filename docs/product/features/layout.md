# 功能规格：布局引擎

> 模块：Layout Engine
> 阶段：Phase 1 (MVP) ~ Phase 2
> 依赖：3D 查看器（viewer.md）

---

## 概述

布局引擎负责自动计算节点在 3D 空间中的坐标。Zedlo 采用三层坐标模型：FlowGraph（纯逻辑）→ LayoutResult（自动计算）→ EffectivePositions（最终渲染 = 自动 + 手动覆盖）。

布局算法通过 registry 模式注册，可插拔扩展。

---

## 用户故事

### 一、自动布局

#### LY-01 层次布局（Phase 1）

**作为** 用户，**我希望** 导入或创建图后自动按层级排列节点，**以便** 不需要手动摆放每个节点就能看到清晰的结构。

**验收标准：**
- [ ] 同一层内的节点在 XZ 平面上均匀分布，避免重叠
- [ ] 不同层的节点按层的 zIndex 分布在不同 Y 高度
- [ ] 层间距保持一致（默认 4 单位）
- [ ] 有边连接的节点倾向于靠近排列，减少边交叉
- [ ] 布局结果写入 layoutSlice.nodePositions 和 layoutSlice.layerPositions
- [ ] 布局计算在 100 节点以内应在 500ms 内完成

#### LY-02 力导向布局（Phase 2）

**作为** 用户，**我希望** 使用力导向布局让图形自组织排列，**以便** 看到节点间的自然聚类关系。

**验收标准：**
- [ ] 有边连接的节点相互吸引
- [ ] 所有节点相互排斥，防止重叠
- [ ] 同层内的节点约束在该层的 Y 高度
- [ ] 布局有动画过程（节点逐渐移动到位置），用户可中途停止
- [ ] 力导向参数可调：引力强度、排斥距离、阻尼系数

### 二、布局切换

#### LY-03 切换布局算法

**作为** 用户，**我希望** 在不同布局算法之间切换，**以便** 用最适合当前图的布局方式查看。

**验收标准：**
- [ ] 工具栏或菜单中有"布局"选择器，列出所有已注册的布局算法
- [ ] 切换前弹出确认对话框："重新布局会清除手动调整的节点位置，是否继续？"
- [ ] 确认后应用新布局，节点平滑过渡到新位置（动画）
- [ ] 取消后保持当前布局不变

#### LY-04 重新布局

**作为** 用户，**我希望** 用当前算法重新计算布局，**以便** 在添加/删除节点后让图重新排列整齐。

**验收标准：**
- [ ] 工具栏有"重新布局"按钮
- [ ] 重新布局清除所有 manualOverrides
- [ ] 重新布局前有确认提示（与切换布局相同）

### 三、手动调整

#### LY-05 手动覆盖坐标

**作为** 用户，**我希望** 拖拽节点后，手动调整的位置优先于自动布局结果，**以便** 精细调整布局。

**验收标准：**
- [ ] 拖拽节点后，新坐标写入 manualOverrides
- [ ] getEffectiveNodePositions() 返回的坐标以 manualOverrides 为准
- [ ] 未手动调整的节点仍使用自动布局坐标
- [ ] 属性面板中可以看到节点的当前坐标和是否有手动覆盖
- [ ] 提供"重置位置"操作，清除单个节点的手动覆盖

#### LY-06 Fit to View

**作为** 用户，**我希望** 一键让相机自动对准整个图的视野，**以便** 在布局变化后快速看到全貌。

**验收标准：**
- [ ] 工具栏有"适应视图"按钮
- [ ] 点击后相机平滑移动到能看到所有节点的位置和角度
- [ ] 考虑场景边界的 padding，不让节点贴着视口边缘

---

## 三层坐标模型

```
FlowGraph（纯逻辑，无坐标）
    ↓ LayoutAlgorithm.layout(graph)
LayoutResult（自动计算坐标，只读）
    ↓ manualOverrides 合并
EffectivePositions（最终渲染坐标）
```

- `layoutSlice.nodePositions: Record<nodeId, Vec3>` — 布局引擎的结果
- `layoutSlice.layerPositions: Record<layerId, number>` — 层的 Y 坐标
- `layoutSlice.manualOverrides: Record<nodeId, Vec3>` — 用户手动调整的绝对坐标
- `getEffectiveNodePositions()` — 合并 nodePositions 和 manualOverrides

---

## 布局算法接口

```typescript
interface LayoutAlgorithm {
  name: string;
  layout(graph: FlowGraph): LayoutResult;
}
```

详细布局算法开发指南见 [guides/layout-algorithm.md](../../guides/layout-algorithm.md)。

---

## 当前实现状态

> 最后更新：2026-02-23

| 用户故事 | 状态 | 说明 |
|----------|------|------|
| LY-01 层次布局 | 已完成 | 分层自动排列，同层均匀分布，边交叉最小化 |
| LY-02 力导向布局 | 已完成 | Fruchterman-Reingold 风格，400 次迭代 |
| LY-03 切换布局 | 已完成 | 属性面板下拉选择 + 确认对话框 |
| LY-04 重新布局 | 已完成 | 工具栏按钮 + 确认提示，清除 manualOverrides |
| LY-05 手动覆盖 | 已完成 | 拖拽写入 manualOverrides，属性面板可查看/重置 |
| LY-06 Fit to View | 已完成 | 工具栏按钮，相机平滑过渡到全局视图 |
