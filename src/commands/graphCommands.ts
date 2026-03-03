import type { Command } from '../types';
import type { FlowNode, FlowEdge, Layer } from '../types';
import type { Vec3 } from '../types';
import type { FlowStore } from '../store';

// ---------------------------------------------------------------------------
// AddNodeCommand
// ---------------------------------------------------------------------------

export class AddNodeCommand implements Command {
  readonly type = 'add-node';
  private readonly store: FlowStore;
  private readonly node: FlowNode;
  private readonly position: Vec3;

  constructor(store: FlowStore, node: FlowNode, position: Vec3) {
    this.store = store;
    this.node = node;
    this.position = position;
  }

  execute(): void {
    const s = this.store.getState();
    s.addNode(this.node);
    s.setNodePosition(this.node.id, this.position);
  }

  undo(): void {
    const s = this.store.getState();
    s.removeNode(this.node.id);
    s.removeNodePosition(this.node.id);
  }
}

// ---------------------------------------------------------------------------
// RemoveNodeCommand
// ---------------------------------------------------------------------------

export class RemoveNodeCommand implements Command {
  readonly type = 'remove-node';
  private readonly store: FlowStore;
  private readonly nodeId: string;
  private savedNode: FlowNode | undefined;
  private savedPosition: Vec3 | undefined;
  private savedEdges: FlowEdge[] = [];

  constructor(store: FlowStore, nodeId: string) {
    this.store = store;
    this.nodeId = nodeId;
  }

  execute(): void {
    const s = this.store.getState();
    // Save node data before removal
    this.savedNode = s.nodes.find((n) => n.id === this.nodeId);
    this.savedPosition = s.getEffectiveNodePositions().get(this.nodeId);
    // Save and remove connected edges
    this.savedEdges = s.edges.filter((e) => e.source === this.nodeId || e.target === this.nodeId);
    for (const edge of this.savedEdges) {
      s.removeEdge(edge.id);
    }
    s.removeNode(this.nodeId);
    s.removeNodePosition(this.nodeId);
  }

  undo(): void {
    const s = this.store.getState();
    if (this.savedNode) {
      s.addNode(this.savedNode);
    }
    if (this.savedPosition) {
      s.setNodePosition(this.nodeId, this.savedPosition);
    }
    for (const edge of this.savedEdges) {
      s.addEdge(edge);
    }
  }
}

// ---------------------------------------------------------------------------
// UpdateNodeCommand
// ---------------------------------------------------------------------------

export class UpdateNodeCommand implements Command {
  readonly type = 'update-node';
  private readonly store: FlowStore;
  readonly nodeId: string;
  private readonly updates: Partial<FlowNode>;
  private prevValues: Partial<FlowNode> | undefined;

  constructor(store: FlowStore, nodeId: string, updates: Partial<FlowNode>) {
    this.store = store;
    this.nodeId = nodeId;
    this.updates = updates;
  }

  execute(): void {
    const s = this.store.getState();
    const prev = s.updateNode(this.nodeId, this.updates);
    if (prev) {
      // Only save the keys we're changing
      const snapshot: Partial<FlowNode> = {};
      for (const key of Object.keys(this.updates) as (keyof FlowNode)[]) {
        (snapshot as Record<string, unknown>)[key] = prev[key];
      }
      this.prevValues = snapshot;
    }
  }

  undo(): void {
    if (this.prevValues) {
      const s = this.store.getState();
      s.updateNode(this.nodeId, this.prevValues);
    }
  }

  merge(prev: Command): Command | null {
    if (prev instanceof UpdateNodeCommand && prev.nodeId === this.nodeId) {
      // Merge: keep the earliest prevValues, apply latest updates
      const merged = new UpdateNodeCommand(this.store, this.nodeId, {
        ...prev.updates,
        ...this.updates,
      });
      merged.prevValues = { ...prev.prevValues, ...this.prevValues };
      // For overlapping keys, keep prev's original value
      if (prev.prevValues) {
        for (const key of Object.keys(prev.prevValues)) {
          (merged.prevValues as Record<string, unknown>)[key] = (
            prev.prevValues as Record<string, unknown>
          )[key];
        }
      }
      return merged;
    }
    return null;
  }
}

// ---------------------------------------------------------------------------
// AddEdgeCommand
// ---------------------------------------------------------------------------

export class AddEdgeCommand implements Command {
  readonly type = 'add-edge';
  private readonly store: FlowStore;
  private readonly edge: FlowEdge;

  constructor(store: FlowStore, edge: FlowEdge) {
    this.store = store;
    this.edge = edge;
  }

  execute(): void {
    this.store.getState().addEdge(this.edge);
  }

  undo(): void {
    this.store.getState().removeEdge(this.edge.id);
  }
}

// ---------------------------------------------------------------------------
// RemoveEdgeCommand
// ---------------------------------------------------------------------------

export class RemoveEdgeCommand implements Command {
  readonly type = 'remove-edge';
  private readonly store: FlowStore;
  private readonly edgeId: string;
  private savedEdge: FlowEdge | undefined;

  constructor(store: FlowStore, edgeId: string) {
    this.store = store;
    this.edgeId = edgeId;
  }

  execute(): void {
    const s = this.store.getState();
    this.savedEdge = s.edges.find((e) => e.id === this.edgeId);
    s.removeEdge(this.edgeId);
  }

  undo(): void {
    if (this.savedEdge) {
      this.store.getState().addEdge(this.savedEdge);
    }
  }
}

// ---------------------------------------------------------------------------
// UpdateEdgeCommand
// ---------------------------------------------------------------------------

export class UpdateEdgeCommand implements Command {
  readonly type = 'update-edge';
  private readonly store: FlowStore;
  readonly edgeId: string;
  private readonly updates: Partial<FlowEdge>;
  private prevValues: Partial<FlowEdge> | undefined;

  constructor(store: FlowStore, edgeId: string, updates: Partial<FlowEdge>) {
    this.store = store;
    this.edgeId = edgeId;
    this.updates = updates;
  }

  execute(): void {
    const s = this.store.getState();
    const prev = s.updateEdge(this.edgeId, this.updates);
    if (prev) {
      const snapshot: Partial<FlowEdge> = {};
      for (const key of Object.keys(this.updates) as (keyof FlowEdge)[]) {
        (snapshot as Record<string, unknown>)[key] = prev[key];
      }
      this.prevValues = snapshot;
    }
  }

  undo(): void {
    if (this.prevValues) {
      this.store.getState().updateEdge(this.edgeId, this.prevValues);
    }
  }

  merge(prev: Command): Command | null {
    if (prev instanceof UpdateEdgeCommand && prev.edgeId === this.edgeId) {
      const merged = new UpdateEdgeCommand(this.store, this.edgeId, {
        ...prev.updates,
        ...this.updates,
      });
      merged.prevValues = { ...prev.prevValues, ...this.prevValues };
      if (prev.prevValues) {
        for (const key of Object.keys(prev.prevValues)) {
          (merged.prevValues as Record<string, unknown>)[key] = (
            prev.prevValues as Record<string, unknown>
          )[key];
        }
      }
      return merged;
    }
    return null;
  }
}

// ---------------------------------------------------------------------------
// MoveWaypointCommand
// ---------------------------------------------------------------------------

export class MoveWaypointCommand implements Command {
  readonly type = 'move-waypoint';
  private readonly store: FlowStore;
  readonly edgeId: string;
  private readonly fromControlPoints: Vec3[] | undefined;
  private readonly toControlPoints: Vec3[] | undefined;

  constructor(
    store: FlowStore,
    edgeId: string,
    fromControlPoints: Vec3[] | undefined,
    toControlPoints: Vec3[] | undefined,
  ) {
    this.store = store;
    this.edgeId = edgeId;
    this.fromControlPoints = fromControlPoints;
    this.toControlPoints = toControlPoints;
  }

  execute(): void {
    this.store.getState().updateEdge(this.edgeId, { controlPoints: this.toControlPoints });
  }

  undo(): void {
    this.store.getState().updateEdge(this.edgeId, { controlPoints: this.fromControlPoints });
  }

  merge(prev: Command): Command | null {
    if (prev instanceof MoveWaypointCommand && prev.edgeId === this.edgeId) {
      return new MoveWaypointCommand(
        this.store,
        this.edgeId,
        prev.fromControlPoints,
        this.toControlPoints,
      );
    }
    return null;
  }
}

// ---------------------------------------------------------------------------
// AddLayerCommand
// ---------------------------------------------------------------------------

const LAYER_SPACING = 5;

export class AddLayerCommand implements Command {
  readonly type = 'add-layer';
  private readonly store: FlowStore;
  private readonly layer: Layer;

  constructor(store: FlowStore, layer: Layer) {
    this.store = store;
    this.layer = layer;
  }

  execute(): void {
    const s = this.store.getState();
    s.addLayer(this.layer);
    // 计算新层的 Y 位置：现有层最大 Y + 间距，确保新层立即可见
    let maxY = -LAYER_SPACING;
    for (const pos of s.layerPositions.values()) {
      if (pos.y > maxY) maxY = pos.y;
    }
    s.addBaseLayerPosition(this.layer.id, { x: 0, y: maxY + LAYER_SPACING, z: 0 });
  }

  undo(): void {
    const s = this.store.getState();
    s.removeLayer(this.layer.id);
    s.removeBaseLayerPosition(this.layer.id);
  }
}

// ---------------------------------------------------------------------------
// RemoveLayerCommand
// ---------------------------------------------------------------------------

export class RemoveLayerCommand implements Command {
  readonly type = 'remove-layer';
  private readonly store: FlowStore;
  private readonly layerId: string;
  private savedLayer: Layer | undefined;
  private savedNodes: FlowNode[] = [];
  private savedNodePositions: Array<{ id: string; pos: Vec3 }> = [];
  private savedEdges: FlowEdge[] = [];
  private savedBaseLayerPos: Vec3 | undefined;

  constructor(store: FlowStore, layerId: string) {
    this.store = store;
    this.layerId = layerId;
  }

  execute(): void {
    const s = this.store.getState();
    this.savedLayer = s.layers.find((l) => l.id === this.layerId);
    this.savedBaseLayerPos = s.layerPositions.get(this.layerId);

    // Save nodes on this layer
    this.savedNodes = s.nodes.filter((n) => n.layerId === this.layerId);
    const positions = s.getEffectiveNodePositions();
    this.savedNodePositions = this.savedNodes
      .map((n) => ({ id: n.id, pos: positions.get(n.id)! }))
      .filter((p) => p.pos !== undefined);

    // Save edges connected to any node on this layer
    const nodeIds = new Set(this.savedNodes.map((n) => n.id));
    this.savedEdges = s.edges.filter((e) => nodeIds.has(e.source) || nodeIds.has(e.target));

    // Remove edges first, then nodes, then layer (+ base position)
    for (const edge of this.savedEdges) {
      s.removeEdge(edge.id);
    }
    for (const node of this.savedNodes) {
      s.removeNode(node.id);
      s.removeNodePosition(node.id);
    }
    s.removeLayer(this.layerId);
    s.removeBaseLayerPosition(this.layerId);
  }

  undo(): void {
    const s = this.store.getState();
    if (this.savedLayer) {
      s.addLayer(this.savedLayer);
    }
    if (this.savedBaseLayerPos) {
      s.addBaseLayerPosition(this.layerId, this.savedBaseLayerPos);
    }
    for (const node of this.savedNodes) {
      s.addNode(node);
    }
    for (const { id, pos } of this.savedNodePositions) {
      s.setNodePosition(id, pos);
    }
    for (const edge of this.savedEdges) {
      s.addEdge(edge);
    }
  }
}

// ---------------------------------------------------------------------------
// UpdateLayerCommand
// ---------------------------------------------------------------------------

export class UpdateLayerCommand implements Command {
  readonly type = 'update-layer';
  private readonly store: FlowStore;
  readonly layerId: string;
  private readonly updates: Partial<Layer>;
  private prevValues: Partial<Layer> | undefined;

  constructor(store: FlowStore, layerId: string, updates: Partial<Layer>) {
    this.store = store;
    this.layerId = layerId;
    this.updates = updates;
  }

  execute(): void {
    const s = this.store.getState();
    const prev = s.updateLayer(this.layerId, this.updates);
    if (prev) {
      const snapshot: Partial<Layer> = {};
      for (const key of Object.keys(this.updates) as (keyof Layer)[]) {
        (snapshot as Record<string, unknown>)[key] = prev[key];
      }
      this.prevValues = snapshot;
    }
  }

  undo(): void {
    if (this.prevValues) {
      this.store.getState().updateLayer(this.layerId, this.prevValues);
    }
  }

  merge(prev: Command): Command | null {
    if (prev instanceof UpdateLayerCommand && prev.layerId === this.layerId) {
      const merged = new UpdateLayerCommand(this.store, this.layerId, {
        ...prev.updates,
        ...this.updates,
      });
      merged.prevValues = { ...prev.prevValues, ...this.prevValues };
      if (prev.prevValues) {
        for (const key of Object.keys(prev.prevValues)) {
          (merged.prevValues as Record<string, unknown>)[key] = (
            prev.prevValues as Record<string, unknown>
          )[key];
        }
      }
      return merged;
    }
    return null;
  }
}

// ---------------------------------------------------------------------------
// SwapLayerOrderCommand
// ---------------------------------------------------------------------------

/**
 * 交换两个层的顺序（zIndex + Y 坐标 + 节点 Y 坐标）。
 * 快照-还原模式：execute 保存快照后执行 swap，undo 从快照恢复。
 *
 * 核心改进：基于 effective 坐标计算新 base，swap 后清除受影响的 overrides
 * 避免了旧实现中 delta + override 的 double-counting 问题。
 */
export class SwapLayerOrderCommand implements Command {
  readonly type = 'swap-layer-order';
  private readonly store: FlowStore;
  private readonly layerIdA: string;
  private readonly layerIdB: string;

  // 快照数据（execute 时保存，undo 时恢复）
  private savedZIndexA = 0;
  private savedZIndexB = 0;
  private savedLayerPosA: Vec3 | undefined;
  private savedLayerPosB: Vec3 | undefined;
  private savedLayerOverA: Vec3 | undefined;
  private savedLayerOverB: Vec3 | undefined;
  private savedNodePositions = new Map<string, Vec3>();
  private savedNodeOverrides = new Map<string, Vec3>();

  constructor(store: FlowStore, layerIdA: string, layerIdB: string) {
    this.store = store;
    this.layerIdA = layerIdA;
    this.layerIdB = layerIdB;
  }

  execute(): void {
    this.saveSnapshot();
    this.doSwap();
  }

  undo(): void {
    this.restoreSnapshot();
  }

  private saveSnapshot(): void {
    const s = this.store.getState();
    const layerA = s.layers.find((l) => l.id === this.layerIdA);
    const layerB = s.layers.find((l) => l.id === this.layerIdB);
    this.savedZIndexA = layerA?.zIndex ?? 0;
    this.savedZIndexB = layerB?.zIndex ?? 0;
    this.savedLayerPosA = s.layerPositions.get(this.layerIdA);
    this.savedLayerPosB = s.layerPositions.get(this.layerIdB);
    this.savedLayerOverA = s.layerManualOverrides.get(this.layerIdA);
    this.savedLayerOverB = s.layerManualOverrides.get(this.layerIdB);

    // 保存受影响节点的 base 和 override
    this.savedNodePositions.clear();
    this.savedNodeOverrides.clear();
    for (const node of s.nodes) {
      if (node.layerId !== this.layerIdA && node.layerId !== this.layerIdB) continue;
      const base = s.nodePositions.get(node.id);
      if (base) this.savedNodePositions.set(node.id, base);
      const over = s.manualOverrides.get(node.id);
      if (over) this.savedNodeOverrides.set(node.id, over);
    }
  }

  private doSwap(): void {
    const s = this.store.getState();
    const layerA = s.layers.find((l) => l.id === this.layerIdA);
    const layerB = s.layers.find((l) => l.id === this.layerIdB);
    if (!layerA || !layerB) return;

    // 1. 读取 effective 位置
    const effLayerPositions = s.getEffectiveLayerPositions();
    const effNodePositions = s.getEffectiveNodePositions();
    const effA = effLayerPositions.get(this.layerIdA);
    const effB = effLayerPositions.get(this.layerIdB);
    if (!effA || !effB) return;

    // 2. 交换 zIndex
    s.updateLayer(this.layerIdA, { zIndex: layerB.zIndex });
    s.updateLayer(this.layerIdB, { zIndex: layerA.zIndex });

    // 3. 计算新 base 坐标（层 A 去 B 的 Y，层 B 去 A 的 Y）
    const newLayerPositions = new Map(s.layerPositions);
    newLayerPositions.set(this.layerIdA, { ...effA, y: effB.y });
    newLayerPositions.set(this.layerIdB, { ...effB, y: effA.y });

    // 4. 计算节点新 base（保持节点与层的相对 Y 偏移不变）
    const newNodePositions = new Map(s.nodePositions);
    const newManualOverrides = new Map(s.manualOverrides);

    for (const node of s.nodes) {
      if (node.layerId !== this.layerIdA && node.layerId !== this.layerIdB) continue;
      const effNodePos = effNodePositions.get(node.id);
      if (!effNodePos) continue;

      const effLayerY = node.layerId === this.layerIdA ? effA.y : effB.y;
      const targetLayerY = node.layerId === this.layerIdA ? effB.y : effA.y;
      const relativeY = effNodePos.y - effLayerY;
      const newY = targetLayerY + relativeY;

      // 新 base = effective 的 XZ + 新 Y（将 override 折入 base）
      newNodePositions.set(node.id, { x: effNodePos.x, y: newY, z: effNodePos.z });
      // 清除 override（已折入 base）
      newManualOverrides.delete(node.id);
    }

    // 5. 清除两层的 layerManualOverrides（已折入 base）
    const newLayerOverrides = new Map(s.layerManualOverrides);
    newLayerOverrides.delete(this.layerIdA);
    newLayerOverrides.delete(this.layerIdB);

    // 6. 原子更新所有坐标
    s.batchUpdatePositions({
      nodePositions: newNodePositions,
      layerPositions: newLayerPositions,
      manualOverrides: newManualOverrides,
      layerManualOverrides: newLayerOverrides,
    });
  }

  private restoreSnapshot(): void {
    const s = this.store.getState();

    // 1. 恢复 zIndex
    s.updateLayer(this.layerIdA, { zIndex: this.savedZIndexA });
    s.updateLayer(this.layerIdB, { zIndex: this.savedZIndexB });

    // 2. 恢复所有坐标 Map 的受影响条目
    const newLayerPositions = new Map(s.layerPositions);
    if (this.savedLayerPosA) newLayerPositions.set(this.layerIdA, this.savedLayerPosA);
    if (this.savedLayerPosB) newLayerPositions.set(this.layerIdB, this.savedLayerPosB);

    const newLayerOverrides = new Map(s.layerManualOverrides);
    if (this.savedLayerOverA) {
      newLayerOverrides.set(this.layerIdA, this.savedLayerOverA);
    } else {
      newLayerOverrides.delete(this.layerIdA);
    }
    if (this.savedLayerOverB) {
      newLayerOverrides.set(this.layerIdB, this.savedLayerOverB);
    } else {
      newLayerOverrides.delete(this.layerIdB);
    }

    const newNodePositions = new Map(s.nodePositions);
    const newManualOverrides = new Map(s.manualOverrides);

    // 恢复受影响节点
    for (const node of s.nodes) {
      if (node.layerId !== this.layerIdA && node.layerId !== this.layerIdB) continue;
      const savedBase = this.savedNodePositions.get(node.id);
      if (savedBase) {
        newNodePositions.set(node.id, savedBase);
      }
      const savedOver = this.savedNodeOverrides.get(node.id);
      if (savedOver) {
        newManualOverrides.set(node.id, savedOver);
      } else {
        newManualOverrides.delete(node.id);
      }
    }

    // 3. 原子更新
    s.batchUpdatePositions({
      nodePositions: newNodePositions,
      layerPositions: newLayerPositions,
      manualOverrides: newManualOverrides,
      layerManualOverrides: newLayerOverrides,
    });
  }
}
