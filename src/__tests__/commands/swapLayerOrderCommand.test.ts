import { describe, it, expect, beforeEach } from 'vitest';
import { createFlowStore } from '../../store';
import type { FlowStore } from '../../store';
import { SwapLayerOrderCommand } from '../../commands';
import type { Layer, FlowNode, Vec3 } from '../../types';

function makeLayers(count: number): Layer[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `layer-${i}`,
    label: `Layer ${i}`,
    zIndex: i,
    color: '#94a3b8',
    opacity: 0.15,
  }));
}

function makeNode(id: string, layerId: string): FlowNode {
  return { id, label: id, layerId, shape: 'box', color: '#6366f1' };
}

describe('SwapLayerOrderCommand', () => {
  let store: FlowStore;

  beforeEach(() => {
    store = createFlowStore();
  });

  function setupThreeLayers() {
    const layers = makeLayers(3);
    const nodes: FlowNode[] = [
      makeNode('n0', 'layer-0'),
      makeNode('n1', 'layer-1'),
      makeNode('n2', 'layer-2'),
    ];

    const s = store.getState();
    s.loadGraph({ version: '2.0.0', layers, nodes, edges: [] });

    // 设置 base 坐标：层 Y = 0, 5, 10
    s.batchUpdatePositions({
      layerPositions: new Map<string, Vec3>([
        ['layer-0', { x: 0, y: 0, z: 0 }],
        ['layer-1', { x: 0, y: 5, z: 0 }],
        ['layer-2', { x: 0, y: 10, z: 0 }],
      ]),
      nodePositions: new Map<string, Vec3>([
        ['n0', { x: 1, y: 0, z: 1 }],
        ['n1', { x: 2, y: 5, z: 2 }],
        ['n2', { x: 3, y: 10, z: 3 }],
      ]),
    });
  }

  it('基础 swap（无 override）— 两层 Y 互换，节点 Y 跟随', () => {
    setupThreeLayers();
    const cmd = new SwapLayerOrderCommand(store, 'layer-0', 'layer-1');
    cmd.execute();

    const s = store.getState();
    const effLayers = s.getEffectiveLayerPositions();
    const effNodes = s.getEffectiveNodePositions();

    // 层 0 去到 Y=5，层 1 去到 Y=0
    expect(effLayers.get('layer-0')?.y).toBe(5);
    expect(effLayers.get('layer-1')?.y).toBe(0);
    // 层 2 不变
    expect(effLayers.get('layer-2')?.y).toBe(10);

    // 节点 XZ 不变，Y 跟随层交换
    expect(effNodes.get('n0')).toEqual({ x: 1, y: 5, z: 1 });
    expect(effNodes.get('n1')).toEqual({ x: 2, y: 0, z: 2 });
    // n2 不受影响
    expect(effNodes.get('n2')).toEqual({ x: 3, y: 10, z: 3 });

    // zIndex 也交换了
    const layerA = s.layers.find((l) => l.id === 'layer-0');
    const layerB = s.layers.find((l) => l.id === 'layer-1');
    expect(layerA?.zIndex).toBe(1);
    expect(layerB?.zIndex).toBe(0);
  });

  it('节点有 manualOverride — override 被清除，effective Y 正确', () => {
    setupThreeLayers();
    const s = store.getState();
    // n0 有手动偏移：base Y=0，override Y=0.5
    s.setNodePosition('n0', { x: 1.5, y: 0.5, z: 1 });

    const cmd = new SwapLayerOrderCommand(store, 'layer-0', 'layer-1');
    cmd.execute();

    const after = store.getState();
    const effNodes = after.getEffectiveNodePositions();
    // n0 effective 之前是 { x:1.5, y:0.5, z:1 }，相对层 Y=0 偏移 0.5
    // swap 后层 0 去到 Y=5，所以 n0 应该在 Y=5.5
    expect(effNodes.get('n0')).toEqual({ x: 1.5, y: 5.5, z: 1 });
    // override 应该被清除（折入 base）
    expect(after.manualOverrides.has('n0')).toBe(false);
  });

  it('层有 layerManualOverride — override 被清除，融入 base', () => {
    setupThreeLayers();
    const s = store.getState();
    // 层 0 手动拖到 Y=1（base 是 0）
    s.setLayerPosition('layer-0', { x: 0, y: 1, z: 0 });

    const cmd = new SwapLayerOrderCommand(store, 'layer-0', 'layer-1');
    cmd.execute();

    const after = store.getState();
    const effLayers = after.getEffectiveLayerPositions();
    // 层 0 的 effective 之前是 Y=1，层 1 的 effective 是 Y=5
    // swap 后层 0 去到 Y=5，层 1 去到 Y=1
    expect(effLayers.get('layer-0')?.y).toBe(5);
    expect(effLayers.get('layer-1')?.y).toBe(1);
    // layerManualOverrides 被清除
    expect(after.layerManualOverrides.has('layer-0')).toBe(false);
    expect(after.layerManualOverrides.has('layer-1')).toBe(false);
  });

  it('节点 + 层都有 override — 两层 override 互不干扰，结果正确', () => {
    setupThreeLayers();
    const s = store.getState();
    // 层 0 有 layer override: Y=1
    s.setLayerPosition('layer-0', { x: 0, y: 1, z: 0 });
    // n0 有 node override: Y=1.5（在层 Y=1 上偏移 0.5）
    s.setNodePosition('n0', { x: 1, y: 1.5, z: 1 });

    const cmd = new SwapLayerOrderCommand(store, 'layer-0', 'layer-1');
    cmd.execute();

    const after = store.getState();
    const effLayers = after.getEffectiveLayerPositions();
    const effNodes = after.getEffectiveNodePositions();

    // 层 0 eff 之前 Y=1 → 去 Y=5
    // 层 1 eff 之前 Y=5 → 去 Y=1
    expect(effLayers.get('layer-0')?.y).toBe(5);
    expect(effLayers.get('layer-1')?.y).toBe(1);

    // n0: node override Y=1.5，层 eff Y=1，相对偏移 = 1.5 - 1 = 0.5
    // swap 后层 0 去到 Y=5 → 新 Y = 5 + 0.5 = 5.5
    expect(effNodes.get('n0')?.y).toBe(5.5);
    // n1: eff 之前 Y=5, 层 eff Y=5, 相对偏移 0 → 新 Y = 1 + 0 = 1
    expect(effNodes.get('n1')?.y).toBe(1);
  });

  it('undo 恢复完整状态 — zIndex、base、overrides 全部恢复', () => {
    setupThreeLayers();
    const s = store.getState();
    s.setLayerPosition('layer-0', { x: 0, y: 1, z: 0 });
    s.setNodePosition('n0', { x: 1.5, y: 0.5, z: 1 });

    // 保存 execute 前状态
    const beforeLayers = s.getEffectiveLayerPositions();
    const beforeNodes = s.getEffectiveNodePositions();
    const beforeZIndexA = s.layers.find((l) => l.id === 'layer-0')?.zIndex;
    const beforeZIndexB = s.layers.find((l) => l.id === 'layer-1')?.zIndex;

    const cmd = new SwapLayerOrderCommand(store, 'layer-0', 'layer-1');
    cmd.execute();
    cmd.undo();

    const after = store.getState();
    const afterLayers = after.getEffectiveLayerPositions();
    const afterNodes = after.getEffectiveNodePositions();

    // zIndex 恢复
    expect(after.layers.find((l) => l.id === 'layer-0')?.zIndex).toBe(beforeZIndexA);
    expect(after.layers.find((l) => l.id === 'layer-1')?.zIndex).toBe(beforeZIndexB);

    // 层位置恢复
    expect(afterLayers.get('layer-0')?.y).toBe(beforeLayers.get('layer-0')?.y);
    expect(afterLayers.get('layer-1')?.y).toBe(beforeLayers.get('layer-1')?.y);

    // 节点位置恢复
    expect(afterNodes.get('n0')).toEqual(beforeNodes.get('n0'));
    expect(afterNodes.get('n1')).toEqual(beforeNodes.get('n1'));

    // overrides 恢复
    expect(after.layerManualOverrides.get('layer-0')).toEqual({ x: 0, y: 1, z: 0 });
    expect(after.manualOverrides.get('n0')).toEqual({ x: 1.5, y: 0.5, z: 1 });
  });

  it('execute → undo → redo — 最终状态与首次 execute 一致', () => {
    setupThreeLayers();

    const cmd = new SwapLayerOrderCommand(store, 'layer-0', 'layer-1');
    cmd.execute();

    // 记录 execute 后的状态
    const afterExec = store.getState();
    const execLayers = afterExec.getEffectiveLayerPositions();
    const execNodes = afterExec.getEffectiveNodePositions();
    const execLayerAY = execLayers.get('layer-0')?.y;
    const execLayerBY = execLayers.get('layer-1')?.y;
    const execNodeA = { ...execNodes.get('n0')! };
    const execNodeB = { ...execNodes.get('n1')! };

    cmd.undo();
    cmd.execute(); // redo

    const afterRedo = store.getState();
    const redoLayers = afterRedo.getEffectiveLayerPositions();
    const redoNodes = afterRedo.getEffectiveNodePositions();

    expect(redoLayers.get('layer-0')?.y).toBe(execLayerAY);
    expect(redoLayers.get('layer-1')?.y).toBe(execLayerBY);
    expect(redoNodes.get('n0')).toEqual(execNodeA);
    expect(redoNodes.get('n1')).toEqual(execNodeB);
  });

  it('空层 swap — 不报错', () => {
    const layers = makeLayers(2);
    const s = store.getState();
    s.loadGraph({ version: '2.0.0', layers, nodes: [], edges: [] });
    s.batchUpdatePositions({
      layerPositions: new Map<string, Vec3>([
        ['layer-0', { x: 0, y: 0, z: 0 }],
        ['layer-1', { x: 0, y: 5, z: 0 }],
      ]),
    });

    const cmd = new SwapLayerOrderCommand(store, 'layer-0', 'layer-1');
    expect(() => cmd.execute()).not.toThrow();

    const effLayers = store.getState().getEffectiveLayerPositions();
    expect(effLayers.get('layer-0')?.y).toBe(5);
    expect(effLayers.get('layer-1')?.y).toBe(0);

    expect(() => cmd.undo()).not.toThrow();
    const restored = store.getState().getEffectiveLayerPositions();
    expect(restored.get('layer-0')?.y).toBe(0);
    expect(restored.get('layer-1')?.y).toBe(5);
  });
});
