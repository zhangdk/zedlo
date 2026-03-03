/**
 * 验证层拖动时节点是否跟随移动，以及跨层拖动逻辑
 */
import { describe, it, expect } from 'vitest';
import { createFlowStore } from '../../store/StoreContext';
import { MoveNodeCommand } from '../../commands/layoutCommands';
import { UpdateNodeCommand } from '../../commands/graphCommands';
import { CompoundCommand } from '../../commands/compoundCommand';

function setupStore() {
  const store = createFlowStore();

  store.getState().loadGraph({
    version: '2.0.0',
    layers: [
      { id: 'L1', label: 'Layer 1', zIndex: 0, color: '#6366f1', opacity: 0.15 },
      { id: 'L2', label: 'Layer 2', zIndex: 1, color: '#22c55e', opacity: 0.15 },
    ],
    nodes: [
      { id: 'N1', label: 'Node 1', layerId: 'L1', shape: 'box', color: '#fff' },
      { id: 'N2', label: 'Node 2', layerId: 'L1', shape: 'box', color: '#fff' },
      { id: 'N3', label: 'Node 3', layerId: 'L2', shape: 'box', color: '#fff' },
    ],
    edges: [],
  });

  store.getState().applyLayout({
    nodePositions: new Map([
      ['N1', { x: -2, y: 0, z: 0 }],
      ['N2', { x: 2, y: 0, z: 0 }],
      ['N3', { x: 0, y: 5, z: 0 }],
    ]),
    layerPositions: new Map([
      ['L1', { x: 0, y: 0, z: 0 }],
      ['L2', { x: 0, y: 5, z: 0 }],
    ]),
  });

  return store;
}

describe('层拖动跟随', () => {
  it('拖动层时，属于该层的节点 Y 坐标应跟随变化', () => {
    const store = setupStore();

    // 拖 L1 从 Y=0 到 Y=3
    store.getState().setLayerPosition('L1', { x: 0, y: 3, z: 0 });

    const eff = store.getState().getEffectiveNodePositions();

    // N1, N2 属于 L1，应跟随到 Y=3
    expect(eff.get('N1')?.y).toBe(3);
    expect(eff.get('N2')?.y).toBe(3);
    // N3 属于 L2，不受影响
    expect(eff.get('N3')?.y).toBe(5);
  });

  it('不属于被拖层的节点不受影响', () => {
    const store = setupStore();

    store.getState().setLayerPosition('L2', { x: 0, y: 8, z: 0 });

    const eff = store.getState().getEffectiveNodePositions();

    // L1 上的节点不变
    expect(eff.get('N1')?.y).toBe(0);
    expect(eff.get('N2')?.y).toBe(0);
    // N3 跟随 L2
    expect(eff.get('N3')?.y).toBe(8);
  });

  it('节点手动拖动后再拖层，不应双重偏移', () => {
    const store = setupStore();

    // 先拖层 L1 → Y=3
    store.getState().setLayerPosition('L1', { x: 0, y: 3, z: 0 });

    // 用户水平拖动 N1（模拟 handleDrag 行为：存入 effective Y 值）
    // handleDrag 存的是 effective position（包含层偏移）
    store.getState().setNodePosition('N1', { x: 5, y: 3, z: 1 });

    // 此时 N1 effective 应该在 Y=3 (不是 Y=6)
    let eff = store.getState().getEffectiveNodePositions();
    expect(eff.get('N1')?.y).toBe(3);

    // 再拖层 L1 → Y=5
    store.getState().setLayerPosition('L1', { x: 0, y: 5, z: 0 });
    eff = store.getState().getEffectiveNodePositions();
    // N1 应该在 Y=5 (不是 Y=8)
    expect(eff.get('N1')?.y).toBe(5);
  });
});

describe('跨层拖动', () => {
  it('execute 应同时更新位置和 layerId', () => {
    const store = createFlowStore();
    const s = store.getState();

    s.loadGraph({
      version: '2.0.0',
      layers: [
        { id: 'L1', label: 'Layer 1', zIndex: 0, color: '#6366f1', opacity: 0.15 },
        { id: 'L2', label: 'Layer 2', zIndex: 1, color: '#22c55e', opacity: 0.15 },
      ],
      nodes: [
        { id: 'N1', label: 'Node 1', layerId: 'L1', shape: 'box', color: '#fff' },
      ],
      edges: [],
    });
    s.applyLayout({
      nodePositions: new Map([['N1', { x: 0, y: 0, z: 0 }]]),
      layerPositions: new Map([
        ['L1', { x: 0, y: 0, z: 0 }],
        ['L2', { x: 0, y: 5, z: 0 }],
      ]),
    });

    const from = s.getEffectiveNodePositions().get('N1')!;
    const targetEffY = s.getEffectiveLayerPositions().get('L2')!.y;
    const adjustedTo = { x: from.x, y: targetEffY, z: from.z };

    // 模拟 handleDragEnd 的跨层路径：必须用 execute
    s.execute(
      new CompoundCommand([
        new MoveNodeCommand(store, 'N1', from, adjustedTo),
        new UpdateNodeCommand(store, 'N1', { layerId: 'L2' }),
      ]),
    );

    // layerId 已更新
    const node = store.getState().nodes.find((n) => n.id === 'N1');
    expect(node?.layerId).toBe('L2');

    // 位置正确
    const eff = store.getState().getEffectiveNodePositions();
    expect(eff.get('N1')?.y).toBe(5);
  });

  it('跨层拖动可以 undo', () => {
    const store = createFlowStore();
    const s = store.getState();

    s.loadGraph({
      version: '2.0.0',
      layers: [
        { id: 'L1', label: 'Layer 1', zIndex: 0, color: '#6366f1', opacity: 0.15 },
        { id: 'L2', label: 'Layer 2', zIndex: 1, color: '#22c55e', opacity: 0.15 },
      ],
      nodes: [
        { id: 'N1', label: 'Node 1', layerId: 'L1', shape: 'box', color: '#fff' },
      ],
      edges: [],
    });
    s.applyLayout({
      nodePositions: new Map([['N1', { x: 0, y: 0, z: 0 }]]),
      layerPositions: new Map([
        ['L1', { x: 0, y: 0, z: 0 }],
        ['L2', { x: 0, y: 5, z: 0 }],
      ]),
    });

    const from = store.getState().getEffectiveNodePositions().get('N1')!;

    store.getState().execute(
      new CompoundCommand([
        new MoveNodeCommand(store, 'N1', from, { x: 0, y: 5, z: 0 }),
        new UpdateNodeCommand(store, 'N1', { layerId: 'L2' }),
      ]),
    );

    // undo
    store.getState().undo();

    const node = store.getState().nodes.find((n) => n.id === 'N1');
    expect(node?.layerId).toBe('L1');
    const eff = store.getState().getEffectiveNodePositions();
    expect(eff.get('N1')?.y).toBe(0);
  });
});
