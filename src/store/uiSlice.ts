import type { StateCreator } from 'zustand';
import type * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';

export type ActiveTool = 'select' | 'add-node' | 'add-edge' | 'pan' | 'waypoint';
export type ViewMode = '2d' | '3d';

export type ContextMenuType = 'node' | 'edge' | 'layer' | 'canvas';

export interface ContextMenuState {
  type: ContextMenuType;
  targetId: string | null;
  x: number;
  y: number;
}

export interface UISlice {
  activeTool: ActiveTool;
  /** 左侧形状面板是否展开 */
  isShapePanelOpen: boolean;
  /** 右侧属性面板是否展开 */
  isPanelOpen: boolean;
  /** 添加边模式下的起点节点 ID */
  pendingEdgeSource: string | null;
  /** 点击放置模式：待放置的形状名称（点击 ShapePanel 后进入） */
  pendingPlaceShape: string | null;
  /** 是否正在拖拽节点（用于禁用 OrbitControls） */
  isDragging: boolean;
  /** 网格吸附开关 */
  snapToGrid: boolean;
  /** 网格步长 */
  gridStep: number;
  /** 当前活跃布局算法名称 */
  activeLayout: string;
  /** 相机引用（供框选等非 R3F 组件使用） */
  cameraRef: THREE.Camera | null;
  /** OrbitControls 引用（供键盘快捷键读取实际视角） */
  orbitControlsRef: OrbitControlsImpl | null;
  /** 右键上下文菜单状态 */
  contextMenu: ContextMenuState | null;
  /** 2D/3D 视图模式 */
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

export const createUISlice: StateCreator<UISlice, [], [], UISlice> = (set) => ({
  activeTool: 'select',
  isShapePanelOpen: true,
  isPanelOpen: true,
  pendingEdgeSource: null,
  pendingPlaceShape: null,
  isDragging: false,
  snapToGrid: false,
  gridStep: 1,
  activeLayout: 'hierarchical',
  cameraRef: null,
  orbitControlsRef: null,
  contextMenu: null,
  viewMode: '3d',
  setActiveTool: (tool) =>
    set({ activeTool: tool, pendingEdgeSource: null, pendingPlaceShape: null }),
  setPendingPlaceShape: (shape) => set({ pendingPlaceShape: shape }),
  toggleShapePanel: () => set((state) => ({ isShapePanelOpen: !state.isShapePanelOpen })),
  setShapePanelOpen: (open) => set({ isShapePanelOpen: open }),
  togglePanel: () => set((state) => ({ isPanelOpen: !state.isPanelOpen })),
  setPanelOpen: (open) => set({ isPanelOpen: open }),
  setPendingEdgeSource: (nodeId) => set({ pendingEdgeSource: nodeId }),
  setDragging: (dragging) => set({ isDragging: dragging }),
  setSnapToGrid: (v) => set({ snapToGrid: v }),
  setGridStep: (v) => set({ gridStep: v }),
  setActiveLayout: (name) => set({ activeLayout: name }),
  setCameraRef: (cam) => set({ cameraRef: cam }),
  setOrbitControlsRef: (ctrl) => set({ orbitControlsRef: ctrl }),
  openContextMenu: (menu) => set({ contextMenu: menu }),
  closeContextMenu: () => set({ contextMenu: null }),
  setViewMode: (mode) => set({ viewMode: mode }),
});
