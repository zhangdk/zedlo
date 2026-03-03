import { describe, it, expect, beforeEach } from 'vitest';
import { create } from 'zustand';
import { createGraphSlice } from '../../store/graphSlice';
import type { GraphSlice } from '../../store/graphSlice';
import type { FlowNode, FlowEdge, Layer, FlowGraph } from '../../types';

function createTestStore() {
  return create<GraphSlice>()((...a) => createGraphSlice(...a));
}

// Helper factories
function makeLayer(overrides: Partial<Layer> = {}): Layer {
  return {
    id: 'layer-1',
    label: 'Layer 1',
    zIndex: 0,
    color: '#ffffff',
    opacity: 0.5,
    ...overrides,
  };
}

function makeNode(overrides: Partial<FlowNode> = {}): FlowNode {
  return {
    id: 'node-1',
    label: 'Node 1',
    layerId: 'layer-1',
    shape: 'box',
    color: '#ff0000',
    ...overrides,
  };
}

function makeEdge(overrides: Partial<FlowEdge> = {}): FlowEdge {
  return {
    id: 'edge-1',
    source: 'node-1',
    target: 'node-2',
    ...overrides,
  };
}

describe('graphSlice', () => {
  let store: ReturnType<typeof createTestStore>;

  beforeEach(() => {
    store = createTestStore();
  });

  describe('loadGraph', () => {
    it('should load a complete FlowGraph into the store', () => {
      const graph: FlowGraph = {
        version: '1.0.0',
        layers: [makeLayer()],
        nodes: [makeNode()],
        edges: [makeEdge()],
      };

      store.getState().loadGraph(graph);

      expect(store.getState().layers).toEqual([makeLayer()]);
      expect(store.getState().nodes).toEqual([makeNode()]);
      expect(store.getState().edges).toEqual([makeEdge()]);
    });

    it('should replace existing data when loading a new graph', () => {
      store.getState().addNode(makeNode({ id: 'old-node' }));
      const graph: FlowGraph = {
        version: '1.0.0',
        layers: [],
        nodes: [makeNode({ id: 'new-node' })],
        edges: [],
      };

      store.getState().loadGraph(graph);

      expect(store.getState().nodes).toHaveLength(1);
      expect(store.getState().nodes[0].id).toBe('new-node');
    });
  });

  describe('clearGraph', () => {
    it('should clear all graph data', () => {
      store.getState().addLayer(makeLayer());
      store.getState().addNode(makeNode());
      store.getState().addEdge(makeEdge());

      store.getState().clearGraph();

      expect(store.getState().layers).toEqual([]);
      expect(store.getState().nodes).toEqual([]);
      expect(store.getState().edges).toEqual([]);
    });
  });

  // --- Node operations ---

  describe('addNode', () => {
    it('should add a node to the store', () => {
      store.getState().addNode(makeNode());
      expect(store.getState().nodes).toHaveLength(1);
      expect(store.getState().nodes[0]).toEqual(makeNode());
    });

    it('should append multiple nodes', () => {
      store.getState().addNode(makeNode({ id: 'n1' }));
      store.getState().addNode(makeNode({ id: 'n2' }));
      expect(store.getState().nodes).toHaveLength(2);
    });

    it('should fallback to first layer when layerId is invalid', () => {
      store.getState().addLayer(makeLayer({ id: 'valid-layer' }));
      store.getState().addNode(makeNode({ id: 'n1', layerId: 'non-existent' }));

      const node = store.getState().nodes[0];
      expect(node.layerId).toBe('valid-layer');
    });

    it('should keep layerId unchanged when it is valid', () => {
      store.getState().addLayer(makeLayer({ id: 'my-layer' }));
      store.getState().addNode(makeNode({ id: 'n1', layerId: 'my-layer' }));

      const node = store.getState().nodes[0];
      expect(node.layerId).toBe('my-layer');
    });

    it('should keep original layerId when no layers exist and layerId is invalid', () => {
      store.getState().addNode(makeNode({ id: 'n1', layerId: 'orphan-layer' }));

      const node = store.getState().nodes[0];
      expect(node.layerId).toBe('orphan-layer');
    });
  });

  describe('removeNode', () => {
    it('should remove an existing node and return it', () => {
      const node = makeNode({ id: 'n1' });
      store.getState().addNode(node);

      const removed = store.getState().removeNode('n1');

      expect(removed).toEqual(node);
      expect(store.getState().nodes).toHaveLength(0);
    });

    it('should return undefined when removing a non-existent node', () => {
      const removed = store.getState().removeNode('non-existent');
      expect(removed).toBeUndefined();
    });
  });

  describe('updateNode', () => {
    it('should update node properties and return the old value', () => {
      const original = makeNode({ id: 'n1', label: 'Original' });
      store.getState().addNode(original);

      const oldValue = store.getState().updateNode('n1', { label: 'Updated' });

      expect(oldValue).toEqual(original);
      expect(store.getState().nodes[0].label).toBe('Updated');
    });

    it('should return undefined when updating a non-existent node', () => {
      const oldValue = store.getState().updateNode('non-existent', { label: 'x' });
      expect(oldValue).toBeUndefined();
    });

    it('should only update specified fields', () => {
      store.getState().addNode(makeNode({ id: 'n1', label: 'L', color: '#000' }));

      store.getState().updateNode('n1', { color: '#fff' });

      const updated = store.getState().nodes[0];
      expect(updated.label).toBe('L');
      expect(updated.color).toBe('#fff');
    });
  });

  // --- Edge operations ---

  describe('addEdge', () => {
    it('should add an edge to the store', () => {
      store.getState().addEdge(makeEdge());
      expect(store.getState().edges).toHaveLength(1);
      expect(store.getState().edges[0]).toEqual(makeEdge());
    });
  });

  describe('removeEdge', () => {
    it('should remove an existing edge and return it', () => {
      const edge = makeEdge({ id: 'e1' });
      store.getState().addEdge(edge);

      const removed = store.getState().removeEdge('e1');

      expect(removed).toEqual(edge);
      expect(store.getState().edges).toHaveLength(0);
    });

    it('should return undefined when removing a non-existent edge', () => {
      const removed = store.getState().removeEdge('non-existent');
      expect(removed).toBeUndefined();
    });
  });

  describe('updateEdge', () => {
    it('should update edge properties and return the old value', () => {
      const original = makeEdge({ id: 'e1', label: 'Original' });
      store.getState().addEdge(original);

      const oldValue = store.getState().updateEdge('e1', { label: 'Updated' });

      expect(oldValue).toEqual(original);
      expect(store.getState().edges[0].label).toBe('Updated');
    });

    it('should return undefined when updating a non-existent edge', () => {
      const oldValue = store.getState().updateEdge('non-existent', { label: 'x' });
      expect(oldValue).toBeUndefined();
    });

    it('should only update specified fields', () => {
      store.getState().addEdge(makeEdge({ id: 'e1', label: 'L', color: '#000' }));

      store.getState().updateEdge('e1', { color: '#fff' });

      const updated = store.getState().edges[0];
      expect(updated.label).toBe('L');
      expect(updated.color).toBe('#fff');
    });
  });

  // --- Layer operations ---

  describe('addLayer', () => {
    it('should add a layer to the store', () => {
      store.getState().addLayer(makeLayer());
      expect(store.getState().layers).toHaveLength(1);
      expect(store.getState().layers[0]).toEqual(makeLayer());
    });
  });

  describe('removeLayer', () => {
    it('should remove an existing layer and return it', () => {
      const layer = makeLayer({ id: 'l1' });
      store.getState().addLayer(layer);

      const removed = store.getState().removeLayer('l1');

      expect(removed).toEqual(layer);
      expect(store.getState().layers).toHaveLength(0);
    });

    it('should return undefined when removing a non-existent layer', () => {
      const removed = store.getState().removeLayer('non-existent');
      expect(removed).toBeUndefined();
    });
  });

  describe('updateLayer', () => {
    it('should update layer properties and return the old value', () => {
      const original = makeLayer({ id: 'l1', label: 'Original' });
      store.getState().addLayer(original);

      const oldValue = store.getState().updateLayer('l1', { label: 'Updated' });

      expect(oldValue).toEqual(original);
      expect(store.getState().layers[0].label).toBe('Updated');
    });

    it('should return undefined when updating a non-existent layer', () => {
      const oldValue = store.getState().updateLayer('non-existent', { label: 'x' });
      expect(oldValue).toBeUndefined();
    });

    it('should only update specified fields', () => {
      store.getState().addLayer(makeLayer({ id: 'l1', label: 'L', color: '#000' }));

      store.getState().updateLayer('l1', { color: '#fff' });

      const updated = store.getState().layers[0];
      expect(updated.label).toBe('L');
      expect(updated.color).toBe('#fff');
    });
  });
});
