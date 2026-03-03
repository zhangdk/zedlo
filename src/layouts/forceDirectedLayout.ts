import type { FlowGraph, LayoutAlgorithm, LayoutResult, Vec3 } from '../types';

const LAYER_SPACING = 5;
const ITERATIONS = 200;
const INITIAL_TEMPERATURE = 2.0;
const COOLING_FACTOR = 0.95;

/**
 * 力导向布局算法（Fruchterman-Reingold 风格）
 *
 * - 只在 XZ 平面上计算力，Y 由 layer 高度决定
 * - 同层节点之间排斥力较小，不同层节点排斥力更大
 * - 边产生吸引力
 */
export class ForceDirectedLayout implements LayoutAlgorithm {
  name = 'force-directed';

  compute(graph: FlowGraph): LayoutResult {
    const nodePositions = new Map<string, Vec3>();
    const layerPositions = new Map<string, Vec3>();

    const layers =
      graph.layers.length > 0
        ? graph.layers
        : [{ id: '__default', label: 'Default', zIndex: 0, color: '#6366f1', opacity: 0.15 }];

    const sortedLayers = [...layers].sort((a, b) => a.zIndex - b.zIndex);

    // 分配层的 Y 坐标
    sortedLayers.forEach((layer, i) => {
      layerPositions.set(layer.id, { x: 0, y: i * LAYER_SPACING, z: 0 });
    });

    if (graph.nodes.length === 0) {
      return { nodePositions, layerPositions };
    }

    const layerIdSet = new Set(sortedLayers.map((l) => l.id));

    // 理想间距
    const area = graph.nodes.length * 16;
    const k = Math.sqrt(area / Math.max(graph.nodes.length, 1));

    // 初始化节点位置（圆形分布）
    const posX = new Map<string, number>();
    const posZ = new Map<string, number>();
    const nodeLayerMap = new Map<string, string>();

    graph.nodes.forEach((node, i) => {
      const angle = (2 * Math.PI * i) / graph.nodes.length;
      const radius = k * 1.5;
      posX.set(node.id, Math.cos(angle) * radius);
      posZ.set(node.id, Math.sin(angle) * radius);
      const layerId = layerIdSet.has(node.layerId) ? node.layerId : sortedLayers[0].id;
      nodeLayerMap.set(node.id, layerId);
    });

    // 构建邻接表
    const adjacency = new Set<string>();
    for (const edge of graph.edges) {
      adjacency.add(`${edge.source}|${edge.target}`);
      adjacency.add(`${edge.target}|${edge.source}`);
    }

    // 迭代计算
    let temperature = INITIAL_TEMPERATURE;

    for (let iter = 0; iter < ITERATIONS; iter++) {
      const dispX = new Map<string, number>();
      const dispZ = new Map<string, number>();

      for (const node of graph.nodes) {
        dispX.set(node.id, 0);
        dispZ.set(node.id, 0);
      }

      // 排斥力：每对节点
      for (let i = 0; i < graph.nodes.length; i++) {
        for (let j = i + 1; j < graph.nodes.length; j++) {
          const u = graph.nodes[i];
          const v = graph.nodes[j];
          const dx = (posX.get(u.id) ?? 0) - (posX.get(v.id) ?? 0);
          const dz = (posZ.get(u.id) ?? 0) - (posZ.get(v.id) ?? 0);
          const dist = Math.sqrt(dx * dx + dz * dz) + 0.01;

          // 跨层节点排斥力更大
          const sameLayer = nodeLayerMap.get(u.id) === nodeLayerMap.get(v.id);
          const repulsionScale = sameLayer ? 1.0 : 1.5;

          const force = ((k * k) / dist) * repulsionScale;
          const fx = (dx / dist) * force;
          const fz = (dz / dist) * force;

          dispX.set(u.id, (dispX.get(u.id) ?? 0) + fx);
          dispZ.set(u.id, (dispZ.get(u.id) ?? 0) + fz);
          dispX.set(v.id, (dispX.get(v.id) ?? 0) - fx);
          dispZ.set(v.id, (dispZ.get(v.id) ?? 0) - fz);
        }
      }

      // 吸引力：每条边
      for (const edge of graph.edges) {
        const dx = (posX.get(edge.source) ?? 0) - (posX.get(edge.target) ?? 0);
        const dz = (posZ.get(edge.source) ?? 0) - (posZ.get(edge.target) ?? 0);
        const dist = Math.sqrt(dx * dx + dz * dz) + 0.01;

        const force = (dist * dist) / k;
        const fx = (dx / dist) * force;
        const fz = (dz / dist) * force;

        dispX.set(edge.source, (dispX.get(edge.source) ?? 0) - fx);
        dispZ.set(edge.source, (dispZ.get(edge.source) ?? 0) - fz);
        dispX.set(edge.target, (dispX.get(edge.target) ?? 0) + fx);
        dispZ.set(edge.target, (dispZ.get(edge.target) ?? 0) + fz);
      }

      // 应用位移，受温度限制
      for (const node of graph.nodes) {
        const dx = dispX.get(node.id) ?? 0;
        const dz = dispZ.get(node.id) ?? 0;
        const dist = Math.sqrt(dx * dx + dz * dz) + 0.01;
        const clampedDist = Math.min(dist, temperature);

        posX.set(node.id, (posX.get(node.id) ?? 0) + (dx / dist) * clampedDist);
        posZ.set(node.id, (posZ.get(node.id) ?? 0) + (dz / dist) * clampedDist);
      }

      temperature *= COOLING_FACTOR;
    }

    // 写入最终位置
    for (const node of graph.nodes) {
      const layerId = nodeLayerMap.get(node.id) ?? sortedLayers[0].id;
      const layerPos = layerPositions.get(layerId);
      const y = layerPos?.y ?? 0;

      nodePositions.set(node.id, {
        x: posX.get(node.id) ?? 0,
        y,
        z: posZ.get(node.id) ?? 0,
      });
    }

    return { nodePositions, layerPositions };
  }
}
