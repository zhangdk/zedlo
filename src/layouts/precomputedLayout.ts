import type { FlowGraph, LayoutAlgorithm, LayoutResult, Vec3 } from '../types';

export class PrecomputedLayout implements LayoutAlgorithm {
  name = 'precomputed';

  compute(graph: FlowGraph): LayoutResult {
    const nodePositions = new Map<string, Vec3>();
    const layerPositions = new Map<string, Vec3>();

    const sortedLayers = [...graph.layers].sort((a, b) => a.zIndex - b.zIndex);
    const layerSpacing = 5;

    sortedLayers.forEach((layer, layerIndex) => {
      const layerY = layerIndex * layerSpacing;
      layerPositions.set(layer.id, { x: 0, y: layerY, z: 0 });

      const layerNodes = graph.nodes.filter((n) => n.layerId === layer.id);
      const totalWidth = (layerNodes.length - 1) * 4;
      const startX = -totalWidth / 2;

      layerNodes.forEach((node, nodeIndex) => {
        nodePositions.set(node.id, {
          x: startX + nodeIndex * 4,
          y: layerY,
          z: 0,
        });
      });
    });

    return { nodePositions, layerPositions };
  }
}
