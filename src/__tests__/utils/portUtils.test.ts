import { describe, it, expect } from 'vitest';
import { getPortPosition, autoSelectPort, computeEdgeEndpoints } from '../../utils/portUtils';
import type { FlowNode, Vec3 } from '../../types';

// Helper factory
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

describe('getPortPosition', () => {
  const center: Vec3 = { x: 0, y: 0, z: 0 };
  const node = makeNode({ width: 2, height: 4, depth: 6 });

  it('+x 方向：节点中心向右偏移 width/2', () => {
    const pos = getPortPosition(center, node, '+x');
    expect(pos).toEqual({ x: 1, y: 0, z: 0 });
  });

  it('-x 方向：节点中心向左偏移 width/2', () => {
    const pos = getPortPosition(center, node, '-x');
    expect(pos).toEqual({ x: -1, y: 0, z: 0 });
  });

  it('+y 方向：节点中心向上偏移 height/2', () => {
    const pos = getPortPosition(center, node, '+y');
    expect(pos).toEqual({ x: 0, y: 2, z: 0 });
  });

  it('-y 方向：节点中心向下偏移 height/2', () => {
    const pos = getPortPosition(center, node, '-y');
    expect(pos).toEqual({ x: 0, y: -2, z: 0 });
  });

  it('+z 方向：节点中心向前偏移 depth/2', () => {
    const pos = getPortPosition(center, node, '+z');
    expect(pos).toEqual({ x: 0, y: 0, z: 3 });
  });

  it('-z 方向：节点中心向后偏移 depth/2', () => {
    const pos = getPortPosition(center, node, '-z');
    expect(pos).toEqual({ x: 0, y: 0, z: -3 });
  });

  it('使用非零中心坐标', () => {
    const offset: Vec3 = { x: 5, y: 10, z: 15 };
    const pos = getPortPosition(offset, node, '+x');
    expect(pos).toEqual({ x: 6, y: 10, z: 15 });
  });

  it('未设置 width/height/depth 时使用默认值 1', () => {
    const defaultNode = makeNode();
    const pos = getPortPosition(center, defaultNode, '+x');
    expect(pos).toEqual({ x: 0.5, y: 0, z: 0 });
  });
});

describe('autoSelectPort', () => {
  it('target 在 source 右边（+x 方向）', () => {
    const result = autoSelectPort({ x: 0, y: 0, z: 0 }, { x: 5, y: 0, z: 0 });
    expect(result).toEqual({ sourcePort: '+x', targetPort: '-x' });
  });

  it('target 在 source 左边（-x 方向）', () => {
    const result = autoSelectPort({ x: 5, y: 0, z: 0 }, { x: 0, y: 0, z: 0 });
    expect(result).toEqual({ sourcePort: '-x', targetPort: '+x' });
  });

  it('target 在 source 上方（+y 方向）', () => {
    const result = autoSelectPort({ x: 0, y: 0, z: 0 }, { x: 0, y: 8, z: 0 });
    expect(result).toEqual({ sourcePort: '+y', targetPort: '-y' });
  });

  it('target 在 source 下方（-y 方向）', () => {
    const result = autoSelectPort({ x: 0, y: 8, z: 0 }, { x: 0, y: 0, z: 0 });
    expect(result).toEqual({ sourcePort: '-y', targetPort: '+y' });
  });

  it('target 在 source 前方（+z 方向）', () => {
    const result = autoSelectPort({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 10 });
    expect(result).toEqual({ sourcePort: '+z', targetPort: '-z' });
  });

  it('target 在 source 后方（-z 方向）', () => {
    const result = autoSelectPort({ x: 0, y: 0, z: 10 }, { x: 0, y: 0, z: 0 });
    expect(result).toEqual({ sourcePort: '-z', targetPort: '+z' });
  });

  it('对角方向：选择绝对值最大的分量（x 最大）', () => {
    const result = autoSelectPort({ x: 0, y: 0, z: 0 }, { x: 10, y: 3, z: 2 });
    expect(result).toEqual({ sourcePort: '+x', targetPort: '-x' });
  });

  it('对角方向：选择绝对值最大的分量（y 最大）', () => {
    const result = autoSelectPort({ x: 0, y: 0, z: 0 }, { x: 2, y: 10, z: 3 });
    expect(result).toEqual({ sourcePort: '+y', targetPort: '-y' });
  });

  it('对角方向：选择绝对值最大的分量（z 最大）', () => {
    const result = autoSelectPort({ x: 0, y: 0, z: 0 }, { x: 2, y: 3, z: 10 });
    expect(result).toEqual({ sourcePort: '+z', targetPort: '-z' });
  });

  it('source 和 target 重合时默认 +x/-x', () => {
    const result = autoSelectPort({ x: 5, y: 5, z: 5 }, { x: 5, y: 5, z: 5 });
    expect(result).toEqual({ sourcePort: '+x', targetPort: '-x' });
  });

  it('两轴相等时优先 x > y > z（x == y 时选 x）', () => {
    const result = autoSelectPort({ x: 0, y: 0, z: 0 }, { x: 5, y: 5, z: 0 });
    expect(result).toEqual({ sourcePort: '+x', targetPort: '-x' });
  });

  it('y == z 且均大于 x 时选 y', () => {
    const result = autoSelectPort({ x: 0, y: 0, z: 0 }, { x: 0, y: 5, z: 5 });
    expect(result).toEqual({ sourcePort: '+y', targetPort: '-y' });
  });
});

describe('computeEdgeEndpoints', () => {
  const sourceNode = makeNode({ id: 'src', width: 2, height: 2, depth: 2 });
  const targetNode = makeNode({ id: 'tgt', width: 2, height: 2, depth: 2 });
  const sourcePos: Vec3 = { x: 0, y: 0, z: 0 };
  const targetPos: Vec3 = { x: 10, y: 0, z: 0 };

  it('无手动指定时自动选择端口', () => {
    const { start, end } = computeEdgeEndpoints(sourcePos, targetPos, sourceNode, targetNode);
    // source +x 面：x=0+1=1, target -x 面：x=10-1=9
    expect(start).toEqual({ x: 1, y: 0, z: 0 });
    expect(end).toEqual({ x: 9, y: 0, z: 0 });
  });

  it('手动指定 sourcePort 时覆盖自动选择', () => {
    const { start, end } = computeEdgeEndpoints(
      sourcePos,
      targetPos,
      sourceNode,
      targetNode,
      '+y', // 手动指定 source 从顶部出发
      undefined,
    );
    expect(start).toEqual({ x: 0, y: 1, z: 0 }); // +y 面
    expect(end).toEqual({ x: 9, y: 0, z: 0 }); // 自动 -x 面
  });

  it('手动指定 targetPort 时覆盖自动选择', () => {
    const { start, end } = computeEdgeEndpoints(
      sourcePos,
      targetPos,
      sourceNode,
      targetNode,
      undefined,
      '+z', // 手动指定 target 从前面进入
    );
    expect(start).toEqual({ x: 1, y: 0, z: 0 }); // 自动 +x 面
    expect(end).toEqual({ x: 10, y: 0, z: 1 }); // +z 面
  });

  it('同时手动指定 sourcePort 和 targetPort', () => {
    const { start, end } = computeEdgeEndpoints(
      sourcePos,
      targetPos,
      sourceNode,
      targetNode,
      '-y',
      '+y',
    );
    expect(start).toEqual({ x: 0, y: -1, z: 0 }); // -y 面
    expect(end).toEqual({ x: 10, y: 1, z: 0 }); // +y 面
  });

  it('节点使用默认尺寸（width/height/depth 未设置）', () => {
    const defaultSrc = makeNode({ id: 'src' });
    const defaultTgt = makeNode({ id: 'tgt' });
    const { start, end } = computeEdgeEndpoints(sourcePos, targetPos, defaultSrc, defaultTgt);
    // 默认尺寸 1，source +x: x=0+0.5=0.5, target -x: x=10-0.5=9.5
    expect(start).toEqual({ x: 0.5, y: 0, z: 0 });
    expect(end).toEqual({ x: 9.5, y: 0, z: 0 });
  });

  it('source 和 target 重合时使用默认方向', () => {
    const samePos: Vec3 = { x: 5, y: 5, z: 5 };
    const { start, end } = computeEdgeEndpoints(samePos, samePos, sourceNode, targetNode);
    // 默认 +x/-x
    expect(start).toEqual({ x: 6, y: 5, z: 5 }); // +x 面
    expect(end).toEqual({ x: 4, y: 5, z: 5 }); // -x 面
  });

  it('不同尺寸的节点之间正确计算', () => {
    const bigNode = makeNode({ id: 'big', width: 4, height: 6, depth: 8 });
    const smallNode = makeNode({
      id: 'small',
      width: 1,
      height: 1,
      depth: 1,
    });
    const { start, end } = computeEdgeEndpoints(
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 10, z: 0 },
      bigNode,
      smallNode,
    );
    // y 分量最大，source +y 面：y=0+3=3, target -y 面：y=10-0.5=9.5
    expect(start).toEqual({ x: 0, y: 3, z: 0 });
    expect(end).toEqual({ x: 0, y: 9.5, z: 0 });
  });
});
