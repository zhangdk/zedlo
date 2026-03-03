# Data Model Reference

> **Schema version:** `2.0.0`
> **Source of truth:** `src/types/` — this document is synced from code.
> **Last synced:** 2026-02-27

## Overview

Zedlo's data model is organized into three layers:

| Layer | Purpose | Contains coordinates? |
|-------|---------|----------------------|
| **FlowGraph** | Logical relationships — nodes, edges, layers | No |
| **LayoutResult** | Spatial coordinates computed by layout algorithms | Yes (read-only) |
| **EffectivePositions** | Final rendering coordinates = LayoutResult + manual overrides | Yes |

This separation allows the same graph to be rendered with different layout algorithms, and makes the schema AI-friendly — AI only generates logical relationships, the layout engine handles coordinates.

---

## Type Map

```
src/types/
├── common.ts   → Vec3
├── graph.ts    → FlowGraph, FlowNode, FlowEdge, Layer, GraphMetadata,
│                  NodeStyle, EdgeStyle, TextStyle, NodeShape, PortDirection
├── layout.ts   → LayoutResult, LayoutAlgorithm
├── scene.ts    → CameraState, SelectionState, SceneConfig
├── command.ts  → Command
├── plugin.ts   → PluginParser
└── shape.ts    → ShapeDefinition, ShapeNodeProps, InstancedShapeConfig,
                   LODLevel, ShapeCategory, ShapePackManifest, ShapePackLoader
```

---

## FlowGraph (Top-Level Container)

The root data structure for all import/export/storage operations.

```typescript
interface FlowGraph {
  version: string;
  layers: Layer[];
  nodes: FlowNode[];
  edges: FlowEdge[];
  metadata?: GraphMetadata;
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `version` | `string` | Yes | Schema version, currently `"2.0.0"` |
| `layers` | `Layer[]` | Yes | Spatial layers, ordered by `zIndex` |
| `nodes` | `FlowNode[]` | Yes | All nodes in the graph |
| `edges` | `FlowEdge[]` | Yes | All directed edges |
| `metadata` | `GraphMetadata` | No | Graph-level metadata (see below) |

**Design notes:**
- `FlowGraph` contains **no coordinates** — coordinates live in `LayoutResult`.
- The entire structure serializes to JSON via `JSON.stringify()`.
- `version` enables future data migration.

### GraphMetadata

```typescript
interface GraphMetadata {
  name?: string;
  description?: string;
  author?: string;
  tags?: string[];
  [key: string]: unknown;   // extensible — plugins and AI can add custom fields
}
```

All fields are optional. The index signature `[key: string]: unknown` allows arbitrary extension without modifying the interface.

---

## Layer

Zedlo's core differentiator. In 3D, a Layer is a real spatial plane — nodes "stand" on it, and inter-layer edges naturally convey depth.

```typescript
interface Layer {
  id: string;
  label: string;
  zIndex: number;
  color: string;
  opacity: number;
  visible?: boolean;
  locked?: boolean;
  textStyle?: TextStyle;
}
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `id` | `string` | Yes | — | Unique identifier, referenced by `FlowNode.layerId` |
| `label` | `string` | Yes | — | Display name (e.g. `"Frontend"`, `"Data Layer"`) |
| `zIndex` | `number` | Yes | — | Logical sort order. Higher value → higher Y coordinate in 3D space |
| `color` | `string` | Yes | — | CSS color value (e.g. `"#6366f1"`) for plane and label |
| `opacity` | `number` | Yes | — | Plane transparency (`0`–`1`), recommended `0.1`–`0.3` |
| `visible` | `boolean` | No | `true` | When `false`, plane and label are not rendered |
| `locked` | `boolean` | No | `false` | When `true`, nodes on this layer cannot be dragged or edited |
| `textStyle` | `TextStyle` | No | — | Label text style override (see [TextStyle](#textstyle)) |

**Rendering:**
- `zIndex` is mapped to Y coordinate by the layout engine (e.g. `zIndex=0` → `Y=0`, `zIndex=1` → `Y=5`).
- Layers render as XZ horizontal planes at their Y height.
- Material uses `depthWrite: false` to avoid occluding edges and nodes.

---

## FlowNode

The atomic unit of a flowchart — represents a thing or a step.

```typescript
type NodeShape = string;

interface FlowNode {
  id: string;
  label: string;
  layerId: string;
  shape: NodeShape;
  width?: number;
  height?: number;
  depth?: number;
  color: string;
  style?: NodeStyle;
  textStyle?: TextStyle;
  metadata?: Record<string, unknown>;
  /** @deprecated */ opacity?: number;
  /** @deprecated */ emissive?: string;
  /** @deprecated */ emissiveIntensity?: number;
}
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `id` | `string` | Yes | — | Unique identifier, referenced by `FlowEdge.source` / `FlowEdge.target` |
| `label` | `string` | Yes | — | Billboard text, auto-hidden when camera distance > 25 units |
| `layerId` | `string` | Yes | — | References `Layer.id`. Invalid `layerId` falls back to the first layer on `addNode`; orphan nodes still render |
| `shape` | `NodeShape` (`string`) | Yes | — | Shape name from registry (e.g. `"box"`, `"sphere"`, `"diamond"`) |
| `width` | `number` | No | shape default | X-axis size |
| `height` | `number` | No | shape default | Y-axis size |
| `depth` | `number` | No | shape default | Z-axis size |
| `color` | `string` | Yes | — | Base color (CSS hex) |
| `style` | `NodeStyle` | No | — | Visual style bag (see [NodeStyle](#nodestyle)) |
| `textStyle` | `TextStyle` | No | — | Label text style override (see [TextStyle](#textstyle)) |
| `metadata` | `Record<string, unknown>` | No | — | Arbitrary user data. Plugins and AI can store custom properties here |
| `opacity` | `number` | No | `1` | **Deprecated.** Use `style.opacity` |
| `emissive` | `string` | No | `"#000000"` | **Deprecated.** Use `style.emissive` |
| `emissiveIntensity` | `number` | No | `0` | **Deprecated.** Use `style.emissiveIntensity` |

**Style resolution:** `resolveNodeStyle(node)` merges deprecated top-level fields with the `style` bag. The `style` bag takes priority.

### NodeStyle

```typescript
interface NodeStyle {
  opacity?: number;
  emissive?: string;
  emissiveIntensity?: number;
}
```

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `opacity` | `number` | `1` | Transparency (`0`–`1`) |
| `emissive` | `string` | `"#000000"` | Self-illumination color (CSS hex). Creates a glow effect in 3D |
| `emissiveIntensity` | `number` | `0` | Self-illumination strength |

### Built-in Shapes

| Shape name | Geometry | Semantic suggestion |
|------------|----------|-------------------|
| `box` | `BoxGeometry(1,1,1)` | General processing / service (default) |
| `sphere` | `SphereGeometry(0.6,32,32)` | Cache / middleware |
| `cylinder` | `CylinderGeometry` | Database / storage |
| `diamond` | Two `ConeGeometry` (double cone) | Router / decision / gateway |
| `cone` | `ConeGeometry` | Consumer / endpoint |
| `torus` | `TorusGeometry` | Message queue / ring structure |
| `rounded-box` | `RoundedBoxGeometry` (drei) | Soft-style general node |
| `capsule` | `CapsuleGeometry` | Capsule-shaped node |

Shapes are registered via the Shape Registry (`src/shapes/`). `shape` is a `string`, not an enum — new shapes can be added without modifying type definitions.

---

## FlowEdge

A directed connection between two nodes.

```typescript
type PortDirection = '+x' | '-x' | '+y' | '-y' | '+z' | '-z';

interface FlowEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  animated?: boolean;
  style?: EdgeStyle;
  color?: string;
  sourcePort?: PortDirection;
  targetPort?: PortDirection;
  controlPoints?: Vec3[];
  textStyle?: TextStyle;
  metadata?: Record<string, unknown>;
}
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `id` | `string` | Yes | — | Unique identifier |
| `source` | `string` | Yes | — | Source node ID (references `FlowNode.id`) |
| `target` | `string` | Yes | — | Target node ID (references `FlowNode.id`) |
| `label` | `string` | No | — | Billboard text at the midpoint of the Bézier curve |
| `animated` | `boolean` | No | `false` | Enables flowing dash animation |
| `style` | `EdgeStyle` | No | — | Line style (see [EdgeStyle](#edgestyle)) |
| `color` | `string` | No | `"#94a3b8"` | Line color (CSS hex) |
| `sourcePort` | `PortDirection` | No | auto | Departure face (6 faces: ±X/±Y/±Z). Auto-selects nearest face when omitted |
| `targetPort` | `PortDirection` | No | auto | Arrival face |
| `controlPoints` | `Vec3[]` | No | auto | Custom Bézier control points. Auto-computed when omitted |
| `textStyle` | `TextStyle` | No | — | Label text style override (see [TextStyle](#textstyle)) |
| `metadata` | `Record<string, unknown>` | No | — | Arbitrary user data |

### EdgeStyle

```typescript
interface EdgeStyle {
  lineWidth?: number;
  dashArray?: [number, number];
}
```

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `lineWidth` | `number` | `1` | Line width in pixels |
| `dashArray` | `[number, number]` | — | `[dashSize, gapSize]`. When set, renders as dashed line |

### PortDirection

Six-face port system for 3D shapes:

```
     +y (top)
      |
      |
-x ---+--- +x
     /|
    / |
  +z  -y (bottom)
       \
       -z
```

When `sourcePort` / `targetPort` is omitted, the system automatically selects the nearest face based on the relative positions of the two nodes.

**Rendering behavior:**
- Edges use `QuadraticBezierLine` (quadratic Bézier curve).
- Cross-layer edges automatically render as dashed lines to visually distinguish from same-layer edges.
- On hover: color turns white, line width increases by 1.5.
- Labels use billboard text, positioned 0.4 units above the Bézier curve at `t=0.5`.

---

## TextStyle

Shared text styling interface used by `FlowNode.textStyle`, `FlowEdge.textStyle`, and `Layer.textStyle`.

```typescript
interface TextStyle {
  fontFamily?: string;
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  fontColor?: string;
  textAlign?: 'left' | 'center' | 'right';
}
```

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `fontFamily` | `string` | `""` (system default) | Font family name |
| `fontSize` | `number` | `12` | Font size in pt |
| `bold` | `boolean` | `false` | Bold weight |
| `italic` | `boolean` | `false` | Italic style |
| `fontColor` | `string` | `"#e2e8f0"` | Text color (CSS hex) |
| `textAlign` | `'left' \| 'center' \| 'right'` | `"center"` | Horizontal alignment |

Defaults are applied via `resolveTextStyle(textStyle?)`, which returns a `Required<TextStyle>` with all fields filled.

---

## Coordinate Types

### Vec3

Three-dimensional vector used for all coordinates and sizes.

```typescript
interface Vec3 {
  x: number;   // horizontal
  y: number;   // vertical (maps to Layer spatial height)
  z: number;   // depth
}
```

### LayoutResult

Output of a layout algorithm.

```typescript
interface LayoutResult {
  nodePositions: Map<string, Vec3>;   // node ID → spatial coordinate
  layerPositions: Map<string, Vec3>;  // layer ID → plane center coordinate
}
```

**Serialization note:** `Map` cannot be directly JSON-serialized. For storage, convert to plain objects:

```typescript
// Serialize (before storage)
JSON.stringify({
  nodePositions: Object.fromEntries(result.nodePositions),
  layerPositions: Object.fromEntries(result.layerPositions),
});

// Deserialize (after loading)
{
  nodePositions: new Map(Object.entries(data.nodePositions)),
  layerPositions: new Map(Object.entries(data.layerPositions)),
}
```

### Three-Layer Coordinate Model

```
FlowGraph (pure logic, no coordinates)
    ↓ LayoutAlgorithm
LayoutResult (auto-computed coordinates, read-only)
    ↓ user drag overrides
EffectivePositions (final render coordinates = LayoutResult + manualOverrides)
```

Merge logic in `getEffectiveNodePositions()`:
1. Start with `nodePositions` from LayoutResult.
2. Override with `manualOverrides` (absolute coordinates from user drag).
3. Apply layer Y offset for nodes without manual overrides when layers are manually repositioned.

---

## Extension Types

### LayoutAlgorithm

Implement this interface to register a custom layout algorithm.

```typescript
interface LayoutAlgorithm {
  name: string;
  compute(graph: FlowGraph): LayoutResult;
}
```

### PluginParser

Implement this interface to support a new import file format.

```typescript
interface PluginParser {
  name: string;
  extensions: string[];
  detect(content: string): boolean;
  parse(content: string): FlowGraph;
}
```

| Field | Type | Description |
|-------|------|-------------|
| `name` | `string` | Plugin identifier |
| `extensions` | `string[]` | Supported file extensions (e.g. `[".mmd", ".mermaid"]`) |
| `detect(content)` | `→ boolean` | Content sniffing: returns `true` if the content matches this format |
| `parse(content)` | `→ FlowGraph` | Parses the content into a FlowGraph |

### Command (Undo/Redo)

```typescript
interface Command {
  readonly type: string;
  execute(): void;
  undo(): void;
  merge?(prev: Command): Command | null;
}
```

| Field | Type | Description |
|-------|------|-------------|
| `type` | `string` | Command type identifier (e.g. `"move-node"`, `"update-node"`) |
| `execute()` | `→ void` | Apply the command |
| `undo()` | `→ void` | Reverse the command |
| `merge?(prev)` | `→ Command \| null` | Merge with the previous command of the same type (e.g. continuous drag). Returns `null` if not mergeable |

Each Command class receives `store: FlowStore` via constructor — no global singleton dependency.

---

## Shape System

### ShapeDefinition

The registration unit for shapes. Registered via `registerShape()` or `registerShapePack()`.

```typescript
interface ShapeDefinition {
  name: string;
  component: ComponentType<ShapeNodeProps>;
  icon: ComponentType;
  instanced?: InstancedShapeConfig;
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | `string` | Yes | Shape identifier (must match `FlowNode.shape`) |
| `component` | `ComponentType<ShapeNodeProps>` | Yes | React component that renders the 3D geometry |
| `icon` | `ComponentType` | Yes | SVG icon for the shape panel |
| `instanced` | `InstancedShapeConfig` | No | Configuration for InstancedMesh batch rendering (performance) |

### ShapeNodeProps

Props passed to shape components by the rendering pipeline.

```typescript
interface ShapeNodeProps {
  color: string;
  emissive?: string;
  emissiveIntensity?: number;
  width: number;
  height: number;
  depth: number;
  isHovered: boolean;
  isSelected: boolean;
  is2D?: boolean;
}
```

| Field | Type | Description |
|-------|------|-------------|
| `color` | `string` | Base material color |
| `emissive` | `string` | Emissive color |
| `emissiveIntensity` | `number` | Emissive intensity |
| `width` / `height` / `depth` | `number` | Dimensions in 3D space |
| `isHovered` | `boolean` | Whether the cursor is over this node |
| `isSelected` | `boolean` | Whether the node is selected |
| `is2D` | `boolean` | When `true`, component should switch to flat geometry for 2D mode |

### InstancedShapeConfig

Configuration for InstancedMesh batch rendering (Phase 2 performance optimization).

```typescript
type LODLevel = 'high' | 'low';

interface InstancedShapeConfig {
  geometry: ComponentType<{ lod: LODLevel }>;
  material: { roughness: number; metalness: number };
  computeScale: (
    w: number, h: number, d: number, interactionScale: number
  ) => [number, number, number];
}
```

### Shape Pack System

Shapes are organized into packs for modular distribution. The built-in pack contains 8 shapes; additional packs (e.g. AWS icons) can be lazy-loaded.

```typescript
interface ShapeCategory {
  id: string;
  nameKey: string;        // i18n key for category name
  shapes: string[];       // shape names in this category
}

interface ShapePackManifest {
  id: string;
  nameKey: string;        // i18n key for pack name
  version: string;
  icon?: ComponentType;
  categories: ShapeCategory[];
  shapes: ShapeDefinition[];
  i18n?: Record<string, Record<string, any>>;  // locale → translations
}

interface ShapePackLoader {
  id: string;
  nameKey: string;
  icon?: ComponentType;
  load: () => Promise<ShapePackManifest>;
}
```

**Registry API** (`src/shapes/index.ts`):

| Function | Description |
|----------|-------------|
| `registerShape(shape)` | Register a single shape |
| `registerShapePack(manifest)` | Register a pack (batch register shapes + inject i18n) |
| `registerShapePackLoader(loader)` | Register a lazy loader for a pack |
| `resolveShapeComponent(name)` | Get the React component for a shape name; falls back to `box` |
| `getShape(name)` | Get a shape definition by name |
| `listShapes()` | List all registered shape names (in registration order) |
| `listShapeDefinitions()` | List all registered shape definitions |
| `loadShapePack(id)` | Lazy-load and register a pack |

---

## Scene Types

### CameraState

```typescript
interface CameraState {
  position: Vec3;
  target: Vec3;
  fov: number;
}
```

| Field | Default | Description |
|-------|---------|-------------|
| `position` | `{ x: 12, y: 8, z: 12 }` | Camera position in 3D space |
| `target` | `{ x: 0, y: 5, z: 0 }` | Look-at target |
| `fov` | `50` | Field of view in degrees |

### SelectionState

```typescript
interface SelectionState {
  selectedNodeIds: Set<string>;
  hoveredNodeId: string | null;
}
```

### SceneConfig

```typescript
interface SceneConfig {
  backgroundColor: string;
  showGrid: boolean;
  showLabels: boolean;
}
```

---

## Store Architecture

Zustand store composed of 8 slices, injected via React Context for multi-instance isolation.

```typescript
type StoreState = GraphSlice & LayoutSlice & SelectionSlice & CameraSlice
  & UISlice & AppSlice & ToastSlice & HistorySlice;

type FlowStore = StoreApi<StoreState>;
```

```typescript
// Factory function creates independent store instance
const store = createFlowStore();

// React Context injection
<FlowStoreProvider store={store}>
  <App />
</FlowStoreProvider>

// Read state reactively in components
const nodes = useFlowStore((s) => s.nodes);

// Get store API for callbacks / Command classes
const storeApi = useFlowStoreApi();
storeApi.getState().addNode(node);
```

### GraphSlice

Manages the core graph data (layers, nodes, edges).

```typescript
interface GraphSlice {
  // State
  layers: Layer[];
  nodes: FlowNode[];
  edges: FlowEdge[];

  // Bulk operations
  loadGraph: (graph: FlowGraph) => void;
  clearGraph: () => void;

  // Reversible mutations — return previous state for undo Command construction
  addNode: (node: FlowNode) => void;
  removeNode: (nodeId: string) => FlowNode | undefined;
  updateNode: (nodeId: string, updates: Partial<FlowNode>) => FlowNode | undefined;
  addEdge: (edge: FlowEdge) => void;
  removeEdge: (edgeId: string) => FlowEdge | undefined;
  updateEdge: (edgeId: string, updates: Partial<FlowEdge>) => FlowEdge | undefined;
  addLayer: (layer: Layer) => void;
  removeLayer: (layerId: string) => Layer | undefined;
  updateLayer: (layerId: string, updates: Partial<Layer>) => Layer | undefined;
}
```

**`addNode` validation:** if `layerId` is invalid, falls back to the first layer's ID.

### LayoutSlice

Manages the three-layer coordinate model.

```typescript
interface LayoutSlice {
  // State
  nodePositions: Map<string, Vec3>;
  layerPositions: Map<string, Vec3>;
  manualOverrides: Map<string, Vec3>;
  layerManualOverrides: Map<string, Vec3>;
  positionVersion: number;

  // Actions
  applyLayout: (result: LayoutResult) => void;
  setNodePosition: (nodeId: string, position: Vec3) => void;
  removeNodePosition: (nodeId: string) => void;
  clearManualOverrides: () => void;
  setLayerPosition: (layerId: string, position: Vec3) => void;
  clearLayerManualOverrides: () => void;
  addBaseLayerPosition: (layerId: string, position: Vec3) => void;
  removeBaseLayerPosition: (layerId: string) => void;
  batchUpdatePositions: (updates: {
    nodePositions?: Map<string, Vec3>;
    layerPositions?: Map<string, Vec3>;
    manualOverrides?: Map<string, Vec3>;
    layerManualOverrides?: Map<string, Vec3>;
  }) => void;

  // Computed
  getEffectiveNodePositions: () => Map<string, Vec3>;
  getEffectiveLayerPositions: () => Map<string, Vec3>;
}
```

| Concept | Description |
|---------|-------------|
| **`positionVersion`** | Incremented on every coordinate change. `FlowGraph3D` subscribes to this to trigger re-renders |
| **`batchUpdatePositions`** | Atomic update of all 4 coordinate Maps in a single `set()` call, avoiding intermediate-state flicker |
| **`setLayerPosition`** | When a layer is dragged, also updates Y coordinates of nodes with manual overrides on that layer |

**Three-layer merge logic (`getEffectiveNodePositions`):**
1. Start with `nodePositions` from LayoutResult.
2. Override with `manualOverrides` (absolute coordinates from user drag).
3. For nodes **without** manual overrides on a manually-repositioned layer, apply the layer's Y delta.

### SelectionSlice

```typescript
interface SelectionSlice {
  selectedNodeIds: Set<string>;
  selectedEdgeId: string | null;
  selectedLayerId: string | null;
  hoveredNodeId: string | null;
  hoveredEdgeId: string | null;
  highlightedLayerIds: Set<string>;
  editingLabelId: string | null;

  selectNode: (nodeId: string, multi?: boolean) => void;
  selectEdge: (edgeId: string | null) => void;
  selectLayer: (layerId: string | null) => void;
  clearSelection: () => void;
  setHoveredNode: (nodeId: string | null) => void;
  setHoveredEdge: (edgeId: string | null, layerIds?: string[]) => void;
  setHighlightedLayers: (layerIds: string[]) => void;
  setEditingLabel: (id: string | null) => void;
}
```

| Behavior | Description |
|----------|-------------|
| **Mutual exclusion** | Selecting a node clears edge/layer selection and vice versa |
| **Multi-select** | `selectNode(id, true)` toggles the node in the selection set |
| **Hover edge** | `setHoveredEdge(id, layerIds)` highlights intermediate layers for cross-layer edges |
| **`editingLabelId`** | Format: `"node-{id}"` or `"edge-{id}"`, `null` when not editing |

### CameraSlice

```typescript
interface CameraSlice {
  cameraPosition: Vec3;
  cameraTarget: Vec3;
  fov: number;
  cameraVersion: number;

  setCameraPosition: (position: Vec3) => void;
  setCameraTarget: (target: Vec3) => void;
  setFov: (fov: number) => void;
  restoreCamera: (state: { position: Vec3; target: Vec3; fov: number }) => void;
  resetCamera: () => void;
  bumpCameraVersion: () => void;
}
```

| Concept | Description |
|---------|-------------|
| **`cameraVersion`** | Incremented on programmatic camera changes, drives `CameraSync` to apply to the Three.js camera |
| **`restoreCamera`** | Restores camera state from saved data (e.g. project load), resets `cameraVersion` to 0 |
| **`resetCamera`** | Resets to defaults: position `(12,8,12)`, target `(0,5,0)`, fov `50` |

### UISlice

```typescript
type ActiveTool = 'select' | 'add-node' | 'add-edge' | 'pan' | 'waypoint';
type ViewMode = '2d' | '3d';
type ContextMenuType = 'node' | 'edge' | 'layer' | 'canvas';

interface ContextMenuState {
  type: ContextMenuType;
  targetId: string | null;
  x: number;
  y: number;
}

interface UISlice {
  activeTool: ActiveTool;
  isShapePanelOpen: boolean;
  isPanelOpen: boolean;
  pendingEdgeSource: string | null;
  pendingPlaceShape: string | null;
  isDragging: boolean;
  snapToGrid: boolean;
  gridStep: number;
  activeLayout: string;
  cameraRef: THREE.Camera | null;
  orbitControlsRef: OrbitControlsImpl | null;
  contextMenu: ContextMenuState | null;
  viewMode: ViewMode;

  setActiveTool: (tool: ActiveTool) => void;
  toggleShapePanel: () => void;
  setShapePanelOpen: (open: boolean) => void;
  togglePanel: () => void;
  setPanelOpen: (open: boolean) => void;
  setPendingEdgeSource: (nodeId: string | null) => void;
  setPendingPlaceShape: (shape: string | null) => void;
  setDragging: (dragging: boolean) => void;
  setSnapToGrid: (v: boolean) => void;
  setGridStep: (v: number) => void;
  setActiveLayout: (name: string) => void;
  setCameraRef: (cam: THREE.Camera | null) => void;
  setOrbitControlsRef: (ctrl: OrbitControlsImpl | null) => void;
  openContextMenu: (menu: ContextMenuState) => void;
  closeContextMenu: () => void;
  setViewMode: (mode: ViewMode) => void;
}
```

| State | Default | Description |
|-------|---------|-------------|
| `activeTool` | `'select'` | Currently active tool |
| `isShapePanelOpen` | `true` | Left shape panel visibility |
| `isPanelOpen` | `true` | Right properties panel visibility |
| `pendingEdgeSource` | `null` | Source node ID in add-edge mode |
| `pendingPlaceShape` | `null` | Shape to place on click (from ShapePanel) |
| `isDragging` | `false` | Mutual exclusion lock for interaction events (see CLAUDE.md "isDragging" section) |
| `snapToGrid` | `false` | Grid snapping enabled |
| `gridStep` | `1` | Grid snap interval |
| `activeLayout` | `'hierarchical'` | Current layout algorithm name |
| `viewMode` | `'3d'` | 2D/3D view mode toggle |
| `contextMenu` | `null` | Right-click context menu state |
| `cameraRef` | `null` | Three.js camera reference (for non-R3F components like box selection) |
| `orbitControlsRef` | `null` | OrbitControls reference (for keyboard shortcuts to read actual view angle) |

### AppSlice

Application-level navigation and persistence state.

```typescript
type AppView = 'loading' | 'project-list' | 'editor' | 'viewer';

interface AppSlice {
  appView: AppView;
  dbReady: boolean;
  currentProjectId: string | null;
  currentProjectName: string | null;
  currentGraphId: string | null;
  isDirty: boolean;
  isSaving: boolean;
  lastSavedAt: number | null;
  hasCompletedOnboarding: boolean;

  setDbReady: (ready: boolean) => void;
  navigateToProjectList: () => void;
  openProject: (projectId: string, projectName: string, graphId: string) => void;
  openViewer: (graphId: string) => void;
  setDirty: (dirty: boolean) => void;
  setSaving: (saving: boolean) => void;
  setLastSavedAt: (timestamp: number) => void;
  setOnboardingCompleted: (completed: boolean) => void;
}
```

| State | Default | Description |
|-------|---------|-------------|
| `appView` | `'loading'` | Current application view. Transitions: `loading` → `project-list` ↔ `editor` / `viewer` |
| `dbReady` | `false` | Whether the SQLite database is initialized |
| `currentProjectId` | `null` | Currently open project ID |
| `currentProjectName` | `null` | Currently open project name (for display in title bar) |
| `currentGraphId` | `null` | Currently open graph ID |
| `isDirty` | `false` | Whether there are unsaved changes (title bar shows `*`) |
| `isSaving` | `false` | Whether a save operation is in progress |
| `lastSavedAt` | `null` | Timestamp (ms) of last successful save |
| `hasCompletedOnboarding` | persisted | Whether the user has completed the onboarding flow (persisted in `localStorage`) |

### ToastSlice

Non-blocking notification system.

```typescript
type ToastType = 'success' | 'error' | 'info' | 'warning';

interface Toast {
  id: string;
  type: ToastType;
  message: string;
  duration: number;       // auto-close delay in ms, 0 = no auto-close
}

interface ToastSlice {
  toasts: Toast[];
  addToast: (type: ToastType, message: string, duration?: number) => void;
  removeToast: (id: string) => void;
}
```

Default durations: `success` = 3s, `info` = 4s, `warning` = 5s, `error` = 6s.

### HistorySlice

Undo/redo stack based on the Command Pattern.

```typescript
interface HistorySlice {
  undoStack: Command[];
  redoStack: Command[];
  canUndo: boolean;
  canRedo: boolean;

  execute: (cmd: Command) => void;
  record: (cmd: Command) => void;
  undo: () => void;
  redo: () => void;
  clearHistory: () => void;
}
```

| Action | Description |
|--------|-------------|
| `execute(cmd)` | Execute the command **and** push to undo stack |
| `record(cmd)` | Push to undo stack **without** executing (for already-applied actions like drag) |
| `undo()` | Pop from undo stack, call `cmd.undo()`, push to redo stack |
| `redo()` | Pop from redo stack, call `cmd.execute()`, push to undo stack |

Max undo stack size: **100**. Both `execute` and `record` attempt merge with the top of the stack via `cmd.merge()`.

---

## Complete Example

A microservices architecture FlowGraph:

```json
{
  "version": "2.0.0",
  "metadata": {
    "name": "Microservices Architecture",
    "author": "Zedlo",
    "tags": ["microservices", "backend"]
  },
  "layers": [
    { "id": "frontend", "label": "Frontend", "zIndex": 0, "color": "#6366f1", "opacity": 0.15 },
    { "id": "services", "label": "Services", "zIndex": 1, "color": "#10b981", "opacity": 0.15 },
    { "id": "data", "label": "Data Layer", "zIndex": 2, "color": "#f59e0b", "opacity": 0.15 }
  ],
  "nodes": [
    {
      "id": "web-app",
      "label": "Web App",
      "layerId": "frontend",
      "shape": "box",
      "color": "#818cf8"
    },
    {
      "id": "api-gateway",
      "label": "API Gateway",
      "layerId": "services",
      "shape": "diamond",
      "color": "#34d399",
      "style": { "emissive": "#10b981", "emissiveIntensity": 0.3 }
    },
    {
      "id": "primary-db",
      "label": "Primary DB",
      "layerId": "data",
      "shape": "cylinder",
      "color": "#fbbf24",
      "style": { "emissive": "#f59e0b", "emissiveIntensity": 0.2 },
      "textStyle": { "fontColor": "#fef3c7", "bold": true }
    }
  ],
  "edges": [
    { "id": "e1", "source": "web-app", "target": "api-gateway", "label": "HTTPS", "color": "#818cf8" },
    { "id": "e2", "source": "api-gateway", "target": "primary-db", "animated": true, "color": "#fbbf24" }
  ]
}
```

This JSON can be:
- Imported via `JsonPlugin.parse()`
- Generated by AI and rendered via the layout engine
- Stored in the `graphs.graph_data` SQLite column
