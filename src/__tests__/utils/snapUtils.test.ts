import { describe, it, expect } from 'vitest';
import { snapToGrid, snapVec3ToGridXZ } from '../../utils/snapUtils';

describe('snapToGrid', () => {
  it('将值吸附到最近的网格点', () => {
    expect(snapToGrid(1.3, 1)).toBe(1);
    expect(snapToGrid(1.7, 1)).toBe(2);
    expect(snapToGrid(1.5, 1)).toBe(2);
  });

  it('步长为 0.5 时正确吸附', () => {
    expect(snapToGrid(1.3, 0.5)).toBe(1.5);
    expect(snapToGrid(1.1, 0.5)).toBe(1);
    expect(snapToGrid(2.74, 0.5)).toBe(2.5);
  });

  it('负值正确吸附', () => {
    expect(snapToGrid(-1.3, 1)).toBe(-1);
    expect(snapToGrid(-1.7, 1)).toBe(-2);
  });

  it('已在网格点上的值不变', () => {
    expect(snapToGrid(3, 1)).toBe(3);
    expect(snapToGrid(0, 1)).toBe(0);
  });

  it('步长为 2 时正确吸附', () => {
    expect(snapToGrid(3.2, 2)).toBe(4);
    expect(snapToGrid(2.8, 2)).toBe(2);
  });
});

describe('snapVec3ToGridXZ', () => {
  it('只吸附 X 和 Z，Y 保持不变', () => {
    const result = snapVec3ToGridXZ({ x: 1.3, y: 5.7, z: 2.8 }, 1);
    expect(result).toEqual({ x: 1, y: 5.7, z: 3 });
  });

  it('步长为 0.5 时正确处理', () => {
    const result = snapVec3ToGridXZ({ x: 1.3, y: 3.3, z: 0.6 }, 0.5);
    expect(result).toEqual({ x: 1.5, y: 3.3, z: 0.5 });
  });

  it('已在网格上的坐标不变', () => {
    const result = snapVec3ToGridXZ({ x: 2, y: 5, z: 4 }, 1);
    expect(result).toEqual({ x: 2, y: 5, z: 4 });
  });
});
