import type { StateCreator } from 'zustand';

export interface SelectionSlice {
  selectedNodeIds: Set<string>;
  selectedEdgeId: string | null;
  selectedLayerId: string | null;
  hoveredNodeId: string | null;
  hoveredEdgeId: string | null;
  highlightedLayerIds: Set<string>;
  /** 当前正在编辑标签的实体 ID（"node-{id}" / "edge-{id}"），null 表示无编辑态 */
  editingLabelId: string | null;
  selectNode: (nodeId: string, multi?: boolean) => void;
  selectEdge: (edgeId: string | null) => void;
  selectLayer: (layerId: string | null) => void;
  clearSelection: () => void;
  setHoveredNode: (nodeId: string | null) => void;
  setHoveredEdge: (edgeId: string | null, layerIds?: string[]) => void;
  setHighlightedLayers: (layerIds: string[]) => void;
  setEditingLabel: (id: string | null) => void;
}

export const createSelectionSlice: StateCreator<SelectionSlice, [], [], SelectionSlice> = (
  set,
) => ({
  selectedNodeIds: new Set(),
  selectedEdgeId: null,
  selectedLayerId: null,
  hoveredNodeId: null,
  hoveredEdgeId: null,
  highlightedLayerIds: new Set(),
  editingLabelId: null,
  selectNode: (nodeId, multi = false) =>
    set((state) => {
      const next = new Set(multi ? state.selectedNodeIds : []);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      // Selecting a node clears edge/layer selection
      return { selectedNodeIds: next, selectedEdgeId: null, selectedLayerId: null };
    }),
  selectEdge: (edgeId) =>
    set({ selectedEdgeId: edgeId, selectedNodeIds: new Set(), selectedLayerId: null }),
  selectLayer: (layerId) =>
    set({ selectedLayerId: layerId, selectedNodeIds: new Set(), selectedEdgeId: null }),
  clearSelection: () =>
    set({ selectedNodeIds: new Set(), selectedEdgeId: null, selectedLayerId: null }),
  setHoveredNode: (nodeId) => set({ hoveredNodeId: nodeId }),
  setHoveredEdge: (edgeId, layerIds) =>
    set({
      hoveredEdgeId: edgeId,
      highlightedLayerIds: new Set(layerIds ?? []),
    }),
  setHighlightedLayers: (layerIds) => set({ highlightedLayerIds: new Set(layerIds) }),
  setEditingLabel: (id) => set({ editingLabelId: id }),
});
