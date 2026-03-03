import { describe, it, expect } from 'vitest';
import { computeAlignment } from '../../utils/alignmentUtils';
import type { Vec3 } from '../../types';

function makePositions(entries: [string, Vec3][]): Map<string, Vec3> {
  return new Map(entries);
}

describe('computeAlignment', () => {
  it('无其他节点时不吸附', () => {
    const positions = makePositions([['a', { x: 0, y: 0, z: 0 }]]);
    const result = computeAlignment('a', { x: 1, y: 0, z: 1 }, positions, 0.3);
    expect(result.snappedPosition).toEqual({ x: 1, y: 0, z: 1 });
    expect(result.guides).toHaveLength(0);
  });

  it('X 轴对齐：拖拽节点 X 接近另一节点 X 时吸附', () => {
    const positions = makePositions([
      ['a', { x: 0, y: 0, z: 0 }],
      ['b', { x: 5, y: 0, z: 3 }],
    ]);
    const result = computeAlignment('a', { x: 5.1, y: 0, z: 1 }, positions, 0.3);
    expect(result.snappedPosition.x).toBe(5);
    expect(result.guides.some((g) => g.axis === 'x')).toBe(true);
  });

  it('Z 轴对齐：拖拽节点 Z 接近另一节点 Z 时吸附', () => {
    const positions = makePositions([
      ['a', { x: 0, y: 0, z: 0 }],
      ['b', { x: 3, y: 0, z: 5 }],
    ]);
    const result = computeAlignment('a', { x: 1, y: 0, z: 4.8 }, positions, 0.3);
    expect(result.snappedPosition.z).toBe(5);
    expect(result.guides.some((g) => g.axis === 'z')).toBe(true);
  });

  it('同时对齐 X 和 Z', () => {
    const positions = makePositions([
      ['a', { x: 0, y: 0, z: 0 }],
      ['b', { x: 5, y: 0, z: 3 }],
      ['c', { x: 2, y: 0, z: 8 }],
    ]);
    const result = computeAlignment('a', { x: 5.1, y: 0, z: 8.2 }, positions, 0.3);
    expect(result.snappedPosition.x).toBe(5);
    expect(result.snappedPosition.z).toBe(8);
    expect(result.guides).toHaveLength(2);
  });

  it('超出阈值时不吸附', () => {
    const positions = makePositions([
      ['a', { x: 0, y: 0, z: 0 }],
      ['b', { x: 5, y: 0, z: 3 }],
    ]);
    const result = computeAlignment('a', { x: 3, y: 0, z: 1 }, positions, 0.3);
    expect(result.snappedPosition.x).toBe(3);
    expect(result.snappedPosition.z).toBe(1);
    expect(result.guides).toHaveLength(0);
  });

  it('Y 坐标不受影响', () => {
    const positions = makePositions([
      ['a', { x: 0, y: 5, z: 0 }],
      ['b', { x: 3, y: 10, z: 3 }],
    ]);
    const result = computeAlignment('a', { x: 3.1, y: 5, z: 1 }, positions, 0.3);
    expect(result.snappedPosition.y).toBe(5);
  });

  it('选择最近的对齐目标', () => {
    const positions = makePositions([
      ['a', { x: 0, y: 0, z: 0 }],
      ['b', { x: 5, y: 0, z: 3 }],
      ['c', { x: 5.1, y: 0, z: 3 }],
    ]);
    // 距离 5.15: |5.15 - 5| = 0.15 < |5.15 - 5.1| = 0.05
    // 实际上 c(5.1) 更近
    const result = computeAlignment('a', { x: 5.15, y: 0, z: 1 }, positions, 0.3);
    expect(result.snappedPosition.x).toBe(5.1);
  });
});
