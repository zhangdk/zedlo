import { describe, it, expect } from 'vitest';
import { ForceDirectedLayout } from '../../layouts/forceDirectedLayout';
import type { FlowGraph } from '../../types';

function makeGraph(overrides: Partial<FlowGraph> = {}): FlowGraph {
  return {
    version: '2.0.0',
    layers: [{ id: 'layer-1', label: 'L1', zIndex: 0, color: '#fff', opacity: 0.15 }],
    nodes: [],
    edges: [],
    ...overrides,
  };
}

describe('ForceDirectedLayout', () => {
  const layout = new ForceDirectedLayout();

  it('name 为 force-directed', () => {
    expect(layout.name).toBe('force-directed');
  });

  it('空图：只返回 layer 位置', () => {
    const result = layout.compute(makeGraph());
    expect(result.nodePositions.size).toBe(0);
    expect(result.layerPositions.size).toBe(1);
  });

  it('单个节点：返回有效位置', () => {
    const result = layout.compute(
      makeGraph({
        nodes: [{ id: 'n1', label: 'N1', layerId: 'layer-1', shape: 'box', color: '#fff' }],
      }),
    );
    expect(result.nodePositions.size).toBe(1);
    const pos = result.nodePositions.get('n1')!;
    expect(pos).toBeDefined();
    expect(typeof pos.x).toBe('number');
    expect(typeof pos.z).toBe('number');
    expect(pos.y).toBe(0); // layer-1 的 Y 坐标
  });

  it('多层节点：Y 坐标由 layer 决定', () => {
    const result = layout.compute(
      makeGraph({
        layers: [
          { id: 'l1', label: 'L1', zIndex: 0, color: '#fff', opacity: 0.15 },
          { id: 'l2', label: 'L2', zIndex: 1, color: '#fff', opacity: 0.15 },
        ],
        nodes: [
          { id: 'n1', label: 'N1', layerId: 'l1', shape: 'box', color: '#fff' },
          { id: 'n2', label: 'N2', layerId: 'l2', shape: 'box', color: '#fff' },
        ],
        edges: [{ id: 'e1', source: 'n1', target: 'n2' }],
      }),
    );
    const pos1 = result.nodePositions.get('n1')!;
    const pos2 = result.nodePositions.get('n2')!;
    expect(pos1.y).toBe(0);
    expect(pos2.y).toBe(5); // LAYER_SPACING = 5
  });

  it('连接的节点比未连接的节点更近', () => {
    const graph = makeGraph({
      nodes: [
        { id: 'n1', label: 'N1', layerId: 'layer-1', shape: 'box', color: '#fff' },
        { id: 'n2', label: 'N2', layerId: 'layer-1', shape: 'box', color: '#fff' },
        { id: 'n3', label: 'N3', layerId: 'layer-1', shape: 'box', color: '#fff' },
      ],
      edges: [{ id: 'e1', source: 'n1', target: 'n2' }],
    });
    const result = layout.compute(graph);
    const p1 = result.nodePositions.get('n1')!;
    const p2 = result.nodePositions.get('n2')!;
    const p3 = result.nodePositions.get('n3')!;

    const dist12 = Math.sqrt((p1.x - p2.x) ** 2 + (p1.z - p2.z) ** 2);
    const dist13 = Math.sqrt((p1.x - p3.x) ** 2 + (p1.z - p3.z) ** 2);

    // 连接的节点间距应该小于未连接的
    expect(dist12).toBeLessThan(dist13);
  });

  it('所有节点都获得有限坐标', () => {
    const nodes = Array.from({ length: 10 }, (_, i) => ({
      id: `n${i}`,
      label: `N${i}`,
      layerId: 'layer-1',
      shape: 'box' as const,
      color: '#fff',
    }));
    const edges = Array.from({ length: 5 }, (_, i) => ({
      id: `e${i}`,
      source: `n${i}`,
      target: `n${i + 1}`,
    }));
    const result = layout.compute(makeGraph({ nodes, edges }));

    for (const [, pos] of result.nodePositions) {
      expect(Number.isFinite(pos.x)).toBe(true);
      expect(Number.isFinite(pos.y)).toBe(true);
      expect(Number.isFinite(pos.z)).toBe(true);
    }
  });
});
