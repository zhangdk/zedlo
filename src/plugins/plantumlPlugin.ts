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
 * PlantUML 导入插件。
 *
 * 支持的子集：
 * - @startuml / @enduml 包围
 * - 节点（自动从箭头语句中提取）
 * - 箭头连接：A --> B, A -> B, A ..> B, A -- B, A -left-> B 等
 * - 边标签：A --> B : label
 * - 节点声明：node "Label" as alias, [Component], (UseCase), :Actor:
 * - package / rectangle / together 分组 → 映射为 Layer
 * - skinparam / note / title / header / legend 等指令忽略
 */
export class PlantUMLPlugin implements PluginParser {
  name = 'plantuml';
  extensions = ['.puml', '.plantuml', '.pu', '.wsd'];

  detect(content: string): boolean {
    const trimmed = content.trim();
    return /^@startuml/m.test(trimmed);
  }

  parse(content: string): FlowGraph {
    const lines = content
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    const nodeMap = new Map<string, FlowNode>();
    const edges: FlowEdge[] = [];
    const layers: Layer[] = [];
    const nodeLayerMap = new Map<string, string>();

    // 解析分组栈
    const groupStack: { id: string; label: string }[] = [];
    let layerIndex = 0;

    // 忽略的指令前缀
    const SKIP_PREFIXES = [
      '@startuml', '@enduml', 'skinparam', 'hide ', 'show ', 'scale ',
      'title ', 'header ', 'footer ', 'legend', 'end legend', 'note ',
      'end note', 'caption ', 'left to right', 'top to bottom',
      "'",  // 单行注释
    ];

    for (const line of lines) {
      // 跳过指令和注释
      const lower = line.toLowerCase();
      if (SKIP_PREFIXES.some((p) => lower.startsWith(p))) continue;
      if (line.startsWith('!')) continue; // !include, !define 等

      // 分组开始：package / rectangle / together / namespace / frame / cloud / database / folder
      // 必须以 { 结尾才视为分组，否则 database/cloud 等关键字会被当作节点声明
      const groupMatch = line.match(
        /^(?:package|rectangle|together|namespace|frame|cloud|database|folder)\s+(?:"([^"]+)"|(\S+))\s*(?:as\s+(\S+))?\s*\{\s*$/i,
      );
      if (groupMatch) {
        const label = groupMatch[1] ?? groupMatch[2];
        const alias = groupMatch[3] ?? `group-${layerIndex}`;
        const layerId = `layer-${alias}`;
        layers.push({
          id: layerId,
          label,
          zIndex: layerIndex++,
          color: LAYER_COLORS[layers.length % LAYER_COLORS.length],
          opacity: 0.15,
        });
        groupStack.push({ id: layerId, label });
        continue;
      }

      // 分组结束
      if (line === '}') {
        groupStack.pop();
        continue;
      }

      // 箭头连接：A --> B : label
      // 支持 ->, -->, ..>, -left->, -right->, etc.
      // 节点引用支持：[Component], (UseCase), :Actor:, "quoted", plain
      const arrowMatch = line.match(
        /^(\[[^\]]+\]|\([^)]+\)|:[^:]+:|"[^"]+"|[\w.]+)\s*([-.<>|*o#]+)\s*(\[[^\]]+\]|\([^)]+\)|:[^:]+:|"[^"]+"|[\w.]+)\s*(?::\s*(.+))?$/,
      );
      if (arrowMatch) {
        const sourceRaw = stripBrackets(arrowMatch[1]);
        const arrow = arrowMatch[2];
        const targetRaw = stripBrackets(arrowMatch[3]);
        const edgeLabel = arrowMatch[4]?.trim();

        const sourceId = ensureNode(sourceRaw, nodeMap, nodeLayerMap, groupStack);
        const targetId = ensureNode(targetRaw, nodeMap, nodeLayerMap, groupStack);

        const isDashed = arrow.includes('..');
        edges.push({
          id: `edge-${edges.length}`,
          source: sourceId,
          target: targetId,
          label: edgeLabel,
          animated: isDashed,
        });
        continue;
      }

      // 组件语法：[Component Name] as alias
      const componentMatch = line.match(/^\[([^\]]+)\]\s*(?:as\s+(\S+))?/);
      if (componentMatch) {
        const label = componentMatch[1];
        const alias = componentMatch[2] ?? label;
        ensureNodeWithShape(alias, label, 'box', nodeMap, nodeLayerMap, groupStack);
        continue;
      }

      // 用例语法：(Use Case) as alias
      const usecaseMatch = line.match(/^\(([^)]+)\)\s*(?:as\s+(\S+))?/);
      if (usecaseMatch) {
        const label = usecaseMatch[1];
        const alias = usecaseMatch[2] ?? label;
        ensureNodeWithShape(alias, label, 'sphere', nodeMap, nodeLayerMap, groupStack);
        continue;
      }

      // Actor 语法：:Actor Name: as alias
      const actorMatch = line.match(/^:([^:]+):\s*(?:as\s+(\S+))?/);
      if (actorMatch) {
        const label = actorMatch[1];
        const alias = actorMatch[2] ?? label;
        ensureNodeWithShape(alias, label, 'capsule', nodeMap, nodeLayerMap, groupStack);
        continue;
      }

      // 显式节点声明：node "Label" as alias
      // 或者简写：state "Label" as alias, entity "Label" as alias
      const declMatch = line.match(
        /^(?:node|state|entity|object|artifact|component|interface|storage|queue|stack|card|database|cloud|folder)\s+"([^"]+)"\s+as\s+(\S+)/i,
      );
      if (declMatch) {
        const label = declMatch[1];
        const alias = declMatch[2];
        const shape = mapPlantUMLType(line.split(/\s/)[0].toLowerCase());
        ensureNodeWithShape(alias, label, shape, nodeMap, nodeLayerMap, groupStack);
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

/** 去除引号、方括号、圆括号、冒号等包围符 */
function stripBrackets(s: string): string {
  if (s.startsWith('"') && s.endsWith('"')) return s.slice(1, -1);
  if (s.startsWith('[') && s.endsWith(']')) return s.slice(1, -1);
  if (s.startsWith('(') && s.endsWith(')')) return s.slice(1, -1);
  if (s.startsWith(':') && s.endsWith(':')) return s.slice(1, -1);
  return s;
}

function sanitizeId(raw: string): string {
  return `node-${raw.replace(/[^a-zA-Z0-9_.-]/g, '_')}`;
}

function ensureNode(
  raw: string,
  nodeMap: Map<string, FlowNode>,
  nodeLayerMap: Map<string, string>,
  groupStack: { id: string; label: string }[],
): string {
  const id = sanitizeId(raw);
  if (!nodeMap.has(id)) {
    nodeMap.set(id, {
      id,
      label: raw,
      shape: 'box',
      color: DEFAULT_NODE_COLOR,
      layerId: '',
    });
  }
  // 如果在分组内且尚未分配层
  const node = nodeMap.get(id)!;
  if (!node.layerId && groupStack.length > 0) {
    node.layerId = groupStack[groupStack.length - 1].id;
    nodeLayerMap.set(id, node.layerId);
  } else if (!node.layerId) {
    node.layerId = DEFAULT_LAYER_ID;
    nodeLayerMap.set(id, DEFAULT_LAYER_ID);
  }
  return id;
}

function ensureNodeWithShape(
  alias: string,
  label: string,
  shape: string,
  nodeMap: Map<string, FlowNode>,
  nodeLayerMap: Map<string, string>,
  groupStack: { id: string; label: string }[],
): string {
  const id = sanitizeId(alias);
  if (!nodeMap.has(id)) {
    const layerId =
      groupStack.length > 0 ? groupStack[groupStack.length - 1].id : DEFAULT_LAYER_ID;
    nodeMap.set(id, {
      id,
      label,
      shape,
      color: DEFAULT_NODE_COLOR,
      layerId,
    });
    nodeLayerMap.set(id, layerId);
  }
  return id;
}

function mapPlantUMLType(type: string): string {
  switch (type) {
    case 'storage':
    case 'database':
      return 'cylinder';
    case 'interface':
    case 'cloud':
      return 'sphere';
    case 'queue':
    case 'stack':
    case 'folder':
      return 'box';
    case 'card':
      return 'rounded-box';
    default:
      return 'box';
  }
}
