import type { StateCreator } from 'zustand';
import type { FlowGraph, Layer, FlowNode, FlowEdge } from '../types';

export interface GraphSlice {
  layers: Layer[];
  nodes: FlowNode[];
  edges: FlowEdge[];
  loadGraph: (graph: FlowGraph) => void;
  clearGraph: () => void;
  // Reversible mutations — each returns enough info to construct the inverse operation
  addNode: (node: FlowNode) => void;
  removeNode: (nodeId: string) => FlowNode | undefined;
  updateNode: (nodeId: string, updates: Partial<FlowNode>) => FlowNode | undefined;
  addEdge: (edge: FlowEdge) => void;
  removeEdge: (edgeId: string) => FlowEdge | undefined;
  updateEdge: (edgeId: string, updates: Partial<FlowEdge>) => FlowEdge | undefined;
  addLayer: (layer: Layer) => void;
  removeLayer: (layerId: string) => Layer | undefined;
  updateLayer: (layerId: string, updates: Partial<Layer>) => Layer | undefined;
}

export const createGraphSlice: StateCreator<GraphSlice, [], [], GraphSlice> = (set, get) => ({
  layers: [],
  nodes: [],
  edges: [],
  loadGraph: (graph) => set({ layers: graph.layers, nodes: graph.nodes, edges: graph.edges }),
  clearGraph: () => set({ layers: [], nodes: [], edges: [] }),

  addNode: (node) =>
    set((state) => {
      const layerExists = state.layers.some((l) => l.id === node.layerId);
      const validNode = layerExists
        ? node
        : { ...node, layerId: state.layers[0]?.id ?? node.layerId };
      return { nodes: [...state.nodes, validNode] };
    }),
  removeNode: (nodeId) => {
    const prev = get().nodes.find((n) => n.id === nodeId);
    if (prev) {
      set((state) => ({ nodes: state.nodes.filter((n) => n.id !== nodeId) }));
    }
    return prev;
  },
  updateNode: (nodeId, updates) => {
    const prev = get().nodes.find((n) => n.id === nodeId);
    if (prev) {
      set((state) => ({
        nodes: state.nodes.map((n) => (n.id === nodeId ? { ...n, ...updates } : n)),
      }));
    }
    return prev;
  },

  addEdge: (edge) => set((state) => ({ edges: [...state.edges, edge] })),
  removeEdge: (edgeId) => {
    const prev = get().edges.find((e) => e.id === edgeId);
    if (prev) {
      set((state) => ({ edges: state.edges.filter((e) => e.id !== edgeId) }));
    }
    return prev;
  },
  updateEdge: (edgeId, updates) => {
    const prev = get().edges.find((e) => e.id === edgeId);
    if (prev) {
      set((state) => ({
        edges: state.edges.map((e) => (e.id === edgeId ? { ...e, ...updates } : e)),
      }));
    }
    return prev;
  },

  addLayer: (layer) => set((state) => ({ layers: [...state.layers, layer] })),
  removeLayer: (layerId) => {
    const prev = get().layers.find((l) => l.id === layerId);
    if (prev) {
      set((state) => ({ layers: state.layers.filter((l) => l.id !== layerId) }));
    }
    return prev;
  },
  updateLayer: (layerId, updates) => {
    const prev = get().layers.find((l) => l.id === layerId);
    if (prev) {
      set((state) => ({
        layers: state.layers.map((l) => (l.id === layerId ? { ...l, ...updates } : l)),
      }));
    }
    return prev;
  },
});
