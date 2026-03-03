import type { ComponentType } from 'react';

export interface ShapeNodeProps {
  color: string;
  emissive?: string;
  emissiveIntensity?: number;
  width: number;
  height: number;
  depth: number;
  isHovered: boolean;
  isSelected: boolean;
  /** 2D 模式：组件内部切换为扁平几何体 */
  is2D?: boolean;
}

export type LODLevel = 'high' | 'low';

export interface InstancedShapeConfig {
  geometry: ComponentType<{ lod: LODLevel }>;
  material: { roughness: number; metalness: number };
  computeScale: (
    w: number,
    h: number,
    d: number,
    interactionScale: number,
  ) => [number, number, number];
}

export interface ShapeDefinition {
  name: string;
  component: ComponentType<ShapeNodeProps>;
  icon: ComponentType;
  instanced?: InstancedShapeConfig;
}

// ─── Shape Pack 系统 ─────────────────────────────────────────

export interface ShapeCategory {
  id: string;
  nameKey: string;
  shapes: string[];
}

export interface ShapePackManifest {
  id: string;
  nameKey: string;
  version: string;
  icon?: ComponentType;
  categories: ShapeCategory[];
  shapes: ShapeDefinition[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  i18n?: Record<string, Record<string, any>>;
}

export interface ShapePackLoader {
  id: string;
  nameKey: string;
  icon?: ComponentType;
  load: () => Promise<ShapePackManifest>;
}
