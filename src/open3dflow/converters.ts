/**
 * Open3DFlow Converter
 *
 * Bidirectional conversion between Zedlo's internal FlowGraph format
 * and the Open3DFlow standard format.
 *
 * Strategy: Keep internal types unchanged, add conversion layer at import/export boundaries.
 */

import type { FlowGraph, FlowNode, FlowEdge, Layer, Vec3 } from '../types';
import type {
  Open3DFlowCore,
  Open3DFlowPackage,
  O3DDocument,
  O3DNode,
  O3DEdge,
  O3DLayer,
  Scene,
  Camera,
} from './types';

// ============================================================================
// FlowGraph → Open3DFlow Core
// ============================================================================

/**
 * Convert internal FlowGraph to Open3DFlow Core Document
 */
export function toOpen3DFlowCore(
  graph: FlowGraph,
  options?: {
    includeScene?: boolean;
    camera?: Camera;
    nodePositions?: Record<string, Vec3>;
    layerPositions?: Record<string, Vec3>;
  },
): Open3DFlowCore {
  const document: O3DDocument = {
    id: graph.metadata?.name as string | undefined,
    title: graph.metadata?.name as string | undefined,
    description: graph.metadata?.description as string | undefined,
    metadata: graph.metadata,
    layers: graph.layers.map(convertLayerToO3D),
    nodes: graph.nodes.map(convertNodeToO3D),
    edges: graph.edges.map(convertEdgeToO3D),
    groups: [],
    annotations: [],
  };

  const core: Open3DFlowCore = {
    format: 'open3dflow-core',
    schemaVersion: '1.0.0',
    generator: {
      name: 'Zedlo',
      version: graph.version,
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    document,
  };

  // Add scene if requested
  if (
    options?.includeScene &&
    (options.nodePositions || options.layerPositions || options.camera)
  ) {
    core.scene = buildScene(options);
  }

  return core;
}

function buildScene(options: {
  camera?: Camera;
  nodePositions?: Record<string, Vec3>;
  layerPositions?: Record<string, Vec3>;
}): Scene {
  const scene: Scene = {
    coordinateSystem: 'right-handed-y-up',
    unit: 'world',
  };

  if (options.nodePositions) {
    scene.nodeTransforms = {};
    for (const [id, pos] of Object.entries(options.nodePositions)) {
      scene.nodeTransforms[id] = { position: pos };
    }
  }

  if (options.layerPositions) {
    scene.layerTransforms = {};
    for (const [id, pos] of Object.entries(options.layerPositions)) {
      scene.layerTransforms[id] = { position: pos };
    }
  }

  if (options.camera) {
    scene.views = [
      {
        id: 'default',
        label: 'Default View',
        camera: options.camera,
      },
    ];
  }

  return scene;
}

function convertLayerToO3D(layer: Layer): O3DLayer {
  return {
    id: layer.id,
    label: layer.label,
    order: layer.zIndex,
    visible: layer.visible ?? true,
    locked: layer.locked ?? false,
    style: {
      fill: layer.color,
      opacity: layer.opacity,
    },
  };
}

function convertNodeToO3D(node: FlowNode): O3DNode {
  const o3dNode: O3DNode = {
    id: node.id,
    type: inferNodeType(node.shape),
    label: node.label,
    layer: node.layerId,
    shapeRef: `core/${node.shape}`,
    fallbackShapeRef: 'core/box',
  };

  // Size
  if (node.width !== undefined && node.height !== undefined && node.depth !== undefined) {
    o3dNode.size = {
      x: node.width,
      y: node.height,
      z: node.depth,
    };
  }

  // Style
  const style: Record<string, unknown> = {
    fill: node.color,
  };

  if (node.style?.opacity !== undefined || node.opacity !== undefined) {
    style.opacity = node.style?.opacity ?? node.opacity;
  }

  if (node.style?.emissive || node.emissive) {
    style.materialHint = 'emissive';
    style.emissive = node.style?.emissive ?? node.emissive;
    if (node.style?.emissiveIntensity !== undefined || node.emissiveIntensity !== undefined) {
      style.emissiveIntensity = node.style?.emissiveIntensity ?? node.emissiveIntensity;
    }
  }

  // Text style → style.label
  if (node.textStyle) {
    style.label = node.textStyle;
  }

  o3dNode.style = style;

  // Metadata
  if (node.metadata) {
    o3dNode.metadata = node.metadata;
  }

  return o3dNode;
}

function inferNodeType(shape: string): string {
  const typeMap: Record<string, string> = {
    box: 'process',
    sphere: 'actor',
    diamond: 'decision',
    cylinder: 'database',
    cone: 'external',
    torus: 'queue',
    'rounded-box': 'service',
    capsule: 'storage',
  };
  return typeMap[shape] || 'process';
}

function convertEdgeToO3D(edge: FlowEdge): O3DEdge {
  const o3dEdge: O3DEdge = {
    id: edge.id,
    source: {
      node: edge.source,
      port: edge.sourcePort,
    },
    target: {
      node: edge.target,
      port: edge.targetPort,
    },
    directed: true,
  };

  if (edge.label) {
    o3dEdge.label = edge.label;
  }

  // Style
  const style: Record<string, unknown> = {};
  if (edge.color) {
    style.stroke = edge.color;
  }
  if (edge.style?.lineWidth !== undefined) {
    style.strokeWidth = edge.style.lineWidth;
  }
  if (edge.style?.dashArray) {
    style.dashArray = edge.style.dashArray;
  }
  if (edge.textStyle) {
    style.label = edge.textStyle;
  }
  if (Object.keys(style).length > 0) {
    o3dEdge.style = style;
  }

  // Routing
  if (edge.controlPoints && edge.controlPoints.length > 0) {
    o3dEdge.routing = {
      controlPoints: edge.controlPoints,
    };
  }

  // Metadata
  if (edge.metadata) {
    o3dEdge.metadata = edge.metadata;
  }

  return o3dEdge;
}

// ============================================================================
// FlowGraph → Open3DFlow Package
// ============================================================================

/**
 * Convert FlowGraph + layout + camera to Open3DFlow Package
 */
export function toOpen3DFlowPackage(
  graph: FlowGraph,
  options?: {
    camera?: Camera;
    nodePositions?: Record<string, Vec3>;
    layerPositions?: Record<string, Vec3>;
    workspace?: {
      activeViewId?: string;
      theme?: string;
      selection?: {
        nodes?: string[];
        edges?: string[];
      };
    };
  },
): Open3DFlowPackage {
  const coreDoc = toOpen3DFlowCore(graph, {
    includeScene: true,
    camera: options?.camera,
    nodePositions: options?.nodePositions,
    layerPositions: options?.layerPositions,
  });

  const pkg: Open3DFlowPackage = {
    format: 'open3dflow-package',
    schemaVersion: '1.0.0',
    generator: {
      name: 'Zedlo',
      version: graph.version,
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    document: coreDoc,
  };

  if (options?.workspace) {
    pkg.workspace = {
      activeViewId: options.workspace.activeViewId,
      theme: options.workspace.theme,
      selection: options.workspace.selection,
    };
  }

  return pkg;
}

// ============================================================================
// Open3DFlow Core → FlowGraph
// ============================================================================

/**
 * Convert Open3DFlow Core Document to internal FlowGraph
 */
export function fromOpen3DFlowCore(doc: Open3DFlowCore): FlowGraph {
  return {
    version: doc.schemaVersion,
    layers: doc.document.layers.map(convertO3DToLayer),
    nodes: doc.document.nodes.map(convertO3DToNode),
    edges: doc.document.edges.map(convertO3DToEdge),
    metadata: doc.document.metadata,
  };
}

function convertO3DToLayer(o3dLayer: O3DLayer): Layer {
  return {
    id: o3dLayer.id,
    label: o3dLayer.label,
    zIndex: o3dLayer.order,
    color: o3dLayer.style?.fill || '#1e293b',
    opacity: o3dLayer.style?.opacity ?? 0.15,
    visible: o3dLayer.visible ?? true,
    locked: o3dLayer.locked ?? false,
  };
}

function convertO3DToNode(o3dNode: O3DNode): FlowNode {
  // Extract shape name from shapeRef (e.g., "core/box" → "box")
  const shape = o3dNode.shapeRef.includes('/') ? o3dNode.shapeRef.split('/')[1] : o3dNode.shapeRef;

  const node: FlowNode = {
    id: o3dNode.id,
    label: o3dNode.label,
    layerId: o3dNode.layer,
    shape,
    color: (o3dNode.style?.fill as string) || '#3b82f6',
  };

  // Size
  if (o3dNode.size) {
    node.width = o3dNode.size.x;
    node.height = o3dNode.size.y;
    node.depth = o3dNode.size.z;
  }

  // Style
  if (o3dNode.style) {
    node.style = {};
    if (o3dNode.style.opacity !== undefined) {
      node.style.opacity = o3dNode.style.opacity;
    }
    if (o3dNode.style.materialHint === 'emissive' || o3dNode.style.emissive) {
      node.style.emissive = (o3dNode.style.emissive as string) || '#000000';
      if (o3dNode.style.emissiveIntensity !== undefined) {
        node.style.emissiveIntensity = o3dNode.style.emissiveIntensity as number;
      }
    }
  }

  // Text style from style.label
  if (o3dNode.style?.label) {
    node.textStyle = o3dNode.style.label as any;
  }

  // Metadata
  if (o3dNode.metadata) {
    node.metadata = o3dNode.metadata;
  }

  return node;
}

function convertO3DToEdge(o3dEdge: O3DEdge): FlowEdge {
  const edge: FlowEdge = {
    id: o3dEdge.id,
    source: o3dEdge.source.node,
    target: o3dEdge.target.node,
  };

  if (o3dEdge.source.port) {
    edge.sourcePort = o3dEdge.source.port as any;
  }
  if (o3dEdge.target.port) {
    edge.targetPort = o3dEdge.target.port as any;
  }

  if (o3dEdge.label) {
    edge.label = o3dEdge.label;
  }

  // Style
  if (o3dEdge.style) {
    edge.style = {};
    if (o3dEdge.style.strokeWidth !== undefined) {
      edge.style.lineWidth = o3dEdge.style.strokeWidth;
    }
    if (o3dEdge.style.dashArray) {
      edge.style.dashArray = o3dEdge.style.dashArray as [number, number];
    }
    if (o3dEdge.style.stroke) {
      edge.color = o3dEdge.style.stroke as string;
    }
    if (o3dEdge.style.label) {
      edge.textStyle = o3dEdge.style.label as any;
    }
  }

  // Routing
  if (o3dEdge.routing?.controlPoints) {
    edge.controlPoints = o3dEdge.routing.controlPoints;
  }

  // Metadata
  if (o3dEdge.metadata) {
    edge.metadata = o3dEdge.metadata;
  }

  return edge;
}

// ============================================================================
// Open3DFlow Package → FlowGraph
// ============================================================================

/**
 * Convert Open3DFlow Package to FlowGraph + layout + camera
 */
export function fromOpen3DFlowPackage(pkg: Open3DFlowPackage): {
  graph: FlowGraph;
  nodePositions?: Record<string, Vec3>;
  layerPositions?: Record<string, Vec3>;
  camera?: Camera;
  workspace?: {
    activeViewId?: string;
    theme?: string;
    selection?: {
      nodes?: string[];
      edges?: string[];
    };
  };
} {
  const graph = fromOpen3DFlowCore(pkg.document);

  const result: ReturnType<typeof fromOpen3DFlowPackage> = { graph };

  // Extract scene data
  if (pkg.document.scene) {
    if (pkg.document.scene.nodeTransforms) {
      result.nodePositions = {};
      for (const [id, transform] of Object.entries(pkg.document.scene.nodeTransforms)) {
        if (transform.position) {
          result.nodePositions[id] = transform.position;
        }
      }
    }

    if (pkg.document.scene.layerTransforms) {
      result.layerPositions = {};
      for (const [id, transform] of Object.entries(pkg.document.scene.layerTransforms)) {
        if (transform.position) {
          result.layerPositions[id] = transform.position;
        }
      }
    }

    if (pkg.document.scene.views && pkg.document.scene.views.length > 0) {
      result.camera = pkg.document.scene.views[0].camera;
    }
  }

  // Extract workspace
  if (pkg.workspace) {
    result.workspace = {
      activeViewId: pkg.workspace.activeViewId,
      theme: pkg.workspace.theme,
      selection: pkg.workspace.selection,
    };
  }

  return result;
}
