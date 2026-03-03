import { describe, it, expect } from 'vitest';
import { PrecomputedLayout } from '../../layouts/precomputedLayout';
import type { FlowGraph, FlowNode, Layer } from '../../types';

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

function makeGraph(overrides: Partial<FlowGraph> = {}): FlowGraph {
  return {
    version: '1.0.0',
    layers: [],
    nodes: [],
    edges: [],
    ...overrides,
  };
}

describe('PrecomputedLayout', () => {
  const layout = new PrecomputedLayout();

  it('should have name "precomputed"', () => {
    expect(layout.name).toBe('precomputed');
  });

  describe('compute()', () => {
    it('should return empty maps for an empty graph', () => {
      const result = layout.compute(makeGraph());

      expect(result.nodePositions.size).toBe(0);
      expect(result.layerPositions.size).toBe(0);
    });

    it('should position a single layer at y=0', () => {
      const graph = makeGraph({
        layers: [makeLayer({ id: 'l1', zIndex: 0 })],
      });

      const result = layout.compute(graph);

      expect(result.layerPositions.get('l1')).toEqual({ x: 0, y: 0, z: 0 });
    });

    it('should distribute single-layer nodes evenly along the X axis', () => {
      const graph = makeGraph({
        layers: [makeLayer({ id: 'l1', zIndex: 0 })],
        nodes: [
          makeNode({ id: 'n1', layerId: 'l1' }),
          makeNode({ id: 'n2', layerId: 'l1' }),
          makeNode({ id: 'n3', layerId: 'l1' }),
        ],
      });

      const result = layout.compute(graph);

      // 3 nodes: totalWidth = (3-1)*4 = 8, startX = -4
      // n1: -4, n2: 0, n3: 4
      expect(result.nodePositions.get('n1')).toEqual({ x: -4, y: 0, z: 0 });
      expect(result.nodePositions.get('n2')).toEqual({ x: 0, y: 0, z: 0 });
      expect(result.nodePositions.get('n3')).toEqual({ x: 4, y: 0, z: 0 });
    });

    it('should center a single node at x=0', () => {
      const graph = makeGraph({
        layers: [makeLayer({ id: 'l1', zIndex: 0 })],
        nodes: [makeNode({ id: 'n1', layerId: 'l1' })],
      });

      const result = layout.compute(graph);

      // 1 node: totalWidth = 0, startX = 0
      expect(result.nodePositions.get('n1')).toEqual({ x: 0, y: 0, z: 0 });
    });

    it('should sort layers by zIndex and space them by layerSpacing=5', () => {
      const graph = makeGraph({
        layers: [
          makeLayer({ id: 'l3', zIndex: 20 }),
          makeLayer({ id: 'l1', zIndex: 0 }),
          makeLayer({ id: 'l2', zIndex: 10 }),
        ],
      });

      const result = layout.compute(graph);

      // Sorted order: l1(0), l2(10), l3(20) → y = 0, 5, 10
      expect(result.layerPositions.get('l1')).toEqual({ x: 0, y: 0, z: 0 });
      expect(result.layerPositions.get('l2')).toEqual({ x: 0, y: 5, z: 0 });
      expect(result.layerPositions.get('l3')).toEqual({ x: 0, y: 10, z: 0 });
    });

    it('should assign node Y coordinate matching their layer Y', () => {
      const graph = makeGraph({
        layers: [makeLayer({ id: 'l1', zIndex: 0 }), makeLayer({ id: 'l2', zIndex: 5 })],
        nodes: [makeNode({ id: 'n1', layerId: 'l1' }), makeNode({ id: 'n2', layerId: 'l2' })],
      });

      const result = layout.compute(graph);

      // l1 → y=0, l2 → y=5
      const n1Pos = result.nodePositions.get('n1')!;
      const n2Pos = result.nodePositions.get('n2')!;
      const l1Pos = result.layerPositions.get('l1')!;
      const l2Pos = result.layerPositions.get('l2')!;

      expect(n1Pos.y).toBe(l1Pos.y);
      expect(n2Pos.y).toBe(l2Pos.y);
    });

    it('should handle multiple layers with multiple nodes each', () => {
      const graph = makeGraph({
        layers: [makeLayer({ id: 'l1', zIndex: 0 }), makeLayer({ id: 'l2', zIndex: 1 })],
        nodes: [
          makeNode({ id: 'a1', layerId: 'l1' }),
          makeNode({ id: 'a2', layerId: 'l1' }),
          makeNode({ id: 'b1', layerId: 'l2' }),
          makeNode({ id: 'b2', layerId: 'l2' }),
          makeNode({ id: 'b3', layerId: 'l2' }),
        ],
      });

      const result = layout.compute(graph);

      // Layer l1 (y=0): 2 nodes, totalWidth=4, startX=-2
      expect(result.nodePositions.get('a1')).toEqual({ x: -2, y: 0, z: 0 });
      expect(result.nodePositions.get('a2')).toEqual({ x: 2, y: 0, z: 0 });

      // Layer l2 (y=5): 3 nodes, totalWidth=8, startX=-4
      expect(result.nodePositions.get('b1')).toEqual({ x: -4, y: 5, z: 0 });
      expect(result.nodePositions.get('b2')).toEqual({ x: 0, y: 5, z: 0 });
      expect(result.nodePositions.get('b3')).toEqual({ x: 4, y: 5, z: 0 });
    });

    it('should ignore nodes with no matching layer', () => {
      const graph = makeGraph({
        layers: [makeLayer({ id: 'l1', zIndex: 0 })],
        nodes: [
          makeNode({ id: 'n1', layerId: 'l1' }),
          makeNode({ id: 'orphan', layerId: 'non-existent-layer' }),
        ],
      });

      const result = layout.compute(graph);

      // The orphan node belongs to a layer not in the layers array,
      // so it won't be positioned
      expect(result.nodePositions.has('n1')).toBe(true);
      expect(result.nodePositions.has('orphan')).toBe(false);
    });

    it('should handle a layer with no nodes', () => {
      const graph = makeGraph({
        layers: [makeLayer({ id: 'l1', zIndex: 0 }), makeLayer({ id: 'l2', zIndex: 1 })],
        nodes: [makeNode({ id: 'n1', layerId: 'l2' })],
      });

      const result = layout.compute(graph);

      // Both layers should have positions
      expect(result.layerPositions.has('l1')).toBe(true);
      expect(result.layerPositions.has('l2')).toBe(true);
      // n1 should be on l2
      expect(result.nodePositions.get('n1')?.y).toBe(5);
    });
  });
});
