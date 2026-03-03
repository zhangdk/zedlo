import * as THREE from 'three';
import type { Vec3 } from '../types';

/**
 * 将世界坐标投影到 canvas 像素坐标。
 * 使用 THREE.Vector3.project(camera) 转 NDC，再转为像素。
 */
export function worldToScreen(
  worldPos: Vec3,
  camera: THREE.Camera,
  canvasWidth: number,
  canvasHeight: number,
): { x: number; y: number } {
  const v = new THREE.Vector3(worldPos.x, worldPos.y, worldPos.z);
  v.project(camera);
  return {
    x: ((v.x + 1) / 2) * canvasWidth,
    y: ((-v.y + 1) / 2) * canvasHeight,
  };
}

/**
 * 将起始/结束点归一化为标准矩形 (left, top, width, height)。
 */
export function normalizeRect(
  start: { x: number; y: number },
  end: { x: number; y: number },
): { left: number; top: number; width: number; height: number } {
  const left = Math.min(start.x, end.x);
  const top = Math.min(start.y, end.y);
  return {
    left,
    top,
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  };
}

/**
 * 检查一个点是否在矩形内。
 */
export function isPointInRect(
  point: { x: number; y: number },
  rect: { left: number; top: number; width: number; height: number },
): boolean {
  return (
    point.x >= rect.left &&
    point.x <= rect.left + rect.width &&
    point.y >= rect.top &&
    point.y <= rect.top + rect.height
  );
}
