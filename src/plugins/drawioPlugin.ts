/**
 * DrawIO (.drawio / .xml) 导入插件
 *
 * 解析 DrawIO 的 mxGraphModel XML 结构，提取节点和边，
 * 映射形状和样式到 Zedlo 的 FlowGraph 格式。
 *
 * DrawIO 数据结构：
 * - mxfile > diagram > mxGraphModel > root > mxCell[]
 * - mxCell vertex=1 → 节点（形状由 style 字段决定）
 * - mxCell edge=1   → 边（source/target 属性指向节点 ID）
 * - mxCell 可以有 parent 属性（用于分组/泳道→映射为 Layer）
 */
import type { PluginParser, FlowGraph, FlowNode, FlowEdge, Layer, Vec3 } from '../types';

// ─── 形状映射 ────────────────────────────────────────────────

/** DrawIO style 中的 shape 关键字 → Zedlo shape */
const SHAPE_MAP: Record<string, string> = {
  // 基础形状
  rectangle: 'box',
  rounded: 'rounded-box',
  ellipse: 'sphere',
  rhombus: 'diamond',
  cylinder: 'cylinder',
  cylinder3: 'cylinder',
  triangle: 'cone',
  // 特殊形状
  hexagon: 'box',
  parallelogram: 'box',
  trapezoid: 'box',
  cloud: 'sphere',
  process: 'box',
  // 默认兜底在 parseShape() 中处理
};

/** DrawIO style 字符串中常用的颜色映射 */
const DEFAULT_COLORS = [
  '#6366f1',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
];

/** 从 DrawIO style 字符串中提取 key=value 对 */
function parseStyleMap(style: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const part of style.split(';')) {
    const eq = part.indexOf('=');
    if (eq > 0) {
      map.set(part.slice(0, eq).trim(), part.slice(eq + 1).trim());
    } else if (part.trim()) {
      // 无 = 的部分视为形状关键字
      map.set('_shape', part.trim());
    }
  }
  return map;
}

/** 从 style map 推断 Zedlo 形状 */
function resolveShape(styleMap: Map<string, string>): string {
  // 优先使用 shape= 属性
  const shapeAttr = styleMap.get('shape');
  if (shapeAttr) {
    const mapped = SHAPE_MAP[shapeAttr];
    if (mapped) return mapped;
    // mxgraph.* 形状名统一为 box
    if (shapeAttr.startsWith('mxgraph.')) return 'box';
  }

  // 再看 _shape（无 = 的首段关键字）
  const implicitShape = styleMap.get('_shape');
  if (implicitShape) {
    const mapped = SHAPE_MAP[implicitShape];
    if (mapped) return mapped;
  }

  // 判断圆角矩形
  if (styleMap.has('rounded') && styleMap.get('rounded') !== '0') {
    return 'rounded-box';
  }

  // 判断椭圆（style 中有 ellipse）
  if (implicitShape === 'ellipse') return 'sphere';

  return 'box';
}

/** 从 style map 提取颜色 */
function resolveColor(styleMap: Map<string, string>, index: number): string {
  const fill = styleMap.get('fillColor');
  if (fill && fill !== 'none' && fill !== 'default') return fill;
  return DEFAULT_COLORS[index % DEFAULT_COLORS.length];
}

/** 从 mxCell value 中提取纯文本标签（去除 HTML 标签） */
function extractLabel(value: string | null): string {
  if (!value) return '';
  // 去除 HTML 标签
  return value.replace(/<[^>]*>/g, '').trim();
}

// ─── 容器检测辅助函数 ──────────────────────────────────────

/** 容器关键字列表：style 中含这些关键字时视为容器 */
const CONTAINER_STYLE_KEYWORDS = ['swimlane', 'group'];

/**
 * 多信号检测 cell 是否为容器。
 * - style 含 swimlane/group → true
 * - container="1" 属性 → true
 * - 被其他 cell 引用为 parent → true
 */
function isContainer(
  cell: Element,
  styleMap: Map<string, string>,
  childParentRefs: Set<string>,
): boolean {
  const id = cell.getAttribute('id');

  // 信号 1a：style 隐式关键字（无 = 的首段，如 "swimlane;..."）
  const implicitShape = styleMap.get('_shape');
  if (implicitShape && CONTAINER_STYLE_KEYWORDS.includes(implicitShape)) return true;

  // 信号 1b：style 显式键值对（如 "swimlane=1;collapsible=0;"）
  for (const keyword of CONTAINER_STYLE_KEYWORDS) {
    const val = styleMap.get(keyword);
    if (val && val !== '0') return true;
  }

  // 信号 2：container 属性
  if (cell.getAttribute('container') === '1') return true;

  // 信号 3：被其他 cell 引用为 parent
  if (id && childParentRefs.has(id)) return true;

  return false;
}

/**
 * 沿 parent chain 向上找最近的容器。
 * 防循环用 visited set。
 */
function findAncestorLayer(
  cellId: string,
  containerLayerMap: Map<string, string>,
  cellParentMap: Map<string, string>,
): string | null {
  const visited = new Set<string>();
  let current = cellParentMap.get(cellId);
  while (current && !visited.has(current)) {
    visited.add(current);
    const layerId = containerLayerMap.get(current);
    if (layerId) return layerId;
    current = cellParentMap.get(current);
  }
  return null;
}

/**
 * 计算 cell 的嵌套深度（排除根 0/1）。
 */
function getDepth(cellId: string, cellParentMap: Map<string, string>): number {
  const visited = new Set<string>();
  let depth = 0;
  let current = cellParentMap.get(cellId);
  while (current && current !== '0' && current !== '1' && !visited.has(current)) {
    visited.add(current);
    depth++;
    current = cellParentMap.get(current);
  }
  return depth;
}

// ─── XML 解析 ────────────────────────────────────────────────

/**
 * 使用 DOMParser 解析 DrawIO XML。
 * 支持两种根格式：<mxfile> 和直接的 <mxGraphModel>。
 */
function parseMxCells(content: string): Element[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(content, 'text/xml');

  // 检查 XML 解析错误
  const parseError = doc.querySelector('parsererror');
  if (parseError) {
    throw new Error('DrawIO XML 解析失败');
  }

  // 查找 mxGraphModel（可能在 mxfile>diagram 下或直接作为根元素）
  const model = doc.querySelector('mxGraphModel');
  if (!model) {
    // 尝试 base64 编码的 diagram（DrawIO 新版本格式）
    const diagram = doc.querySelector('diagram');
    if (diagram?.textContent) {
      // 尝试解码 base64（新版 DrawIO 可能压缩编码）
      // 但实际大多数 .drawio 文件是明文 XML，先不处理压缩格式
      throw new Error('不支持压缩格式的 DrawIO 文件，请在 DrawIO 中导出为未压缩 XML');
    }
    throw new Error('未找到 mxGraphModel 元素');
  }

  const root = model.querySelector('root');
  if (!root) {
    throw new Error('mxGraphModel 中未找到 root 元素');
  }

  return Array.from(root.querySelectorAll('mxCell'));
}

// ─── 插件实现 ────────────────────────────────────────────────

export class DrawIOPlugin implements PluginParser {
  name = 'drawio';
  extensions = ['.drawio', '.xml'];

  detect(content: string): boolean {
    const trimmed = content.trim();
    // DrawIO 文件特征：<mxfile 或 <mxGraphModel
    return /<mxfile[\s>]/.test(trimmed) || /<mxGraphModel[\s>]/.test(trimmed);
  }

  parse(content: string): FlowGraph {
    const cells = parseMxCells(content);

    // ── 预扫描：构建 parent 关系 ──────────────────────────
    const cellParentMap = new Map<string, string>(); // cellId → parentId
    const childParentRefs = new Set<string>(); // 被引用为 parent 的 cell id

    for (const cell of cells) {
      const id = cell.getAttribute('id');
      const parent = cell.getAttribute('parent');
      if (id && parent) {
        cellParentMap.set(id, parent);
        if (parent !== '0' && parent !== '1') {
          childParentRefs.add(parent);
        }
      }
    }

    // ── 阶段 1：多信号识别所有容器 ──────────────────────
    const containerIds = new Set<string>();
    const containerCells: { id: string; cell: Element; depth: number }[] = [];

    for (const cell of cells) {
      const id = cell.getAttribute('id');
      if (!id) continue;
      if (cell.getAttribute('vertex') !== '1') continue;

      const style = cell.getAttribute('style') ?? '';
      const styleMap = parseStyleMap(style);

      if (isContainer(cell, styleMap, childParentRefs)) {
        containerIds.add(id);
        containerCells.push({ id, cell, depth: getDepth(id, cellParentMap) });
      }
    }

    // 按深度排序（浅层优先），确保父容器先创建
    containerCells.sort((a, b) => a.depth - b.depth);

    // 容器 cell 作为 Layer
    const layerMap = new Map<string, Layer>();
    const containerLayerMap = new Map<string, string>(); // containerId → layerId

    // 构建容器 label 映射，用于给嵌套 swimlane 添加 pool 前缀
    const containerLabelMap = new Map<string, string>();
    for (const { id, cell } of containerCells) {
      containerLabelMap.set(id, extractLabel(cell.getAttribute('value')));
    }

    for (let i = 0; i < containerCells.length; i++) {
      const { id, cell, depth } = containerCells[i];
      let label = extractLabel(cell.getAttribute('value'));
      const layerId = `layer-${id}`;
      const zIndex = depth * 10 + i;

      // 如果父容器也是容器（如 Pool > Swimlane），给标签加父容器前缀
      const parentId = cellParentMap.get(id);
      if (parentId && containerIds.has(parentId)) {
        const parentLabel = containerLabelMap.get(parentId);
        if (parentLabel && label) {
          label = `${parentLabel} / ${label}`;
        }
      }

      layerMap.set(id, {
        id: layerId,
        label: label || `Layer ${i + 1}`,
        zIndex,
        color: DEFAULT_COLORS[i % DEFAULT_COLORS.length],
        opacity: 0.15,
      });
      containerLayerMap.set(id, layerId);
    }

    // 默认层（无 parent 或 parent=0/1 的节点）
    const defaultLayerId = 'layer-default';
    const defaultLayer: Layer = {
      id: defaultLayerId,
      label: 'Default',
      zIndex:
        layerMap.size > 0
          ? Math.max(...Array.from(layerMap.values()).map((l) => l.zIndex)) + 10
          : 0,
      color: '#64748b',
      opacity: 0.15,
    };

    // ── 阶段 2：提取节点 ──────────────────────────────────
    const nodes: FlowNode[] = [];
    const nodeIdMap = new Map<string, string>(); // drawio-id → zedlo-id
    let nodeIndex = 0;

    for (const cell of cells) {
      const id = cell.getAttribute('id');
      if (!id) continue;
      if (cell.getAttribute('vertex') !== '1') continue;
      if (containerIds.has(id)) continue; // 跳过容器本身（已作为 Layer）

      const style = cell.getAttribute('style') ?? '';
      const styleMap = parseStyleMap(style);
      const label = extractLabel(cell.getAttribute('value'));
      const parent = cell.getAttribute('parent');

      // 确定所属 Layer：
      // 1. 直接 parent 是容器
      // 2. 沿 parent chain 向上找最近容器
      // 3. 归入默认层
      let layerId = defaultLayerId;
      if (parent && containerLayerMap.has(parent)) {
        layerId = containerLayerMap.get(parent)!;
      } else if (parent) {
        const ancestorLayerId = findAncestorLayer(id, containerLayerMap, cellParentMap);
        if (ancestorLayerId) layerId = ancestorLayerId;
      }

      const zedloId = `node-${id}`;
      nodeIdMap.set(id, zedloId);

      nodes.push({
        id: zedloId,
        label: label || `Node ${nodeIndex + 1}`,
        layerId,
        shape: resolveShape(styleMap),
        color: resolveColor(styleMap, nodeIndex),
      });

      nodeIndex++;
    }

    // ── 阶段 3：提取边 ────────────────────────────────────
    const edges: FlowEdge[] = [];
    for (const cell of cells) {
      const id = cell.getAttribute('id');
      if (!id) continue;
      if (cell.getAttribute('edge') !== '1') continue;

      const source = cell.getAttribute('source');
      const target = cell.getAttribute('target');
      if (!source || !target) continue;

      const sourceId = nodeIdMap.get(source);
      const targetId = nodeIdMap.get(target);
      if (!sourceId || !targetId) continue;

      const style = cell.getAttribute('style') ?? '';
      const styleMap = parseStyleMap(style);
      const label = extractLabel(cell.getAttribute('value'));

      const isDashed = styleMap.has('dashed') && styleMap.get('dashed') !== '0';
      const color = styleMap.get('strokeColor');

      // Parse waypoints from mxGeometry > Array[as="points"] > mxPoint
      let controlPoints: Vec3[] | undefined;
      const geometry = cell.querySelector('mxGeometry');
      if (geometry) {
        const pointsArray = geometry.querySelector('Array[as="points"]');
        if (pointsArray) {
          const mxPoints = pointsArray.querySelectorAll('mxPoint');
          if (mxPoints.length > 0) {
            const SCALE = 100; // DrawIO uses pixel coords, Zedlo uses world units
            controlPoints = Array.from(mxPoints)
              .map((pt) => {
                const px = parseFloat(pt.getAttribute('x') ?? '0');
                const py = parseFloat(pt.getAttribute('y') ?? '0');
                // DrawIO Y → Zedlo Z (XZ plane), Y stays at 0
                return { x: px / SCALE, y: 0, z: py / SCALE };
              })
              .filter((p) => !isNaN(p.x) && !isNaN(p.z));
            if (controlPoints.length === 0) controlPoints = undefined;
          }
        }
      }

      edges.push({
        id: `edge-${id}`,
        source: sourceId,
        target: targetId,
        ...(label && { label }),
        ...(isDashed && { animated: true }),
        ...(color && color !== 'none' && color !== 'default' && { color }),
        ...(controlPoints && { controlPoints }),
      });
    }

    // 组装 layers
    const layers: Layer[] = [];
    if (layerMap.size > 0) {
      layers.push(...layerMap.values());
    }
    layers.push(defaultLayer);

    // 如果没有非默认层的节点，只保留默认层
    const usedLayerIds = new Set(nodes.map((n) => n.layerId));
    const finalLayers = layers.filter((l) => usedLayerIds.has(l.id));

    // 确保至少有一个层
    if (finalLayers.length === 0) {
      finalLayers.push(defaultLayer);
    }

    return {
      version: '2.0.0',
      layers: finalLayers,
      nodes,
      edges,
    };
  }
}
