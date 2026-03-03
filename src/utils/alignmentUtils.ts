import type { Vec3 } from '../types';

export interface AlignmentGuide {
  axis: 'x' | 'z';
  /** 辅助线所在的 x 或 z 坐标值 */
  value: number;
  /** layer Y 高度 */
  y: number;
  /** 辅助线可视范围 [min, max] */
  extent: [number, number];
}

export interface AlignmentResult {
  snappedPosition: Vec3;
  guides: AlignmentGuide[];
}

/**
 * 计算拖拽节点与其他节点的对齐关系。
 * 在 X 和 Z 轴分别检查是否存在对齐，如果对齐则吸附并生成辅助线。
 */
export function computeAlignment(
  draggedNodeId: string,
  rawPosition: Vec3,
  allPositions: Map<string, Vec3>,
  threshold: number,
): AlignmentResult {
  const guides: AlignmentGuide[] = [];
  let snappedX = rawPosition.x;
  let snappedZ = rawPosition.z;
  let bestDeltaX = threshold;
  let bestDeltaZ = threshold;

  for (const [nodeId, pos] of allPositions) {
    if (nodeId === draggedNodeId) continue;

    // X 轴对齐检查
    const deltaX = Math.abs(rawPosition.x - pos.x);
    if (deltaX < bestDeltaX) {
      bestDeltaX = deltaX;
      snappedX = pos.x;
    }

    // Z 轴对齐检查
    const deltaZ = Math.abs(rawPosition.z - pos.z);
    if (deltaZ < bestDeltaZ) {
      bestDeltaZ = deltaZ;
      snappedZ = pos.z;
    }
  }

  // 生成 X 轴对齐辅助线（垂直线，沿 Z 方向延伸）
  if (bestDeltaX < threshold) {
    let minZ = rawPosition.z;
    let maxZ = rawPosition.z;
    for (const [nodeId, pos] of allPositions) {
      if (nodeId === draggedNodeId) continue;
      if (Math.abs(pos.x - snappedX) < 0.01) {
        minZ = Math.min(minZ, pos.z);
        maxZ = Math.max(maxZ, pos.z);
      }
    }
    guides.push({
      axis: 'x',
      value: snappedX,
      y: rawPosition.y,
      extent: [minZ - 1, maxZ + 1],
    });
  }

  // 生成 Z 轴对齐辅助线（水平线，沿 X 方向延伸）
  if (bestDeltaZ < threshold) {
    let minX = rawPosition.x;
    let maxX = rawPosition.x;
    for (const [nodeId, pos] of allPositions) {
      if (nodeId === draggedNodeId) continue;
      if (Math.abs(pos.z - snappedZ) < 0.01) {
        minX = Math.min(minX, pos.x);
        maxX = Math.max(maxX, pos.x);
      }
    }
    guides.push({
      axis: 'z',
      value: snappedZ,
      y: rawPosition.y,
      extent: [minX - 1, maxX + 1],
    });
  }

  return {
    snappedPosition: { x: snappedX, y: rawPosition.y, z: snappedZ },
    guides,
  };
}
