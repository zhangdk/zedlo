import type { FlowGraph, FlowNode, LayoutAlgorithm, LayoutResult, Vec3 } from '../types';

const LAYER_SPACING = 5;
const NODE_SPACING = 4;
const BARYCENTER_SWEEPS = 4;

/**
 * 层次布局算法（简化 Sugiyama 风格）
 *
 * 1. 按 zIndex 排序层，分配 Y 坐标
 * 2. 用 barycenter heuristic 上下扫描排列节点，减少边交叉
 * 3. 同层节点沿 X 轴等距居中排列
 */
export class HierarchicalLayout implements LayoutAlgorithm {
  name = 'hierarchical';

  compute(graph: FlowGraph): LayoutResult {
    const nodePositions = new Map<string, Vec3>();
    const layerPositions = new Map<string, Vec3>();

    if (graph.nodes.length === 0) {
      // 即使没有节点，也为层分配位置
      const sortedLayers = [...graph.layers].sort((a, b) => a.zIndex - b.zIndex);
      sortedLayers.forEach((layer, i) => {
        layerPositions.set(layer.id, { x: 0, y: i * LAYER_SPACING, z: 0 });
      });
      return { nodePositions, layerPositions };
    }

    // 确保至少有一个层（处理无层的边界情况）
    const layers =
      graph.layers.length > 0
        ? graph.layers
        : [{ id: '__default', label: 'Default', zIndex: 0, color: '#6366f1', opacity: 0.15 }];

    const sortedLayers = [...layers].sort((a, b) => a.zIndex - b.zIndex);
    const layerIdSet = new Set(sortedLayers.map((l) => l.id));

    // 分组节点到层
    const layerNodesMap = new Map<string, FlowNode[]>();
    for (const layer of sortedLayers) {
      layerNodesMap.set(layer.id, []);
    }
    for (const node of graph.nodes) {
      const targetLayer = layerIdSet.has(node.layerId) ? node.layerId : sortedLayers[0].id;
      layerNodesMap.get(targetLayer)!.push(node);
    }

    // 构建邻接表
    const neighbors = new Map<string, Set<string>>();
    for (const node of graph.nodes) {
      neighbors.set(node.id, new Set());
    }
    for (const edge of graph.edges) {
      neighbors.get(edge.source)?.add(edge.target);
      neighbors.get(edge.target)?.add(edge.source);
    }

    // 初始化节点序号
    const nodeOrder = new Map<string, number>();
    for (const [, nodes] of layerNodesMap) {
      nodes.forEach((node, i) => nodeOrder.set(node.id, i));
    }

    // Barycenter 排序扫描
    for (let sweep = 0; sweep < BARYCENTER_SWEEPS; sweep++) {
      // 向下扫描
      for (let i = 1; i < sortedLayers.length; i++) {
        const currentNodes = layerNodesMap.get(sortedLayers[i].id)!;
        const prevNodes = layerNodesMap.get(sortedLayers[i - 1].id)!;
        const prevIds = new Set(prevNodes.map((n) => n.id));
        orderByBarycenter(currentNodes, prevIds, neighbors, nodeOrder);
      }
      // 向上扫描
      for (let i = sortedLayers.length - 2; i >= 0; i--) {
        const currentNodes = layerNodesMap.get(sortedLayers[i].id)!;
        const nextNodes = layerNodesMap.get(sortedLayers[i + 1].id)!;
        const nextIds = new Set(nextNodes.map((n) => n.id));
        orderByBarycenter(currentNodes, nextIds, neighbors, nodeOrder);
      }
    }

    // 分配坐标
    sortedLayers.forEach((layer, layerIndex) => {
      const layerY = layerIndex * LAYER_SPACING;
      layerPositions.set(layer.id, { x: 0, y: layerY, z: 0 });

      const nodes = layerNodesMap.get(layer.id)!;
      // 按计算出的序号排序
      nodes.sort((a, b) => (nodeOrder.get(a.id) ?? 0) - (nodeOrder.get(b.id) ?? 0));

      const totalWidth = (nodes.length - 1) * NODE_SPACING;
      const startX = -totalWidth / 2;

      nodes.forEach((node, nodeIndex) => {
        nodePositions.set(node.id, {
          x: startX + nodeIndex * NODE_SPACING,
          y: layerY,
          z: 0,
        });
      });
    });

    return { nodePositions, layerPositions };
  }
}

/**
 * 用 barycenter heuristic 重新排列当前层的节点。
 * 每个节点的 barycenter = 相邻层中邻居节点序号的平均值。
 * 没有邻居的节点保持原序号。
 */
function orderByBarycenter(
  currentLayerNodes: FlowNode[],
  adjacentLayerIds: Set<string>,
  neighbors: Map<string, Set<string>>,
  nodeOrder: Map<string, number>,
): void {
  const barycenters = new Map<string, number>();

  for (const node of currentLayerNodes) {
    const nodeNeighbors = neighbors.get(node.id);
    if (!nodeNeighbors) {
      barycenters.set(node.id, nodeOrder.get(node.id) ?? 0);
      continue;
    }

    const adjacentNeighbors: string[] = [];
    for (const id of nodeNeighbors) {
      if (adjacentLayerIds.has(id)) {
        adjacentNeighbors.push(id);
      }
    }

    if (adjacentNeighbors.length > 0) {
      let sum = 0;
      for (const id of adjacentNeighbors) {
        sum += nodeOrder.get(id) ?? 0;
      }
      barycenters.set(node.id, sum / adjacentNeighbors.length);
    } else {
      barycenters.set(node.id, nodeOrder.get(node.id) ?? 0);
    }
  }

  // 按 barycenter 排序并更新序号
  currentLayerNodes.sort((a, b) => (barycenters.get(a.id) ?? 0) - (barycenters.get(b.id) ?? 0));
  currentLayerNodes.forEach((node, i) => {
    nodeOrder.set(node.id, i);
  });
}
