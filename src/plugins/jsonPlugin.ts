import type { PluginParser, FlowGraph, FlowNode, FlowEdge, Layer } from '../types';
import { fromOpen3DFlowCore, fromOpen3DFlowPackage } from '../open3dflow/converters';
import type { Open3DFlowCore, Open3DFlowPackage } from '../open3dflow/types';

export class JsonPlugin implements PluginParser {
  name = 'json';
  extensions = ['.json'];

  detect(content: string): boolean {
    try {
      const parsed = JSON.parse(content);
      if (typeof parsed !== 'object' || parsed === null) {
        return false;
      }

      // Detect Open3DFlow formats
      if (parsed.format === 'open3dflow-core' || parsed.format === 'open3dflow-package') {
        return true;
      }

      // Detect legacy Zedlo format
      if (parsed.format === 'zedlo') {
        return true;
      }

      // Detect raw FlowGraph format (backward compatibility)
      return 'version' in parsed && 'nodes' in parsed && 'edges' in parsed;
    } catch {
      return false;
    }
  }

  parse(content: string): FlowGraph {
    const parsed = JSON.parse(content);

    // Handle Open3DFlow Package format
    if (parsed.format === 'open3dflow-package') {
      const result = fromOpen3DFlowPackage(parsed as Open3DFlowPackage);
      return result.graph;
    }

    // Handle Open3DFlow Core format
    if (parsed.format === 'open3dflow-core') {
      return fromOpen3DFlowCore(parsed as Open3DFlowCore);
    }

    // Handle legacy Zedlo format
    if (parsed.format === 'zedlo') {
      // Extract graph from legacy format
      const graph = parsed.graph as FlowGraph;
      return this.validateAndReturn(graph);
    }

    // Handle raw FlowGraph format (backward compatibility)
    return this.validateAndReturn(parsed);
  }

  private validateAndReturn(parsed: any): FlowGraph {
    const layers: Layer[] = parsed.layers ?? [];
    const nodes: FlowNode[] = parsed.nodes ?? [];
    const edges: FlowEdge[] = parsed.edges ?? [];

    // 校验层 ID 唯一性
    const layerIds = new Set<string>();
    for (const layer of layers) {
      if (layerIds.has(layer.id)) {
        throw new Error(`层 ID 重复: ${layer.id}`);
      }
      layerIds.add(layer.id);
    }

    // 校验节点 ID 唯一性
    const nodeIds = new Set<string>();
    for (const node of nodes) {
      if (nodeIds.has(node.id)) {
        throw new Error(`节点 ID 重复: ${node.id}`);
      }
      nodeIds.add(node.id);
    }

    // 校验边 ID 唯一性
    const edgeIds = new Set<string>();
    for (const edge of edges) {
      if (edgeIds.has(edge.id)) {
        throw new Error(`边 ID 重复: ${edge.id}`);
      }
      edgeIds.add(edge.id);
    }

    // 校验边引用完整性：source 和 target 必须引用已存在的节点
    for (const edge of edges) {
      if (!nodeIds.has(edge.source)) {
        throw new Error(`边 "${edge.id}" 的 source 引用了不存在的节点 "${edge.source}"`);
      }
      if (!nodeIds.has(edge.target)) {
        throw new Error(`边 "${edge.id}" 的 target 引用了不存在的节点 "${edge.target}"`);
      }
    }

    // 校验节点层引用完整性：仅当 layers 非空且节点有 layerId 时检查
    if (layers.length > 0) {
      for (const node of nodes) {
        if (node.layerId && !layerIds.has(node.layerId)) {
          throw new Error(`节点 "${node.id}" 引用了不存在的层 "${node.layerId}"`);
        }
      }
    }

    return {
      version: parsed.version ?? '1.0.0',
      layers,
      nodes,
      edges,
      ...(parsed.metadata !== undefined && { metadata: parsed.metadata }),
    };
  }
}
