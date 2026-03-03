import type { Vec3 } from '../types';

/** 将单个值吸附到最近的网格点 */
export function snapToGrid(value: number, step: number): number {
  return Math.round(value / step) * step;
}

/** 将 Vec3 的 X 和 Z 分量吸附到网格，Y 保持不变（由 layer 决定） */
export function snapVec3ToGridXZ(pos: Vec3, step: number): Vec3 {
  return { x: snapToGrid(pos.x, step), y: pos.y, z: snapToGrid(pos.z, step) };
}
