import type { FlowGraph } from './graph';
import type { Vec3 } from './common';

export type { Vec3 };

export interface LayoutResult {
  nodePositions: Map<string, Vec3>;
  layerPositions: Map<string, Vec3>;
}

export interface LayoutAlgorithm {
  name: string;
  compute(graph: FlowGraph): LayoutResult;
}
