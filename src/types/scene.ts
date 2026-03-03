import type { Vec3 } from './common';

export interface CameraState {
  position: Vec3;
  target: Vec3;
  fov: number;
}

export interface SelectionState {
  selectedNodeIds: Set<string>;
  hoveredNodeId: string | null;
}

export interface SceneConfig {
  backgroundColor: string;
  showGrid: boolean;
  showLabels: boolean;
}
