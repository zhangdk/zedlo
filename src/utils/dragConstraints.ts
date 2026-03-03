import type { Vec3 } from '../types';

/** 水平拖拽时，交点距原点的最大合理距离 */
export const MAX_DRAG_RADIUS = 100;
/** 垂直拖拽（Shift）时，Y 方向最大偏移范围 */
export const MAX_Y_RANGE = 50;
/** 单帧最大位移（防止射线平行平面时交点跳跃） */
export const MAX_MOVE_PER_FRAME = 2.0;
/** 世界坐标 XZ 绝对硬限制 */
export const HARD_LIMIT_XZ = 200;
/** 世界坐标 Y 绝对硬限制 */
export const HARD_LIMIT_Y = 100;

/**
 * 方案A：水平拖拽交点合理性检查。
 * 当射线几乎平行于水平面时 intersectPlane 会返回极远交点，
 * 检查交点与当前位置的距离是否在 MAX_DRAG_RADIUS 内。
 */
export function isHorizontalIntersectionValid(
  ix: number,
  iz: number,
  originX: number,
  originZ: number,
): boolean {
  const dx = ix - originX;
  const dz = iz - originZ;
  return dx * dx + dz * dz <= MAX_DRAG_RADIUS * MAX_DRAG_RADIUS;
}

/**
 * 方案A-Y：垂直拖拽 Y 范围检查。
 * 限制垂直拖拽 Y 距原点不超过 MAX_Y_RANGE。
 */
export function isVerticalIntersectionValid(iy: number, originY: number): boolean {
  return Math.abs(iy - originY) <= MAX_Y_RANGE;
}

/**
 * 方案B：单帧位移限速。
 * 将 proposed 位置钳制到 current 的 MAX_MOVE_PER_FRAME 半径内。
 */
export function clampFrameMovement(current: Vec3, proposed: Vec3): Vec3 {
  const dx = proposed.x - current.x;
  const dy = proposed.y - current.y;
  const dz = proposed.z - current.z;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (dist <= MAX_MOVE_PER_FRAME) return proposed;
  const ratio = MAX_MOVE_PER_FRAME / dist;
  return {
    x: current.x + dx * ratio,
    y: current.y + dy * ratio,
    z: current.z + dz * ratio,
  };
}

/**
 * 方案C：绝对硬限制（最终防线）。
 * 检查位置是否在世界坐标硬限制范围内。
 */
export function isWithinWorldBounds(pos: Vec3): boolean {
  return (
    Math.abs(pos.x) <= HARD_LIMIT_XZ &&
    Math.abs(pos.y) <= HARD_LIMIT_Y &&
    Math.abs(pos.z) <= HARD_LIMIT_XZ
  );
}
