import type { PluginParser, FlowGraph, FlowNode, FlowEdge, Layer } from '../types';

/** 层颜色预设色板 */
const LAYER_COLORS = [
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
];

const DEFAULT_NODE_COLOR = '#4a90d9';
const DEFAULT_LAYER_ID = 'layer-default';

/**
 * Graphviz DOT 导入插件。
 *
 * 支持的子集：
 * - digraph / graph 声明
 * - 节点声明：A [label="Label", shape=box, ...]
 * - 边连接：A -> B / A -- B（有向/无向）
 * - 边属性：A -> B [label="text", style=dashed]
 * - subgraph / cluster 分组 → 映射为 Layer
 * - 节点形状映射：box, rect, rectangle, ellipse, circle, diamond, cylinder, etc.
 * - 忽略的指令：rankdir, rank, fontname, fontsize, 注释等
 */
export class DotPlugin implements PluginParser {
  name = 'dot';
  extensions = ['.dot', '.gv'];

  detect(content: string): boolean {
    const trimmed = content.trim();
    // 匹配 graph/digraph 声明，且内容中包含 { 以区分 Mermaid (graph TD)
    return (
      /^(?:strict\s+)?(?:di)?graph\b/im.test(trimmed) &&
      trimmed.includes('{')
    );
  }

  parse(content: string): FlowGraph {
    const nodeMap = new Map<string, FlowNode>();
    const edges: FlowEdge[] = [];
    const layers: Layer[] = [];
    const nodeLayerMap = new Map<string, string>();

    // 预处理：去除 C/C++ 风格注释
    const cleaned = content
      .replace(/\/\*[\s\S]*?\*\//g, '') // 多行注释
      .replace(/\/\/[^\n]*/g, '')       // 单行 //
      .replace(/^#[^\n]*/gm, '');       // 行首 # 注释（仅匹配行首，避免误删颜色值）

    const lines = cleaned
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    // 解析分组栈
    const groupStack: { id: string; label: string }[] = [];
    let layerIndex = 0;
    let edgeIndex = 0;

    // 是否为有向图
    const isDigraph = /^(?:strict\s+)?digraph\b/im.test(content.trim());

    // 忽略的顶层属性关键字
    const GRAPH_ATTRS = [
      'rankdir', 'rank', 'fontname', 'fontsize', 'fontcolor',
      'bgcolor', 'concentrate', 'compound', 'splines', 'overlap',
      'nodesep', 'ranksep', 'margin', 'pad', 'size', 'ratio',
      'ordering', 'outputorder', 'newrank', 'layout',
    ];

    for (const line of lines) {
      // 跳过 graph/digraph 声明行
      if (/^(?:strict\s+)?(?:di)?graph\b/i.test(line)) continue;

      // subgraph cluster 开始
      const subgraphMatch = line.match(
        /^subgraph\s+(?:cluster_?)?(\w+)\s*\{?\s*$/i,
      );
      if (subgraphMatch) {
        const alias = subgraphMatch[1];
        const layerId = `layer-${alias}`;
        layers.push({
          id: layerId,
          label: alias,
          zIndex: layerIndex++,
          color: LAYER_COLORS[layers.length % LAYER_COLORS.length],
          opacity: 0.15,
        });
        groupStack.push({ id: layerId, label: alias });
        continue;
      }

      // 分组结束
      if (line === '}') {
        if (groupStack.length > 0) {
          groupStack.pop();
        }
        continue;
      }

      // 跳过纯属性设置行：key=value 或 key="value"
      // 例如 label="My Cluster" 在 subgraph 内部
      if (/^(?:label|style|color|fillcolor|fontname|fontsize|fontcolor|penwidth|pencolor)\s*=/i.test(line)) {
        // 如果在 subgraph 内且是 label，更新层标签
        if (/^label\s*=/i.test(line) && groupStack.length > 0) {
          const labelMatch = line.match(/^label\s*=\s*"?([^";\]]+)"?\s*;?\s*$/i);
          if (labelMatch) {
            const currentGroup = groupStack[groupStack.length - 1];
            currentGroup.label = labelMatch[1].trim();
            const layer = layers.find((l) => l.id === currentGroup.id);
            if (layer) layer.label = currentGroup.label;
          }
        }
        continue;
      }

      // 跳过 node/edge/graph 全局属性声明
      if (/^(?:node|edge|graph)\s*\[/i.test(line)) continue;

      // 跳过顶层图属性
      if (GRAPH_ATTRS.some((a) => new RegExp(`^${a}\\s*=`, 'i').test(line))) continue;

      // 边连接：A -> B 或 A -- B（可选属性）
      const arrowOp = isDigraph ? '->' : '--';
      const edgeMatch = line.match(
        new RegExp(
          `^("(?:[^"\\\\]|\\\\.)*"|\\w+)\\s*${escapeRegex(arrowOp)}\\s*("(?:[^"\\\\]|\\\\.)*"|\\w+)\\s*(?:\\[([^\\]]*)\\])?\\s*;?\\s*$`,
        ),
      );
      if (edgeMatch) {
        const sourceRaw = stripQuotes(edgeMatch[1]);
        const targetRaw = stripQuotes(edgeMatch[2]);
        const attrs = edgeMatch[3] ? parseAttrs(edgeMatch[3]) : {};

        const sourceId = ensureNode(sourceRaw, nodeMap, nodeLayerMap, groupStack);
        const targetId = ensureNode(targetRaw, nodeMap, nodeLayerMap, groupStack);

        const isDashed = attrs.style === 'dashed' || attrs.style === 'dotted';
        edges.push({
          id: `edge-${edgeIndex++}`,
          source: sourceId,
          target: targetId,
          label: attrs.label,
          animated: isDashed,
        });
        continue;
      }

      // 链式边：A -> B -> C [attrs]
      const chainParts = line.split(new RegExp(`\\s*${escapeRegex(arrowOp)}\\s*`));
      if (chainParts.length > 2) {
        // 去除最后一个元素的 [attrs] 和分号
        const lastPart = chainParts[chainParts.length - 1].replace(/\s*\[[^\]]*\]\s*;?\s*$/, '').replace(/\s*;?\s*$/, '');
        chainParts[chainParts.length - 1] = lastPart;

        let valid = true;
        for (const part of chainParts) {
          if (!/^("(?:[^"\\]|\\.)*"|\w+)$/.test(part.trim())) {
            valid = false;
            break;
          }
        }

        if (valid) {
          for (let i = 0; i < chainParts.length - 1; i++) {
            const srcRaw = stripQuotes(chainParts[i].trim());
            const tgtRaw = stripQuotes(chainParts[i + 1].trim());
            const srcId = ensureNode(srcRaw, nodeMap, nodeLayerMap, groupStack);
            const tgtId = ensureNode(tgtRaw, nodeMap, nodeLayerMap, groupStack);
            edges.push({
              id: `edge-${edgeIndex++}`,
              source: srcId,
              target: tgtId,
              animated: false,
            });
          }
          continue;
        }
      }

      // 节点声明：A [label="Label", shape=box]
      const nodeMatch = line.match(
        /^("(?:[^"\\]|\\.)*"|\w+)\s*\[([^\]]*)\]\s*;?\s*$/,
      );
      if (nodeMatch) {
        const raw = stripQuotes(nodeMatch[1]);
        const attrs = parseAttrs(nodeMatch[2]);
        const id = sanitizeId(raw);
        const shape = mapDotShape(attrs.shape);
        const label = attrs.label ?? raw;
        const color = attrs.color ?? attrs.fillcolor ?? DEFAULT_NODE_COLOR;
        const layerId =
          groupStack.length > 0
            ? groupStack[groupStack.length - 1].id
            : DEFAULT_LAYER_ID;

        nodeMap.set(id, { id, label, shape, color, layerId });
        nodeLayerMap.set(id, layerId);
        continue;
      }

      // 裸节点声明（无属性）：A;
      const bareMatch = line.match(/^("(?:[^"\\]|\\.)*"|\w+)\s*;?\s*$/);
      if (bareMatch) {
        const raw = stripQuotes(bareMatch[1]);
        ensureNode(raw, nodeMap, nodeLayerMap, groupStack);
        continue;
      }
    }

    // 确保至少有一个默认层
    const usedLayers = new Set(nodeLayerMap.values());
    if (usedLayers.size === 0 || usedLayers.has(DEFAULT_LAYER_ID)) {
      layers.unshift({
        id: DEFAULT_LAYER_ID,
        label: 'Default',
        zIndex: -1,
        color: '#6366f1',
        opacity: 0.15,
      });
    }

    // 为没有层归属的节点分配默认层
    for (const node of nodeMap.values()) {
      if (!node.layerId) {
        node.layerId = DEFAULT_LAYER_ID;
      }
    }

    // 规范化 zIndex
    layers.sort((a, b) => a.zIndex - b.zIndex);
    layers.forEach((l, i) => (l.zIndex = i));

    return {
      version: '2.0.0',
      layers,
      nodes: [...nodeMap.values()],
      edges,
    };
  }
}

function stripQuotes(s: string): string {
  const trimmed = s.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1).replace(/\\"/g, '"');
  }
  return trimmed;
}

function sanitizeId(raw: string): string {
  return `node-${raw.replace(/[^a-zA-Z0-9_.-]/g, '_')}`;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function ensureNode(
  raw: string,
  nodeMap: Map<string, FlowNode>,
  nodeLayerMap: Map<string, string>,
  groupStack: { id: string; label: string }[],
): string {
  const id = sanitizeId(raw);
  if (!nodeMap.has(id)) {
    const layerId =
      groupStack.length > 0
        ? groupStack[groupStack.length - 1].id
        : DEFAULT_LAYER_ID;
    nodeMap.set(id, {
      id,
      label: raw,
      shape: 'box',
      color: DEFAULT_NODE_COLOR,
      layerId,
    });
    nodeLayerMap.set(id, layerId);
  }
  return id;
}

/** 解析 DOT 属性字符串 key=value, key="value" */
function parseAttrs(attrStr: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  // 匹配 key=value 或 key="value"
  const re = /(\w+)\s*=\s*(?:"((?:[^"\\]|\\.)*)"|(\w+))/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(attrStr)) !== null) {
    attrs[m[1].toLowerCase()] = (m[2] ?? m[3]).replace(/\\"/g, '"');
  }
  return attrs;
}

function mapDotShape(shape: string | undefined): string {
  if (!shape) return 'box';
  switch (shape.toLowerCase()) {
    case 'box':
    case 'rect':
    case 'rectangle':
    case 'square':
    case 'record':
    case 'mrecord':
      return 'box';
    case 'ellipse':
    case 'oval':
    case 'circle':
    case 'point':
      return 'sphere';
    case 'diamond':
      return 'diamond';
    case 'cylinder':
      return 'cylinder';
    case 'triangle':
    case 'invtriangle':
      return 'cone';
    case 'doublecircle':
    case 'doubleoctagon':
      return 'torus';
    case 'rounded':
    case 'tab':
    case 'folder':
    case 'component':
    case 'box3d':
      return 'rounded-box';
    case 'none':
    case 'plaintext':
    case 'plain':
      return 'box';
    default:
      return 'box';
  }
}
