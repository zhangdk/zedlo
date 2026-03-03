import type { Vec3 } from './common';

/** 当前 FlowGraph schema 版本 */
export const CURRENT_SCHEMA_VERSION = '2.0.0';

export type NodeShape = string;

/** 端口方向（6 面） */
export type PortDirection = '+x' | '-x' | '+y' | '-y' | '+z' | '-z';

/** 文字样式 */
export interface TextStyle {
  fontFamily?: string;
  fontSize?: number; // 单位 pt，默认 12
  bold?: boolean;
  italic?: boolean;
  fontColor?: string; // hex
  textAlign?: 'left' | 'center' | 'right';
}

const DEFAULT_TEXT_STYLE: Required<TextStyle> = {
  fontFamily: '',
  fontSize: 12,
  bold: false,
  italic: false,
  fontColor: '#e2e8f0',
  textAlign: 'center',
};

export function resolveTextStyle(ts?: TextStyle): Required<TextStyle> {
  return { ...DEFAULT_TEXT_STYLE, ...ts };
}

/** 节点视觉样式包 */
export interface NodeStyle {
  opacity?: number;
  emissive?: string;
  emissiveIntensity?: number;
}

/** 图级元数据 */
export interface GraphMetadata {
  name?: string;
  description?: string;
  author?: string;
  tags?: string[];
  [key: string]: unknown;
}

/**
 * 统一读取节点样式，兼容旧版顶层字段和新版 style bag。
 * style bag 优先级高于顶层字段。
 */
export function resolveNodeStyle(node: FlowNode): Required<NodeStyle> {
  return {
    opacity: node.style?.opacity ?? node.opacity ?? 1,
    emissive: node.style?.emissive ?? node.emissive ?? '#000000',
    emissiveIntensity: node.style?.emissiveIntensity ?? node.emissiveIntensity ?? 0,
  };
}

export interface FlowNode {
  id: string;
  label: string;
  layerId: string;
  shape: NodeShape;
  width?: number;
  height?: number;
  depth?: number;
  color: string;
  /** @deprecated 使用 style.opacity 代替 */
  opacity?: number;
  /** @deprecated 使用 style.emissive 代替 */
  emissive?: string;
  /** @deprecated 使用 style.emissiveIntensity 代替 */
  emissiveIntensity?: number;
  /** 视觉样式包（推荐） */
  style?: NodeStyle;
  /** 文字样式 */
  textStyle?: TextStyle;
  /** 用户自定义数据 */
  metadata?: Record<string, unknown>;
}

export interface EdgeStyle {
  lineWidth?: number;
  dashArray?: [number, number];
}

export interface FlowEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  animated?: boolean;
  style?: EdgeStyle;
  color?: string;
  /** 出发端口方向 */
  sourcePort?: PortDirection;
  /** 目标端口方向 */
  targetPort?: PortDirection;
  /** 用户自定义曲线控制点 */
  controlPoints?: Vec3[];
  /** 文字样式 */
  textStyle?: TextStyle;
  /** 用户自定义数据 */
  metadata?: Record<string, unknown>;
}

export interface Layer {
  id: string;
  label: string;
  zIndex: number;
  color: string;
  opacity: number;
  /** 是否可见，默认 true */
  visible?: boolean;
  /** 是否锁定（禁止编辑），默认 false */
  locked?: boolean;
  /** 文字样式 */
  textStyle?: TextStyle;
}

export interface FlowGraph {
  version: string;
  layers: Layer[];
  nodes: FlowNode[];
  edges: FlowEdge[];
  /** 图级元数据 */
  metadata?: GraphMetadata;
}
