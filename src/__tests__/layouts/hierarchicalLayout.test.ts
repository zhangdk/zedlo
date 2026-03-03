import { describe, it, expect } from 'vitest';
import { HierarchicalLayout } from '../../layouts/hierarchicalLayout';
import type { FlowEdge, FlowGraph, FlowNode, Layer } from '../../types';

// ── 工厂函数 ──────────────────────────────────────────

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
    source: 'n1',
    target: 'n2',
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

// ── 测试 ──────────────────────────────────────────────

describe('HierarchicalLayout', () => {
  const layout = new HierarchicalLayout();

  // ── 基础 ──────────────────────────────────────────

  describe('基础', () => {
    it('name 属性应为 "hierarchical"', () => {
      expect(layout.name).toBe('hierarchical');
    });

    it('空图（无节点无层）应返回空 Map', () => {
      const result = layout.compute(makeGraph());

      expect(result.nodePositions.size).toBe(0);
      expect(result.layerPositions.size).toBe(0);
    });

    it('只有层无节点 → 层应有位置，节点 Map 为空', () => {
      const graph = makeGraph({
        layers: [
          makeLayer({ id: 'l1', zIndex: 0 }),
          makeLayer({ id: 'l2', zIndex: 1 }),
        ],
      });

      const result = layout.compute(graph);

      expect(result.layerPositions.size).toBe(2);
      expect(result.layerPositions.get('l1')).toEqual({ x: 0, y: 0, z: 0 });
      expect(result.layerPositions.get('l2')).toEqual({ x: 0, y: 5, z: 0 });
      expect(result.nodePositions.size).toBe(0);
    });
  });

  // ── 单层 ──────────────────────────────────────────

  describe('单层', () => {
    it('单层多节点 → 节点沿 X 轴居中等距排列（间距 4）', () => {
      const graph = makeGraph({
        layers: [makeLayer({ id: 'l1', zIndex: 0 })],
        nodes: [
          makeNode({ id: 'n1', layerId: 'l1' }),
          makeNode({ id: 'n2', layerId: 'l1' }),
          makeNode({ id: 'n3', layerId: 'l1' }),
        ],
      });

      const result = layout.compute(graph);

      // 3 个节点: totalWidth = (3-1)*4 = 8, startX = -4
      expect(result.nodePositions.get('n1')).toEqual({ x: -4, y: 0, z: 0 });
      expect(result.nodePositions.get('n2')).toEqual({ x: 0, y: 0, z: 0 });
      expect(result.nodePositions.get('n3')).toEqual({ x: 4, y: 0, z: 0 });
    });

    it('单层层位置 Y 应为 0', () => {
      const graph = makeGraph({
        layers: [makeLayer({ id: 'l1', zIndex: 0 })],
        nodes: [makeNode({ id: 'n1', layerId: 'l1' })],
      });

      const result = layout.compute(graph);

      expect(result.layerPositions.get('l1')).toEqual({ x: 0, y: 0, z: 0 });
    });
  });

  // ── 多层 ──────────────────────────────────────────

  describe('多层', () => {
    it('两层 → 层间距 Y = 5', () => {
      const graph = makeGraph({
        layers: [
          makeLayer({ id: 'l1', zIndex: 0 }),
          makeLayer({ id: 'l2', zIndex: 1 }),
        ],
        nodes: [
          makeNode({ id: 'n1', layerId: 'l1' }),
          makeNode({ id: 'n2', layerId: 'l2' }),
        ],
      });

      const result = layout.compute(graph);

      expect(result.layerPositions.get('l1')!.y).toBe(0);
      expect(result.layerPositions.get('l2')!.y).toBe(5);
    });

    it('三层按 zIndex 排序 → Y = 0, 5, 10', () => {
      const graph = makeGraph({
        layers: [
          makeLayer({ id: 'l1', zIndex: 0 }),
          makeLayer({ id: 'l2', zIndex: 10 }),
          makeLayer({ id: 'l3', zIndex: 20 }),
        ],
        nodes: [
          makeNode({ id: 'n1', layerId: 'l1' }),
          makeNode({ id: 'n2', layerId: 'l2' }),
          makeNode({ id: 'n3', layerId: 'l3' }),
        ],
      });

      const result = layout.compute(graph);

      expect(result.layerPositions.get('l1')).toEqual({ x: 0, y: 0, z: 0 });
      expect(result.layerPositions.get('l2')).toEqual({ x: 0, y: 5, z: 0 });
      expect(result.layerPositions.get('l3')).toEqual({ x: 0, y: 10, z: 0 });
    });

    it('层应按 zIndex 排序（而非数组顺序）', () => {
      // 数组顺序: l3, l1, l2；zIndex 排序: l1, l2, l3
      const graph = makeGraph({
        layers: [
          makeLayer({ id: 'l3', zIndex: 20 }),
          makeLayer({ id: 'l1', zIndex: 0 }),
          makeLayer({ id: 'l2', zIndex: 10 }),
        ],
        nodes: [
          makeNode({ id: 'n1', layerId: 'l1' }),
          makeNode({ id: 'n2', layerId: 'l2' }),
          makeNode({ id: 'n3', layerId: 'l3' }),
        ],
      });

      const result = layout.compute(graph);

      // l1(zIndex=0) → y=0, l2(zIndex=10) → y=5, l3(zIndex=20) → y=10
      expect(result.layerPositions.get('l1')!.y).toBe(0);
      expect(result.layerPositions.get('l2')!.y).toBe(5);
      expect(result.layerPositions.get('l3')!.y).toBe(10);
    });
  });

  // ── 节点排列居中 ──────────────────────────────────

  describe('节点排列居中', () => {
    it('1 个节点 → x = 0', () => {
      const graph = makeGraph({
        layers: [makeLayer({ id: 'l1', zIndex: 0 })],
        nodes: [makeNode({ id: 'n1', layerId: 'l1' })],
      });

      const result = layout.compute(graph);

      // 1 个节点: totalWidth = 0, startX = 0
      expect(result.nodePositions.get('n1')!.x).toBe(0);
    });

    it('2 个节点 → x = -2, 2', () => {
      const graph = makeGraph({
        layers: [makeLayer({ id: 'l1', zIndex: 0 })],
        nodes: [
          makeNode({ id: 'n1', layerId: 'l1' }),
          makeNode({ id: 'n2', layerId: 'l1' }),
        ],
      });

      const result = layout.compute(graph);

      // 2 个节点: totalWidth = (2-1)*4 = 4, startX = -2
      expect(result.nodePositions.get('n1')!.x).toBe(-2);
      expect(result.nodePositions.get('n2')!.x).toBe(2);
    });

    it('3 个节点 → x = -4, 0, 4', () => {
      const graph = makeGraph({
        layers: [makeLayer({ id: 'l1', zIndex: 0 })],
        nodes: [
          makeNode({ id: 'n1', layerId: 'l1' }),
          makeNode({ id: 'n2', layerId: 'l1' }),
          makeNode({ id: 'n3', layerId: 'l1' }),
        ],
      });

      const result = layout.compute(graph);

      // 3 个节点: totalWidth = (3-1)*4 = 8, startX = -4
      expect(result.nodePositions.get('n1')!.x).toBe(-4);
      expect(result.nodePositions.get('n2')!.x).toBe(0);
      expect(result.nodePositions.get('n3')!.x).toBe(4);
    });
  });

  // ── Barycenter 排序 ───────────────────────────────

  describe('Barycenter 排序', () => {
    it('边连接应影响节点排列顺序以减少交叉', () => {
      // layer1: [A, B, C] (zIndex=0)
      // layer2: [D, E, F] (zIndex=1)
      // 边: A→F, B→E, C→D（交叉连接）
      // Barycenter 排序后 layer2 应变为 [F, E, D]，减少交叉
      const graph = makeGraph({
        layers: [
          makeLayer({ id: 'l1', zIndex: 0 }),
          makeLayer({ id: 'l2', zIndex: 1 }),
        ],
        nodes: [
          makeNode({ id: 'A', layerId: 'l1', label: 'A' }),
          makeNode({ id: 'B', layerId: 'l1', label: 'B' }),
          makeNode({ id: 'C', layerId: 'l1', label: 'C' }),
          makeNode({ id: 'D', layerId: 'l2', label: 'D' }),
          makeNode({ id: 'E', layerId: 'l2', label: 'E' }),
          makeNode({ id: 'F', layerId: 'l2', label: 'F' }),
        ],
        edges: [
          makeEdge({ id: 'e1', source: 'A', target: 'F' }),
          makeEdge({ id: 'e2', source: 'B', target: 'E' }),
          makeEdge({ id: 'e3', source: 'C', target: 'D' }),
        ],
      });

      const result = layout.compute(graph);

      // A(序号0)→F, B(序号1)→E, C(序号2)→D
      // Barycenter: F=0, E=1, D=2 → 排序后 [F, E, D]
      // 因此 F.x < E.x < D.x
      const fx = result.nodePositions.get('F')!.x;
      const ex = result.nodePositions.get('E')!.x;
      const dx = result.nodePositions.get('D')!.x;

      expect(fx).toBeLessThan(ex);
      expect(ex).toBeLessThan(dx);
    });

    it('排序后节点位置仍然居中且等距', () => {
      // 与上一个测试相同的图，验证排序后坐标仍然居中
      const graph = makeGraph({
        layers: [
          makeLayer({ id: 'l1', zIndex: 0 }),
          makeLayer({ id: 'l2', zIndex: 1 }),
        ],
        nodes: [
          makeNode({ id: 'A', layerId: 'l1', label: 'A' }),
          makeNode({ id: 'B', layerId: 'l1', label: 'B' }),
          makeNode({ id: 'C', layerId: 'l1', label: 'C' }),
          makeNode({ id: 'D', layerId: 'l2', label: 'D' }),
          makeNode({ id: 'E', layerId: 'l2', label: 'E' }),
          makeNode({ id: 'F', layerId: 'l2', label: 'F' }),
        ],
        edges: [
          makeEdge({ id: 'e1', source: 'A', target: 'F' }),
          makeEdge({ id: 'e2', source: 'B', target: 'E' }),
          makeEdge({ id: 'e3', source: 'C', target: 'D' }),
        ],
      });

      const result = layout.compute(graph);

      // layer2 排序后仍是 3 个节点，应为 x = -4, 0, 4
      const l2Positions = ['D', 'E', 'F']
        .map((id) => result.nodePositions.get(id)!.x)
        .sort((a, b) => a - b);

      expect(l2Positions).toEqual([-4, 0, 4]);
    });

    it('无交叉边时应保持原始顺序', () => {
      // layer1: [A, B], layer2: [C, D]
      // 边: A→C, B→D（无交叉，已是最优顺序）
      const graph = makeGraph({
        layers: [
          makeLayer({ id: 'l1', zIndex: 0 }),
          makeLayer({ id: 'l2', zIndex: 1 }),
        ],
        nodes: [
          makeNode({ id: 'A', layerId: 'l1', label: 'A' }),
          makeNode({ id: 'B', layerId: 'l1', label: 'B' }),
          makeNode({ id: 'C', layerId: 'l2', label: 'C' }),
          makeNode({ id: 'D', layerId: 'l2', label: 'D' }),
        ],
        edges: [
          makeEdge({ id: 'e1', source: 'A', target: 'C' }),
          makeEdge({ id: 'e2', source: 'B', target: 'D' }),
        ],
      });

      const result = layout.compute(graph);

      // C 连 A(序号0)，D 连 B(序号1) → C.x < D.x（保持原序）
      expect(result.nodePositions.get('C')!.x).toBeLessThan(
        result.nodePositions.get('D')!.x,
      );
    });
  });

  // ── 边界情况 ──────────────────────────────────────

  describe('边界情况', () => {
    it('节点 layerId 不匹配任何层 → 放入第一个层', () => {
      const graph = makeGraph({
        layers: [
          makeLayer({ id: 'l1', zIndex: 0 }),
          makeLayer({ id: 'l2', zIndex: 1 }),
        ],
        nodes: [
          makeNode({ id: 'n1', layerId: 'l1' }),
          makeNode({ id: 'orphan', layerId: 'non-existent-layer' }),
        ],
      });

      const result = layout.compute(graph);

      // 孤立节点应被放入第一个层（按 zIndex 排序后为 l1）
      expect(result.nodePositions.has('orphan')).toBe(true);
      // orphan 的 Y 坐标应与 l1 相同
      expect(result.nodePositions.get('orphan')!.y).toBe(
        result.layerPositions.get('l1')!.y,
      );
    });

    it('无层但有节点 → 创建虚拟默认层', () => {
      const graph = makeGraph({
        layers: [],
        nodes: [
          makeNode({ id: 'n1', layerId: 'any-layer' }),
          makeNode({ id: 'n2', layerId: 'any-layer' }),
        ],
      });

      const result = layout.compute(graph);

      // 所有节点都应获得位置
      expect(result.nodePositions.size).toBe(2);
      expect(result.nodePositions.has('n1')).toBe(true);
      expect(result.nodePositions.has('n2')).toBe(true);

      // 虚拟默认层位置 Y = 0
      expect(result.layerPositions.size).toBe(1);
      const layerY = [...result.layerPositions.values()][0].y;
      expect(layerY).toBe(0);

      // 节点 Y 坐标应与虚拟层一致
      expect(result.nodePositions.get('n1')!.y).toBe(0);
      expect(result.nodePositions.get('n2')!.y).toBe(0);
    });

    it('节点无边连接 → 保持初始顺序', () => {
      const graph = makeGraph({
        layers: [makeLayer({ id: 'l1', zIndex: 0 })],
        nodes: [
          makeNode({ id: 'n1', layerId: 'l1', label: 'First' }),
          makeNode({ id: 'n2', layerId: 'l1', label: 'Second' }),
          makeNode({ id: 'n3', layerId: 'l1', label: 'Third' }),
        ],
        edges: [], // 无边
      });

      const result = layout.compute(graph);

      // 无边意味着 barycenter 排序不改变顺序
      // 应保持原始数组顺序: n1, n2, n3
      const x1 = result.nodePositions.get('n1')!.x;
      const x2 = result.nodePositions.get('n2')!.x;
      const x3 = result.nodePositions.get('n3')!.x;

      expect(x1).toBeLessThan(x2);
      expect(x2).toBeLessThan(x3);
    });

    it('不匹配层的节点与已有节点在同一层中正确排列', () => {
      const graph = makeGraph({
        layers: [makeLayer({ id: 'l1', zIndex: 0 })],
        nodes: [
          makeNode({ id: 'n1', layerId: 'l1' }),
          makeNode({ id: 'n2', layerId: 'missing-layer' }),
        ],
      });

      const result = layout.compute(graph);

      // 两个节点都在 l1 层，应等距排列
      // 2 个节点: totalWidth = 4, startX = -2
      expect(result.nodePositions.get('n1')!.x).toBe(-2);
      expect(result.nodePositions.get('n2')!.x).toBe(2);
      // 都在同一层高度
      expect(result.nodePositions.get('n1')!.y).toBe(0);
      expect(result.nodePositions.get('n2')!.y).toBe(0);
    });
  });

  // ── 结果完整性 ────────────────────────────────────

  describe('结果完整性', () => {
    it('所有节点都应有位置', () => {
      const graph = makeGraph({
        layers: [
          makeLayer({ id: 'l1', zIndex: 0 }),
          makeLayer({ id: 'l2', zIndex: 1 }),
        ],
        nodes: [
          makeNode({ id: 'n1', layerId: 'l1' }),
          makeNode({ id: 'n2', layerId: 'l1' }),
          makeNode({ id: 'n3', layerId: 'l2' }),
          makeNode({ id: 'n4', layerId: 'l2' }),
          makeNode({ id: 'n5', layerId: 'l2' }),
        ],
        edges: [
          makeEdge({ id: 'e1', source: 'n1', target: 'n3' }),
          makeEdge({ id: 'e2', source: 'n2', target: 'n4' }),
        ],
      });

      const result = layout.compute(graph);

      // 每个节点都必须有位置
      for (const node of graph.nodes) {
        expect(result.nodePositions.has(node.id)).toBe(true);
        const pos = result.nodePositions.get(node.id)!;
        expect(typeof pos.x).toBe('number');
        expect(typeof pos.y).toBe('number');
        expect(typeof pos.z).toBe('number');
      }
    });

    it('所有层都应有位置', () => {
      const graph = makeGraph({
        layers: [
          makeLayer({ id: 'l1', zIndex: 0 }),
          makeLayer({ id: 'l2', zIndex: 5 }),
          makeLayer({ id: 'l3', zIndex: 10 }),
        ],
        nodes: [makeNode({ id: 'n1', layerId: 'l1' })],
      });

      const result = layout.compute(graph);

      // 每个层都必须有位置
      for (const layer of graph.layers) {
        expect(result.layerPositions.has(layer.id)).toBe(true);
        const pos = result.layerPositions.get(layer.id)!;
        expect(typeof pos.x).toBe('number');
        expect(typeof pos.y).toBe('number');
        expect(typeof pos.z).toBe('number');
      }
    });

    it('节点 Y 坐标应等于所属层的 Y 坐标', () => {
      const graph = makeGraph({
        layers: [
          makeLayer({ id: 'l1', zIndex: 0 }),
          makeLayer({ id: 'l2', zIndex: 3 }),
          makeLayer({ id: 'l3', zIndex: 7 }),
        ],
        nodes: [
          makeNode({ id: 'n1', layerId: 'l1' }),
          makeNode({ id: 'n2', layerId: 'l2' }),
          makeNode({ id: 'n3', layerId: 'l3' }),
          makeNode({ id: 'n4', layerId: 'l1' }),
        ],
      });

      const result = layout.compute(graph);

      // l1 → y=0, l2 → y=5, l3 → y=10
      expect(result.nodePositions.get('n1')!.y).toBe(result.layerPositions.get('l1')!.y);
      expect(result.nodePositions.get('n2')!.y).toBe(result.layerPositions.get('l2')!.y);
      expect(result.nodePositions.get('n3')!.y).toBe(result.layerPositions.get('l3')!.y);
      expect(result.nodePositions.get('n4')!.y).toBe(result.layerPositions.get('l1')!.y);
    });

    it('所有节点 z 坐标应为 0', () => {
      const graph = makeGraph({
        layers: [
          makeLayer({ id: 'l1', zIndex: 0 }),
          makeLayer({ id: 'l2', zIndex: 1 }),
        ],
        nodes: [
          makeNode({ id: 'n1', layerId: 'l1' }),
          makeNode({ id: 'n2', layerId: 'l2' }),
        ],
      });

      const result = layout.compute(graph);

      for (const [, pos] of result.nodePositions) {
        expect(pos.z).toBe(0);
      }
    });

    it('多层多节点综合场景 → 结构正确', () => {
      const graph = makeGraph({
        layers: [
          makeLayer({ id: 'l1', zIndex: 0 }),
          makeLayer({ id: 'l2', zIndex: 1 }),
        ],
        nodes: [
          makeNode({ id: 'a1', layerId: 'l1' }),
          makeNode({ id: 'a2', layerId: 'l1' }),
          makeNode({ id: 'b1', layerId: 'l2' }),
          makeNode({ id: 'b2', layerId: 'l2' }),
          makeNode({ id: 'b3', layerId: 'l2' }),
        ],
        edges: [
          makeEdge({ id: 'e1', source: 'a1', target: 'b1' }),
          makeEdge({ id: 'e2', source: 'a2', target: 'b3' }),
        ],
      });

      const result = layout.compute(graph);

      // l1 (y=0): 2 个节点，totalWidth=4, startX=-2
      expect(result.nodePositions.get('a1')!.y).toBe(0);
      expect(result.nodePositions.get('a2')!.y).toBe(0);

      // l2 (y=5): 3 个节点，totalWidth=8, startX=-4
      expect(result.nodePositions.get('b1')!.y).toBe(5);
      expect(result.nodePositions.get('b2')!.y).toBe(5);
      expect(result.nodePositions.get('b3')!.y).toBe(5);

      // l2 的 3 个节点 x 坐标集合应为 {-4, 0, 4}
      const l2Xs = ['b1', 'b2', 'b3']
        .map((id) => result.nodePositions.get(id)!.x)
        .sort((a, b) => a - b);
      expect(l2Xs).toEqual([-4, 0, 4]);
    });
  });
});
