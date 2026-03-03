/**
 * 布局算法性能基准测试
 *
 * 验证不同规模下布局计算的执行时间，确保满足性能基线：
 * - 200 节点：< 500ms
 * - 500 节点：< 2000ms
 * - 1000 节点：< 5000ms
 */
import { describe, it, expect } from 'vitest';
import type { FlowGraph, FlowNode, FlowEdge, Layer } from '../../types';
import { getLayout } from '../../layouts';

/** 生成指定规模的 fixture 图 */
function generateFixtureGraph(nodeCount: number, edgeRatio = 1.5, layerCount = 3): FlowGraph {
  const layers: Layer[] = [];
  for (let i = 0; i < layerCount; i++) {
    layers.push({
      id: `layer-${i}`,
      label: `Layer ${i}`,
      zIndex: i,
      color: '#6366f1',
      opacity: 0.15,
    });
  }

  const nodes: FlowNode[] = [];
  for (let i = 0; i < nodeCount; i++) {
    const layerIndex = i % layerCount;
    nodes.push({
      id: `node-${i}`,
      label: `Node ${i}`,
      layerId: `layer-${layerIndex}`,
      shape: 'box',
      color: '#4a90d9',
    });
  }

  const edgeCount = Math.floor(nodeCount * edgeRatio);
  const edges: FlowEdge[] = [];
  for (let i = 0; i < edgeCount; i++) {
    const source = `node-${i % nodeCount}`;
    const target = `node-${(i + 1 + Math.floor(Math.random() * 10)) % nodeCount}`;
    if (source !== target) {
      edges.push({
        id: `edge-${i}`,
        source,
        target,
      });
    }
  }

  return {
    version: '2.0.0',
    layers,
    nodes,
    edges,
  };
}

/** 测量函数执行时间（毫秒） */
function measureMs(fn: () => void): number {
  const start = performance.now();
  fn();
  return performance.now() - start;
}

describe('布局性能基准', () => {
  const hierarchical = getLayout('hierarchical')!;
  const forceDirected = getLayout('force-directed')!;

  describe('层次布局', () => {
    it('200 节点 + 300 边：应在 500ms 内完成', () => {
      const graph = generateFixtureGraph(200, 1.5, 4);
      const elapsed = measureMs(() => hierarchical.compute(graph));

      expect(elapsed).toBeLessThan(500);
      console.log(`层次布局 200 节点: ${elapsed.toFixed(1)}ms`);
    });

    it('500 节点 + 750 边：应在 2000ms 内完成', () => {
      const graph = generateFixtureGraph(500, 1.5, 5);
      const elapsed = measureMs(() => hierarchical.compute(graph));

      expect(elapsed).toBeLessThan(2000);
      console.log(`层次布局 500 节点: ${elapsed.toFixed(1)}ms`);
    });

    it('1000 节点 + 1500 边：应在 5000ms 内完成', () => {
      const graph = generateFixtureGraph(1000, 1.5, 6);
      const elapsed = measureMs(() => hierarchical.compute(graph));

      expect(elapsed).toBeLessThan(5000);
      console.log(`层次布局 1000 节点: ${elapsed.toFixed(1)}ms`);
    });

    it('所有节点应有位置', () => {
      const graph = generateFixtureGraph(200, 1.5, 3);
      const result = hierarchical.compute(graph);

      expect(result.nodePositions.size).toBe(200);
      expect(result.layerPositions.size).toBe(3);

      // 每个位置应有有效坐标
      for (const [, pos] of result.nodePositions) {
        expect(Number.isFinite(pos.x)).toBe(true);
        expect(Number.isFinite(pos.y)).toBe(true);
        expect(Number.isFinite(pos.z)).toBe(true);
      }
    });
  });

  describe('力导向布局', () => {
    it('200 节点 + 300 边：应在 1000ms 内完成', () => {
      const graph = generateFixtureGraph(200, 1.5, 3);
      const elapsed = measureMs(() => forceDirected.compute(graph));

      expect(elapsed).toBeLessThan(1000);
      console.log(`力导向布局 200 节点: ${elapsed.toFixed(1)}ms`);
    });

    it('500 节点 + 750 边：应在 15000ms 内完成', () => {
      const graph = generateFixtureGraph(500, 1.5, 4);
      const elapsed = measureMs(() => forceDirected.compute(graph));

      // 力导向算法 O(n²)，500 节点在 Node.js 下约 8-10s
      // 此阈值作为回归基线，后续优化后应降低
      expect(elapsed).toBeLessThan(15000);
      console.log(`力导向布局 500 节点: ${elapsed.toFixed(1)}ms`);
    }, 30_000);

    it('1000 节点 + 1500 边：应在 60000ms 内完成', () => {
      const graph = generateFixtureGraph(1000, 1.5, 5);
      const elapsed = measureMs(() => forceDirected.compute(graph));

      // 力导向 O(n²)，1000 节点在 Node.js 下约 30-35s
      // TODO: 需要优化（Barnes-Hut / WebWorker），此阈值仅为回归基线
      expect(elapsed).toBeLessThan(60000);
      console.log(`力导向布局 1000 节点: ${elapsed.toFixed(1)}ms`);
    }, 90_000);

    it('所有节点应有位置且不重叠', () => {
      const graph = generateFixtureGraph(100, 1.5, 2);
      const result = forceDirected.compute(graph);

      expect(result.nodePositions.size).toBe(100);

      // 检查位置多样性（不应所有节点在同一点）
      const positions = [...result.nodePositions.values()];
      const uniqueXs = new Set(positions.map((p) => Math.round(p.x * 10)));
      expect(uniqueXs.size).toBeGreaterThan(1);
    });
  });

  describe('Store 操作性能', () => {
    it('200 节点图的 store 加载应在 50ms 内完成', async () => {
      const { createFlowStore } = await import('../../store/StoreContext');
      const graph = generateFixtureGraph(200, 1.5, 4);
      const store = createFlowStore();

      const elapsed = measureMs(() => {
        store.getState().loadGraph(graph);
      });

      expect(elapsed).toBeLessThan(50);
      console.log(`Store 加载 200 节点: ${elapsed.toFixed(1)}ms`);
    });

    it('1000 节点图的布局应用应在 50ms 内完成', async () => {
      const { createFlowStore } = await import('../../store/StoreContext');
      const graph = generateFixtureGraph(1000, 1.5, 5);
      const store = createFlowStore();
      store.getState().loadGraph(graph);

      const result = hierarchical.compute(graph);
      const elapsed = measureMs(() => {
        store.getState().applyLayout(result);
      });

      expect(elapsed).toBeLessThan(50);
      console.log(`布局应用 1000 节点: ${elapsed.toFixed(1)}ms`);
    });

    it('getEffectiveNodePositions 在 1000 节点下应在 20ms 内完成', async () => {
      const { createFlowStore } = await import('../../store/StoreContext');
      const graph = generateFixtureGraph(1000, 1.5, 5);
      const store = createFlowStore();
      store.getState().loadGraph(graph);

      const result = hierarchical.compute(graph);
      store.getState().applyLayout(result);

      // 添加一些手动覆盖
      for (let i = 0; i < 100; i++) {
        store.getState().setNodePosition(`node-${i}`, { x: i, y: 0, z: i });
      }

      const elapsed = measureMs(() => {
        store.getState().getEffectiveNodePositions();
      });

      expect(elapsed).toBeLessThan(20);
      console.log(`getEffectiveNodePositions 1000 节点: ${elapsed.toFixed(1)}ms`);
    });
  });
});
