/**
 * Open3DFlow TypeScript Type Definitions
 *
 * Generated from JSON Schema:
 * - open3dflow-core.schema.json
 * - open3dflow-package.schema.json
 *
 * @see https://open3dflow.org/schemas/core/v1.0.0
 * @see https://open3dflow.org/schemas/package/v1.0.0
 */

// ============================================================================
// Common Types
// ============================================================================

export type Identifier = string;
export type SemVer = string;
export type NamespaceKey = string;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type Extensions = Record<NamespaceKey, unknown>;

export interface Style {
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
  label?: Record<string, unknown>;
  materialHint?: string;
  [key: string]: unknown;
}

export interface Generator {
  name: string;
  version?: SemVer;
}

// ============================================================================
// Core Document Types
// ============================================================================

export interface O3DDocument {
  id?: Identifier;
  title?: string;
  description?: string;
  metadata?: Record<string, unknown>;
  layers: O3DLayer[];
  nodes: O3DNode[];
  edges: O3DEdge[];
  groups: O3DGroup[];
  annotations: O3DAnnotation[];
  extensions?: Extensions;
}

export interface O3DLayer {
  id: Identifier;
  label: string;
  order: number;
  visible?: boolean;
  locked?: boolean;
  style?: Style;
  metadata?: Record<string, unknown>;
  extensions?: Extensions;
}

export interface NodeSize {
  x: number;
  y: number;
  z: number;
}

export interface O3DPort {
  id: Identifier;
  label?: string;
  direction: 'in' | 'out' | 'bidirectional';
  side?: '+x' | '-x' | '+y' | '-y' | '+z' | '-z';
  offset?: Vec3;
  metadata?: Record<string, unknown>;
  extensions?: Extensions;
}

export interface O3DNode {
  id: Identifier;
  type: string;
  label: string;
  layer: Identifier;
  shapeRef: string;
  fallbackShapeRef?: string;
  size?: NodeSize;
  ports?: O3DPort[];
  style?: Style;
  metadata?: Record<string, unknown>;
  extensions?: Extensions;
}

export interface EndpointRef {
  node: Identifier;
  port?: Identifier;
}

export interface Routing {
  controlPoints?: Vec3[];
  hint?: string;
}

export interface O3DEdge {
  id: Identifier;
  type?: string;
  source: EndpointRef;
  target: EndpointRef;
  label?: string;
  directed?: boolean;
  style?: Style;
  routing?: Routing;
  metadata?: Record<string, unknown>;
  extensions?: Extensions;
}

export interface O3DGroup {
  id: Identifier;
  type: string;
  label?: string;
  members: Identifier[];
  style?: Style;
  metadata?: Record<string, unknown>;
  extensions?: Extensions;
}

export interface AnnotationAnchor {
  node?: Identifier;
  edge?: Identifier;
  group?: Identifier;
}

export interface O3DAnnotation {
  id: Identifier;
  type: string;
  text: string;
  anchor?: AnnotationAnchor;
  style?: Style;
  metadata?: Record<string, unknown>;
  extensions?: Extensions;
}

// ============================================================================
// Scene Types
// ============================================================================

export interface Transform {
  position?: Vec3;
  rotation?: Vec3;
  scale?: Vec3;
}

export type TransformMap = Record<Identifier, Transform>;

export interface LayoutRef {
  algorithm: string;
  version?: SemVer;
}

export interface Camera {
  projection: 'perspective' | 'orthographic';
  position: Vec3;
  target: Vec3;
  fov?: number;
  zoom?: number;
}

export interface View {
  id: Identifier;
  label?: string;
  camera: Camera;
}

export interface Scene {
  coordinateSystem?: 'right-handed-y-up';
  unit?: 'world';
  layout?: LayoutRef;
  nodeTransforms?: TransformMap;
  layerTransforms?: TransformMap;
  views?: View[];
  extensions?: Extensions;
}

// ============================================================================
// Core Format
// ============================================================================

export interface Open3DFlowCore {
  format: 'open3dflow-core';
  schemaVersion: SemVer;
  generator?: Generator;
  createdAt?: string;
  updatedAt?: string;
  document: O3DDocument;
  scene?: Scene;
  extensions?: Extensions;
}

// ============================================================================
// Package Format Types
// ============================================================================

export interface Selection {
  nodes?: Identifier[];
  edges?: Identifier[];
  groups?: Identifier[];
}

export interface Workspace {
  activeViewId?: Identifier;
  theme?: string;
  editorHints?: Record<string, unknown>;
  selection?: Selection;
  extensions?: Extensions;
}

export interface HistoryEntry {
  id: Identifier;
  label?: string;
  description?: string;
  createdAt: string;
  document: Open3DFlowCore;
  extensions?: Extensions;
}

export interface Asset {
  id: Identifier;
  kind: 'icon' | 'texture' | 'font' | 'shape-pack' | 'other';
  uri: string;
  mimeType?: string;
  integrity?: string;
  metadata?: Record<string, unknown>;
  extensions?: Extensions;
}

export interface Open3DFlowPackage {
  format: 'open3dflow-package';
  schemaVersion: SemVer;
  generator?: Generator;
  createdAt?: string;
  updatedAt?: string;
  document: Open3DFlowCore;
  workspace?: Workspace;
  history?: HistoryEntry[];
  assets?: Asset[];
  extensions?: Extensions;
}
