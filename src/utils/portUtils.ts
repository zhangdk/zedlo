import type { Vec3, PortDirection, FlowNode } from '../types';

/**
 * 获取节点在指定方向的表面锚点坐标。
 * nodePos: 节点中心坐标
 * node: 节点数据（读取 width/height/depth）
 * direction: 方向
 */
export function getPortPosition(nodePos: Vec3, node: FlowNode, direction: PortDirection): Vec3 {
  const w = node.width ?? 1;
  const h = node.height ?? 1;
  const d = node.depth ?? 1;

  switch (direction) {
    case '+x':
      return { x: nodePos.x + w / 2, y: nodePos.y, z: nodePos.z };
    case '-x':
      return { x: nodePos.x - w / 2, y: nodePos.y, z: nodePos.z };
    case '+y':
      return { x: nodePos.x, y: nodePos.y + h / 2, z: nodePos.z };
    case '-y':
      return { x: nodePos.x, y: nodePos.y - h / 2, z: nodePos.z };
    case '+z':
      return { x: nodePos.x, y: nodePos.y, z: nodePos.z + d / 2 };
    case '-z':
      return { x: nodePos.x, y: nodePos.y, z: nodePos.z - d / 2 };
  }
}

/**
 * 根据 source 和 target 的相对位置，自动选择最佳端口方向。
 * 逻辑：计算 target - source 的向量，找到绝对值最大的分量对应的轴和方向。
 *
 * 对于 source 节点：选择朝向 target 的方向
 * 对于 target 节点：选择朝向 source 的方向（即 source 方向的反方向）
 */
export function autoSelectPort(
  sourcePos: Vec3,
  targetPos: Vec3,
): { sourcePort: PortDirection; targetPort: PortDirection } {
  const dx = targetPos.x - sourcePos.x;
  const dy = targetPos.y - sourcePos.y;
  const dz = targetPos.z - sourcePos.z;

  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  const az = Math.abs(dz);

  // delta 为零向量时默认 source='+x', target='-x'
  if (ax === 0 && ay === 0 && az === 0) {
    return { sourcePort: '+x', targetPort: '-x' };
  }

  let sourcePort: PortDirection;
  let targetPort: PortDirection;

  if (ax >= ay && ax >= az) {
    // x 分量最大
    sourcePort = dx > 0 ? '+x' : '-x';
    targetPort = dx > 0 ? '-x' : '+x';
  } else if (ay >= ax && ay >= az) {
    // y 分量最大
    sourcePort = dy > 0 ? '+y' : '-y';
    targetPort = dy > 0 ? '-y' : '+y';
  } else {
    // z 分量最大
    sourcePort = dz > 0 ? '+z' : '-z';
    targetPort = dz > 0 ? '-z' : '+z';
  }

  return { sourcePort, targetPort };
}

/**
 * 计算边的实际起止点（节点表面坐标）。
 * 优先使用 edge 中手动指定的 sourcePort/targetPort，否则自动选择。
 */
export function computeEdgeEndpoints(
  sourcePos: Vec3,
  targetPos: Vec3,
  sourceNode: FlowNode,
  targetNode: FlowNode,
  manualSourcePort?: PortDirection,
  manualTargetPort?: PortDirection,
): { start: Vec3; end: Vec3 } {
  const auto = autoSelectPort(sourcePos, targetPos);

  const effectiveSourcePort = manualSourcePort ?? auto.sourcePort;
  const effectiveTargetPort = manualTargetPort ?? auto.targetPort;

  const start = getPortPosition(sourcePos, sourceNode, effectiveSourcePort);
  const end = getPortPosition(targetPos, targetNode, effectiveTargetPort);

  return { start, end };
}
