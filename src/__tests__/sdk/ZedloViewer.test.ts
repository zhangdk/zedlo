import { describe, it, expect, vi } from 'vitest';
import type { FlowGraph } from '../../types';
import { getLayout } from '../../layouts';

// Mock R3F-dependent component to avoid WebGL loading in jsdom
vi.mock('../../sdk/ZedloViewer', () => ({
  ZedloViewer: () => null,
}));

/**
 * SDK ZedloViewer 单元测试。
 *
 * 由于 ZedloViewer 是 R3F 组件（依赖 WebGL），
 * 这里测试的是 SDK 暴露的核心逻辑：
 * - 类型导出正确
 * - 布局引擎可从 SDK 层面调用
 * - FlowGraph 数据结构兼容
 */
describe('SDK core logic', () => {
  const sampleGraph: FlowGraph = {
    version: '2.0.0',
    layers: [
      { id: 'layer-1', label: 'Frontend', zIndex: 0, color: '#10b981', opacity: 0.15 },
      { id: 'layer-2', label: 'Backend', zIndex: 1, color: '#f59e0b', opacity: 0.15 },
    ],
    nodes: [
      { id: 'n1', label: 'UI', layerId: 'layer-1', shape: 'box', color: '#4a90d9' },
      { id: 'n2', label: 'API', layerId: 'layer-2', shape: 'box', color: '#4a90d9' },
      { id: 'n3', label: 'DB', layerId: 'layer-2', shape: 'cylinder', color: '#4a90d9' },
    ],
    edges: [
      { id: 'e1', source: 'n1', target: 'n2', label: 'HTTP' },
      { id: 'e2', source: 'n2', target: 'n3', label: 'SQL' },
    ],
  };

  it('FlowGraph 类型可以正确构建', () => {
    expect(sampleGraph.version).toBe('2.0.0');
    expect(sampleGraph.layers).toHaveLength(2);
    expect(sampleGraph.nodes).toHaveLength(3);
    expect(sampleGraph.edges).toHaveLength(2);
  });

  it('布局引擎可以处理 SDK 传入的 FlowGraph', () => {
    const algo = getLayout('hierarchical');
    expect(algo).toBeDefined();

    const result = algo!.compute(sampleGraph);
    expect(result.nodePositions.size).toBe(3);
    expect(result.layerPositions.size).toBe(2);

    // 每个节点都有位置
    for (const node of sampleGraph.nodes) {
      const pos = result.nodePositions.get(node.id);
      expect(pos).toBeDefined();
      expect(typeof pos!.x).toBe('number');
      expect(typeof pos!.y).toBe('number');
      expect(typeof pos!.z).toBe('number');
    }
  });

  it('力导向布局也可以处理 SDK FlowGraph', () => {
    const algo = getLayout('force-directed');
    expect(algo).toBeDefined();

    const result = algo!.compute(sampleGraph);
    expect(result.nodePositions.size).toBe(3);
  });

  it('SDK 入口模块导出正确', async () => {
    const sdk = await import('../../sdk');

    // 组件导出
    expect(sdk.ZedloViewer).toBeDefined();

    // Schema 版本
    expect(sdk.CURRENT_SCHEMA_VERSION).toBe('2.0.0');

    // 插件系统
    expect(sdk.registerPlugin).toBeDefined();
    expect(sdk.detectPlugin).toBeDefined();
    expect(sdk.getPluginByName).toBeDefined();

    // 布局系统
    expect(sdk.registerLayout).toBeDefined();
    expect(sdk.getLayout).toBeDefined();
    expect(sdk.listLayouts).toBeDefined();

    // Store 工具（高级用法）
    expect(sdk.createFlowStore).toBeDefined();
    expect(sdk.FlowStoreProvider).toBeDefined();
    expect(sdk.useFlowStore).toBeDefined();
    expect(sdk.useFlowStoreApi).toBeDefined();
  });
});
