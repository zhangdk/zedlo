import type { StateCreator } from 'zustand';
import type { Vec3, LayoutResult } from '../types';

export interface LayoutSlice {
  nodePositions: Map<string, Vec3>;
  layerPositions: Map<string, Vec3>;
  manualOverrides: Map<string, Vec3>;
  layerManualOverrides: Map<string, Vec3>;
  /** 坐标版本号，每次坐标变化递增，用于触发 FlowGraph3D 重渲染 */
  positionVersion: number;
  applyLayout: (result: LayoutResult) => void;
  setNodePosition: (nodeId: string, position: Vec3) => void;
  removeNodePosition: (nodeId: string) => void;
  clearManualOverrides: () => void;
  setLayerPosition: (layerId: string, position: Vec3) => void;
  clearLayerManualOverrides: () => void;
  /** Add a single layer position to the base layout (used when adding a new layer) */
  addBaseLayerPosition: (layerId: string, position: Vec3) => void;
  /** Remove a single layer position from the base layout (used when removing a layer) */
  removeBaseLayerPosition: (layerId: string) => void;
  /** 原子批量更新坐标，一次 set() 更新所有 Map + 递增版本号 */
  batchUpdatePositions: (updates: {
    nodePositions?: Map<string, Vec3>;
    layerPositions?: Map<string, Vec3>;
    manualOverrides?: Map<string, Vec3>;
    layerManualOverrides?: Map<string, Vec3>;
  }) => void;
  /** Computed: returns effective positions = layout + manual overrides */
  getEffectiveNodePositions: () => Map<string, Vec3>;
  /** Computed: returns effective layer positions = layout + layer manual overrides */
  getEffectiveLayerPositions: () => Map<string, Vec3>;
}

export const createLayoutSlice: StateCreator<LayoutSlice, [], [], LayoutSlice> = (set, get) => ({
  nodePositions: new Map(),
  layerPositions: new Map(),
  manualOverrides: new Map(),
  layerManualOverrides: new Map(),
  positionVersion: 0,
  applyLayout: (result) =>
    set((state) => ({
      nodePositions: result.nodePositions,
      layerPositions: result.layerPositions,
      positionVersion: state.positionVersion + 1,
    })),
  setNodePosition: (nodeId, position) =>
    set((state) => ({
      manualOverrides: new Map(state.manualOverrides).set(nodeId, position),
      positionVersion: state.positionVersion + 1,
    })),
  removeNodePosition: (nodeId) =>
    set((state) => {
      const next = new Map(state.manualOverrides);
      next.delete(nodeId);
      return { manualOverrides: next, positionVersion: state.positionVersion + 1 };
    }),
  clearManualOverrides: () =>
    set((state) => ({
      manualOverrides: new Map(),
      layerManualOverrides: new Map(),
      positionVersion: state.positionVersion + 1,
    })),
  setLayerPosition: (layerId, position) => {
    const fullState = get() as unknown as { nodes?: { id: string; layerId: string }[] };
    const nodes = fullState.nodes;
    const state = get();

    // 计算层 Y 变化量
    const currentLayerPos =
      state.layerManualOverrides.get(layerId) ?? state.layerPositions.get(layerId);
    const deltaY = position.y - (currentLayerPos?.y ?? position.y);

    const newLayerOverrides = new Map(state.layerManualOverrides).set(layerId, position);

    // 同步更新该层上有 manual override 的节点 Y 坐标
    let newManualOverrides = state.manualOverrides;
    if (nodes && deltaY !== 0) {
      newManualOverrides = new Map(state.manualOverrides);
      for (const node of nodes) {
        if (node.layerId !== layerId) continue;
        const override = newManualOverrides.get(node.id);
        if (override) {
          newManualOverrides.set(node.id, {
            x: override.x,
            y: override.y + deltaY,
            z: override.z,
          });
        }
      }
    }

    set({
      layerManualOverrides: newLayerOverrides,
      manualOverrides: newManualOverrides,
      positionVersion: state.positionVersion + 1,
    });
  },
  clearLayerManualOverrides: () =>
    set((state) => ({
      layerManualOverrides: new Map(),
      positionVersion: state.positionVersion + 1,
    })),
  addBaseLayerPosition: (layerId, position) =>
    set((state) => ({
      layerPositions: new Map(state.layerPositions).set(layerId, position),
      positionVersion: state.positionVersion + 1,
    })),
  removeBaseLayerPosition: (layerId) =>
    set((state) => {
      const next = new Map(state.layerPositions);
      next.delete(layerId);
      return { layerPositions: next, positionVersion: state.positionVersion + 1 };
    }),
  batchUpdatePositions: (updates) =>
    set((state) => ({
      ...(updates.nodePositions !== undefined && { nodePositions: updates.nodePositions }),
      ...(updates.layerPositions !== undefined && { layerPositions: updates.layerPositions }),
      ...(updates.manualOverrides !== undefined && { manualOverrides: updates.manualOverrides }),
      ...(updates.layerManualOverrides !== undefined && {
        layerManualOverrides: updates.layerManualOverrides,
      }),
      positionVersion: state.positionVersion + 1,
    })),
  getEffectiveNodePositions: () => {
    const { nodePositions, manualOverrides, layerPositions, layerManualOverrides } = get();
    const effective = new Map(nodePositions);

    // 先应用手动覆盖坐标
    for (const [nodeId, pos] of manualOverrides) {
      effective.set(nodeId, pos);
    }

    // 再应用层 Y 偏移 — 仅对没有 manual override 的节点
    // 有 manual override 的节点已在 setLayerPosition 中同步更新，直接使用其绝对坐标
    if (layerManualOverrides.size > 0) {
      const nodes = (get() as unknown as { nodes: { id: string; layerId: string }[] }).nodes;
      if (nodes) {
        for (const node of nodes) {
          if (manualOverrides.has(node.id)) continue; // 已由 setLayerPosition 同步
          const layoutLayerPos = layerPositions.get(node.layerId);
          const effectiveLayerPos = layerManualOverrides.get(node.layerId);
          if (!layoutLayerPos || !effectiveLayerPos) continue;
          const nodePos = effective.get(node.id);
          if (!nodePos) continue;
          const deltaY = effectiveLayerPos.y - layoutLayerPos.y;
          if (deltaY !== 0) {
            effective.set(node.id, { x: nodePos.x, y: nodePos.y + deltaY, z: nodePos.z });
          }
        }
      }
    }

    return effective;
  },
  getEffectiveLayerPositions: () => {
    const { layerPositions, layerManualOverrides } = get();
    if (layerManualOverrides.size === 0) return layerPositions;
    const effective = new Map(layerPositions);
    for (const [layerId, pos] of layerManualOverrides) {
      effective.set(layerId, pos);
    }
    return effective;
  },
});
