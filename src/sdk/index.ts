export { ZedloViewer } from './ZedloViewer';
export type { ZedloViewerProps } from './ZedloViewer';

// Re-export core types for SDK users
export type {
  FlowGraph,
  FlowNode,
  FlowEdge,
  Layer,
  Vec3,
  NodeShape,
  NodeStyle,
  EdgeStyle,
  PortDirection,
  GraphMetadata,
} from '../types';

export { CURRENT_SCHEMA_VERSION } from '../types';

// Re-export plugin system for SDK users
export type { PluginParser } from '../types';
export { registerPlugin, detectPlugin, getPluginByName } from '../plugins';

// Re-export layout system
export type { LayoutAlgorithm, LayoutResult } from '../types';
export { registerLayout, getLayout, listLayouts } from '../layouts';

// Re-export shape registry
export type {
  ShapeDefinition,
  ShapeNodeProps,
  InstancedShapeConfig,
  LODLevel,
  ShapeCategory,
  ShapePackManifest,
  ShapePackLoader,
} from '../types';
export {
  registerShape,
  getShape,
  getDefaultShape,
  listShapes,
  listShapeDefinitions,
  registerShapePack,
  listShapePacks,
  getShapePack,
  registerShapePackLoader,
  loadShapePack,
} from '../shapes';

// Re-export store utilities for advanced SDK usage
export { createFlowStore, FlowStoreProvider, useFlowStore, useFlowStoreApi } from '../store';
export type { FlowStore, StoreState } from '../store';
