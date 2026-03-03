import type { PluginParser, FlowGraph, FlowNode, FlowEdge, Layer } from '../types';

/** subgraph 层颜色预设色板 */
const LAYER_COLORS = ['#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4'];

/** 节点默认颜色 */
const DEFAULT_NODE_COLOR = '#4a90d9';

/** 默认层 ID */
const DEFAULT_LAYER_ID = 'layer-default';

// ─── 节点 ID 正则（支持连字符） ─────────────────────────────

const NODE_ID = '[a-zA-Z_][a-zA-Z0-9_-]*';

// ─── cleanLabel ─────────────────────────────────────────────

/**
 * 清洗标签文本：去引号、转换 HTML 换行、去除 HTML 标签、解码实体。
 */
function cleanLabel(raw: string): string {
  let label = raw;
  // 1. 去除首尾引号
  if (
    (label.startsWith('"') && label.endsWith('"')) ||
    (label.startsWith("'") && label.endsWith("'"))
  ) {
    label = label.slice(1, -1);
  }
  // 2. <br/> / <br> / <br /> → \n
  label = label.replace(/<br\s*\/?>/gi, '\n');
  // 3. 去除其余 HTML 标签
  label = label.replace(/<[^>]+>/g, '');
  // 4. 解码 HTML 实体
  label = label
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
  return label.trim();
}

// ─── 形状解析 ───────────────────────────────────────────────

interface ShapeMapping {
  shape: string;
  label: string;
}

/**
 * 解析节点定义中的形状和标签。
 * 从最具体到最不具体的顺序匹配。
 */
function parseNodeShape(raw: string): ShapeMapping {
  // ((( ... ))) → sphere (double circle)
  const doubleCircleMatch = raw.match(/^\(\(\(\s*(.*?)\s*\)\)\)$/);
  if (doubleCircleMatch) {
    return { shape: 'sphere', label: doubleCircleMatch[1] };
  }

  // {{ ... }} → box (hexagon)
  const hexagonMatch = raw.match(/^\{\{\s*(.*?)\s*\}\}$/);
  if (hexagonMatch) {
    return { shape: 'box', label: hexagonMatch[1] };
  }

  // [[ ... ]] → box (subroutine)
  const subroutineMatch = raw.match(/^\[\[\s*(.*?)\s*\]\]$/);
  if (subroutineMatch) {
    return { shape: 'box', label: subroutineMatch[1] };
  }

  // ([ ... ]) → rounded-box (stadium)
  const stadiumMatch = raw.match(/^\(\[\s*(.*?)\s*\]\)$/);
  if (stadiumMatch) {
    return { shape: 'rounded-box', label: stadiumMatch[1] };
  }

  // [( ... )] → cylinder
  const cylinderMatch = raw.match(/^\[\(\s*(.*?)\s*\)\]$/);
  if (cylinderMatch) {
    return { shape: 'cylinder', label: cylinderMatch[1] };
  }

  // [/ ... \] → box (trapezoid)
  const trapezoidMatch = raw.match(/^\[\/\s*(.*?)\s*\\\]$/);
  if (trapezoidMatch) {
    return { shape: 'box', label: trapezoidMatch[1] };
  }

  // [\ ... /] → box (inverse trapezoid)
  const invTrapezoidMatch = raw.match(/^\[\\\s*(.*?)\s*\/\]$/);
  if (invTrapezoidMatch) {
    return { shape: 'box', label: invTrapezoidMatch[1] };
  }

  // [/ ... /] → box (parallelogram fallback)
  const parallelogramMatch = raw.match(/^\[\/\s*(.*?)\s*\/\]$/);
  if (parallelogramMatch) {
    return { shape: 'box', label: parallelogramMatch[1] };
  }

  // (( ... )) → sphere (circle)
  const circleMatch = raw.match(/^\(\(\s*(.*?)\s*\)\)$/);
  if (circleMatch) {
    return { shape: 'sphere', label: circleMatch[1] };
  }

  // > ... ] → box (asymmetric/flag)
  const asymmetricMatch = raw.match(/^>\s*(.*?)\s*\]$/);
  if (asymmetricMatch) {
    return { shape: 'box', label: asymmetricMatch[1] };
  }

  // [ ... ] → box
  const boxMatch = raw.match(/^\[\s*(.*?)\s*\]$/);
  if (boxMatch) {
    return { shape: 'box', label: boxMatch[1] };
  }

  // ( ... ) → sphere
  const sphereMatch = raw.match(/^\(\s*(.*?)\s*\)$/);
  if (sphereMatch) {
    return { shape: 'sphere', label: sphereMatch[1] };
  }

  // { ... } → diamond
  const diamondMatch = raw.match(/^\{\s*(.*?)\s*\}$/);
  if (diamondMatch) {
    return { shape: 'diamond', label: diamondMatch[1] };
  }

  // 无括号 → box，label 为空
  return { shape: 'box', label: '' };
}

// ─── 节点提取 ───────────────────────────────────────────────

/**
 * 从 token 中提取节点 ID、形状和标签。
 * token 可能是 "A"、"A[Label]"、"A{Label}" 等。
 */
function extractNodeDef(token: string): { id: string; shape: string; label: string } {
  const idMatch = token.match(new RegExp('^(' + NODE_ID + ')'));
  if (!idMatch) {
    return { id: token, shape: 'box', label: cleanLabel(token) };
  }

  const id = idMatch[1];
  const rest = token.slice(id.length);

  if (rest.length === 0) {
    // 无括号，纯 ID
    return { id, shape: 'box', label: id };
  }

  const { shape, label } = parseNodeShape(rest);
  return { id, shape, label: cleanLabel(label) || id };
}

// ─── 节点 token 正则 ────────────────────────────────────────

/**
 * 节点 token 正则模式（支持连字符 ID + 所有形状变体）。
 * 从最具体到最不具体。
 */
const NODE_TOKEN_PATTERN =
  '(' +
  NODE_ID +
  '(?:' +
  '\\(\\(\\(' +
  '[^)]*' +
  '\\)\\)\\)' + // (((Label)))
  '|\\{\\{' +
  '[^}]*' +
  '\\}\\}' + // {{Label}}
  '|\\[\\[' +
  '[^\\]]*' +
  '\\]\\]' + // [[Label]]
  '|\\(\\[' +
  '[^\\]]*' +
  '\\]\\)' + // ([Label])
  '|\\[\\(' +
  '[^)]*' +
  '\\)\\]' + // [(Label)]
  '|\\[\\/[^\\\\]*\\\\\\]' + // [/Label\]
  '|\\[\\\\[^/]*\\/\\]' + // [\Label/]
  '|\\[\\/[^/]*\\/\\]' + // [/Label/]
  '|\\(\\(' +
  '[^)]*' +
  '\\)\\)' + // ((Label))
  '|>[^\\]]*\\]' + // >Label]
  '|\\[' +
  '[^\\]]*' +
  '\\]' + // [Label]
  '|\\(' +
  '[^)]*' +
  '\\)' + // (Label)
  '|\\{' +
  '[^}]*' +
  '\\}' + // {Label}
  ')?)';

// ─── 箭头分类 ───────────────────────────────────────────────

/**
 * 箭头正则（用于 segmentRegex，从最具体到最不具体）。
 * 支持变长箭头如 ----, --->, <--->, 等。
 */
const ARROW_PATTERN =
  '(<-{2,}>|[ox]-{2,}[ox]|-\\.->|~{3,}|-{2,}>|={2,}>|={3,}|-\\.-|-{2,}[ox]|-{3,})';

interface ArrowProps {
  dashed: boolean;
  thick: boolean;
  bidirectional: boolean;
  invisible: boolean;
}

function classifyArrow(arrow: string): ArrowProps {
  return {
    dashed: arrow === '-.->' || arrow === '-.-',
    thick: /^={2,}>?$/.test(arrow),
    bidirectional: /^<-{2,}>$/.test(arrow) || /^[ox]-{2,}[ox]$/.test(arrow),
    invisible: /^~{3,}$/.test(arrow),
  };
}

// ─── 预处理管道 ──────────────────────────────────────────────

interface PreprocessResult {
  lines: string[];
  classApplications: Map<string, string>;
}

/**
 * 在 `&` 位置（须在括号外且两侧有空格）分割节点列表。
 */
function splitByAmpersand(text: string): string[] {
  const parts: string[] = [];
  let current = '';
  let depth = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '[' || ch === '(' || ch === '{') depth++;
    if (ch === ']' || ch === ')' || ch === '}') depth--;
    if (
      depth === 0 &&
      ch === '&' &&
      i > 0 &&
      text[i - 1] === ' ' &&
      i < text.length - 1 &&
      text[i + 1] === ' '
    ) {
      parts.push(current.trimEnd());
      current = '';
      i++; // skip space after &
      continue;
    }
    current += ch;
  }
  if (current.trim().length > 0) {
    parts.push(current.trimStart());
  }
  return parts;
}

/**
 * 展开 `&` 操作符为笛卡尔积行。
 * `A & B --> C & D` → 4 行。
 */
function expandAmpersand(line: string): string[] {
  if (!/ & /.test(line)) return [line];

  // 在行中查找箭头（含可选 |label|）
  const arrowRegex = new RegExp(ARROW_PATTERN + '(?:\\|[^|]*\\|)?');
  const match = line.match(arrowRegex);
  if (!match || match.index === undefined) return [line];

  const arrowStart = match.index;
  const arrowEnd = arrowStart + match[0].length;

  const leftPart = line.slice(0, arrowStart).trim();
  const arrowPart = match[0];
  const rightPart = line.slice(arrowEnd).trim();

  const leftNodes = splitByAmpersand(leftPart);
  const rightNodes = splitByAmpersand(rightPart);

  if (leftNodes.length <= 1 && rightNodes.length <= 1) return [line];

  const results: string[] = [];
  for (const l of leftNodes) {
    for (const r of rightNodes) {
      results.push(`${l.trim()} ${arrowPart} ${r.trim()}`);
    }
  }
  return results;
}

/**
 * 预处理原始行：行尾注释截断、:::className 剥离、分号分行、& 展开。
 */
function preprocessLines(rawLines: string[]): PreprocessResult {
  const result: string[] = [];
  const classApplications = new Map<string, string>();

  for (let rawLine of rawLines) {
    // 1. 行尾注释：截断 %% 之后的内容（但跳过整行注释）
    const commentIdx = rawLine.indexOf('%%');
    if (commentIdx > 0) {
      rawLine = rawLine.slice(0, commentIdx);
    }

    // 2. 剥离 :::className，记录 nodeId→className
    //    匹配 nodeId + 可选形状部分 + :::className
    rawLine = rawLine.replace(
      new RegExp('(' + NODE_ID + ')(\\S*):::((' + NODE_ID + '))', 'g'),
      (_match, nodeId: string, shapePart: string, _full: string, className: string) => {
        classApplications.set(nodeId, className);
        return nodeId + shapePart;
      },
    );

    // 3. 分号分行（感知括号深度，避免切割 HTML 实体如 &amp; &lt;）
    const parts: string[] = [];
    {
      let current = '';
      let depth = 0;
      for (let i = 0; i < rawLine.length; i++) {
        const ch = rawLine[i];
        if (ch === '[' || ch === '(' || ch === '{') depth++;
        if (ch === ']' || ch === ')' || ch === '}') depth--;
        if (depth === 0 && ch === ';') {
          parts.push(current);
          current = '';
          continue;
        }
        current += ch;
      }
      parts.push(current);
    }

    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.length === 0) continue;

      // 4. 展开 & 操作符
      const expanded = expandAmpersand(trimmed);
      result.push(...expanded);
    }
  }

  return { lines: result, classApplications };
}

// ─── 样式解析辅助 ────────────────────────────────────────────

/**
 * 解析 style/classDef 的键值对字符串。
 * `fill:#f9f,stroke:#333` → Map { fill: '#f9f', stroke: '#333' }
 */
function parseStyleProps(styleStr: string): Map<string, string> {
  const props = new Map<string, string>();
  const pairs = styleStr.split(',');
  for (const pair of pairs) {
    const colonIdx = pair.indexOf(':');
    if (colonIdx > 0) {
      const key = pair.slice(0, colonIdx).trim();
      const value = pair.slice(colonIdx + 1).trim();
      props.set(key, value);
    }
  }
  return props;
}

// ─── 边解析 ─────────────────────────────────────────────────

interface EdgeParseResult {
  sourceToken: string;
  targetToken: string;
  label: string;
  dashed: boolean;
  thick: boolean;
  invisible?: boolean;
}

/**
 * 解析一行中的所有边（含链式箭头 + 多种箭头类型 + 文本标签）。
 */
function parseEdgeLineAll(line: string): EdgeParseResult[] {
  const NT = NODE_TOKEN_PATTERN;

  // ── 1. 先尝试链式解析 ──
  const results: EdgeParseResult[] = [];
  let remaining = line;

  const firstNodeRegex = new RegExp('^' + NT + '\\s*');
  const firstMatch = remaining.match(firstNodeRegex);
  if (!firstMatch) return [];

  let prevToken = firstMatch[1];
  remaining = remaining.slice(firstMatch[0].length);

  // 段正则：ARROW[|label|] NODE
  const segmentRegex = new RegExp('^' + ARROW_PATTERN + '(?:\\|(.+?)\\|)?\\s*' + NT + '\\s*');

  let segMatch = remaining.match(segmentRegex);
  while (segMatch) {
    const arrow = segMatch[1];
    const { dashed, thick, bidirectional, invisible } = classifyArrow(arrow);

    if (invisible) {
      // 不可见链接：仍需创建节点，但标记为 invisible 不生成边
      results.push({
        sourceToken: prevToken,
        targetToken: segMatch[3],
        label: '',
        dashed: false,
        thick: false,
        invisible: true,
      });
    } else {
      results.push({
        sourceToken: prevToken,
        targetToken: segMatch[3],
        label: segMatch[2] ?? '',
        dashed,
        thick,
      });

      if (bidirectional) {
        results.push({
          sourceToken: segMatch[3],
          targetToken: prevToken,
          label: segMatch[2] ?? '',
          dashed,
          thick,
        });
      }
    }

    prevToken = segMatch[3];
    remaining = remaining.slice(segMatch[0].length);
    segMatch = remaining.match(segmentRegex);
  }

  // 如果链式解析成功，检查是否有剩余
  if (results.length > 0) {
    if (remaining.trim().length > 0) return [];
    return results;
  }

  // ── 2. Fallback：文本标签语法 ──
  // A -- text --> B (normal)
  const textNormalRegex = new RegExp(
    '^' + NT + '\\s+--\\s+(.+?)\\s+(-{2,}>|<-{2,}>)\\s+' + NT + '$',
  );
  const normalMatch = line.match(textNormalRegex);
  if (normalMatch) {
    const arrow = normalMatch[3];
    const { bidirectional } = classifyArrow(arrow);
    const res: EdgeParseResult[] = [
      {
        sourceToken: normalMatch[1],
        targetToken: normalMatch[4],
        label: normalMatch[2],
        dashed: false,
        thick: false,
      },
    ];
    if (bidirectional) {
      res.push({
        sourceToken: normalMatch[4],
        targetToken: normalMatch[1],
        label: normalMatch[2],
        dashed: false,
        thick: false,
      });
    }
    return res;
  }

  // A -. text .-> B (dashed)
  const textDashedRegex = new RegExp('^' + NT + '\\s+-\\.\\s+(.+?)\\s+\\.->\\s+' + NT + '$');
  const dashedMatch = line.match(textDashedRegex);
  if (dashedMatch) {
    return [
      {
        sourceToken: dashedMatch[1],
        targetToken: dashedMatch[3],
        label: dashedMatch[2],
        dashed: true,
        thick: false,
      },
    ];
  }

  // A == text ==> B (thick)
  const textThickRegex = new RegExp('^' + NT + '\\s+==\\s+(.+?)\\s+={2,}>\\s+' + NT + '$');
  const thickMatch = line.match(textThickRegex);
  if (thickMatch) {
    return [
      {
        sourceToken: thickMatch[1],
        targetToken: thickMatch[3],
        label: thickMatch[2],
        dashed: false,
        thick: true,
      },
    ];
  }

  return [];
}

// ─── 独立节点正则 ────────────────────────────────────────────

const SOLO_NODE_REGEX = new RegExp('^' + NODE_TOKEN_PATTERN + '$');

// ─── 主解析器 ───────────────────────────────────────────────

/**
 * Mermaid flowchart 导入插件。
 * 支持解析 Mermaid 的 graph/flowchart 语法并生成 FlowGraph。
 */
export class MermaidPlugin implements PluginParser {
  name = 'mermaid';
  extensions = ['.mmd', '.mermaid'];

  /**
   * 检测输入内容是否是 Mermaid flowchart 格式。
   */
  detect(content: string): boolean {
    if (!content || content.trim().length === 0) {
      return false;
    }
    return /^\s*(graph|flowchart)\s+(TD|TB|BT|LR|RL)\b/m.test(content);
  }

  /**
   * 解析 Mermaid flowchart 语法，生成 FlowGraph。
   */
  parse(content: string): FlowGraph {
    const rawLines = content.split('\n');

    // ── 预处理 ──
    const { lines: preprocessed, classApplications } = preprocessLines(rawLines);

    // ── 收集解析结果 ──
    const nodesMap = new Map<string, FlowNode>();
    const edges: FlowEdge[] = [];
    const subgraphs: { id: string; label: string }[] = [];
    const subgraphStack: string[] = [];
    const nodeLayerMap = new Map<string, string>();

    // 样式收集
    const styleMap = new Map<string, Map<string, string>>();
    const classDefMap = new Map<string, Map<string, string>>();

    let edgeCounter = 0;

    // 确保节点存在于 nodesMap 中
    const ensureNode = (token: string, currentLayerId: string) => {
      const { id, shape, label } = extractNodeDef(token);
      if (!nodesMap.has(id)) {
        nodesMap.set(id, {
          id,
          label,
          layerId: currentLayerId,
          shape,
          color: DEFAULT_NODE_COLOR,
        });
        nodeLayerMap.set(id, currentLayerId);
      } else {
        const existing = nodesMap.get(id)!;
        const hasShapeDef = token.length > id.length;
        if (hasShapeDef) {
          existing.shape = shape;
          existing.label = label;
        }
      }
      return id;
    };

    // ── 逐行解析 ──
    for (const rawLine of preprocessed) {
      const line = rawLine.trim();

      // 跳过空行
      if (line.length === 0) continue;

      // 跳过整行注释
      if (line.startsWith('%%')) continue;

      // 跳过方向声明（graph/flowchart 头 + subgraph 内 direction）
      if (/^(graph|flowchart)\s+(TD|TB|BT|LR|RL)\b/.test(line)) continue;
      if (/^direction\s+(LR|RL|TB|BT|TD)$/.test(line)) continue;

      // ── style 指令：解析并记录 ──
      const styleMatch = line.match(new RegExp('^style\\s+(' + NODE_ID + ')\\s+(.+)$'));
      if (styleMatch) {
        styleMap.set(styleMatch[1], parseStyleProps(styleMatch[2]));
        continue;
      }

      // ── classDef 指令 ──
      const classDefMatch = line.match(new RegExp('^classDef\\s+(' + NODE_ID + ')\\s+(.+)$'));
      if (classDefMatch) {
        classDefMap.set(classDefMatch[1], parseStyleProps(classDefMatch[2]));
        continue;
      }

      // ── class 指令 ──
      const classMatch = line.match(new RegExp('^class\\s+(.+?)\\s+(' + NODE_ID + ')$'));
      if (classMatch) {
        const nodeIds = classMatch[1].split(',').map((s) => s.trim());
        const className = classMatch[2];
        for (const nodeId of nodeIds) {
          classApplications.set(nodeId, className);
        }
        continue;
      }

      // ── 跳过 click / linkStyle ──
      if (/^(click|linkStyle)\s/.test(line)) continue;

      // ── subgraph 开始 ──
      const subgraphMatch = line.match(/^subgraph\s+(.+)$/);
      if (subgraphMatch) {
        let rawLabel = subgraphMatch[1].trim();

        // subgraph id[Label] 或 subgraph id["Label"]
        const idLabelMatch = rawLabel.match(new RegExp('^(' + NODE_ID + ')\\["?(.+?)"?\\]$'));
        if (idLabelMatch) {
          rawLabel = idLabelMatch[2];
        }

        const subgraphId = `layer-sg-${subgraphs.length}`;
        subgraphs.push({ id: subgraphId, label: cleanLabel(rawLabel) });
        subgraphStack.push(subgraphId);
        continue;
      }

      // subgraph 结束
      if (line === 'end') {
        subgraphStack.pop();
        continue;
      }

      // 当前层 ID
      const currentLayerId =
        subgraphStack.length > 0 ? subgraphStack[subgraphStack.length - 1] : DEFAULT_LAYER_ID;

      // ── 尝试解析为边声明 ──
      const edgeResults = parseEdgeLineAll(line);
      if (edgeResults.length > 0) {
        for (const edgeResult of edgeResults) {
          const sourceId = ensureNode(edgeResult.sourceToken, currentLayerId);
          const targetId = ensureNode(edgeResult.targetToken, currentLayerId);

          // ~~~ 不可见链接：只创建节点，不生成边
          if (edgeResult.invisible) continue;

          edgeCounter++;
          const edge: FlowEdge = {
            id: `e${edgeCounter}`,
            source: sourceId,
            target: targetId,
          };

          if (edgeResult.label) {
            edge.label = edgeResult.label;
          }

          if (edgeResult.dashed) {
            edge.style = { ...edge.style, dashArray: [5, 3] };
          }

          if (edgeResult.thick) {
            edge.style = { ...edge.style, lineWidth: 3 };
          }

          edges.push(edge);
        }
        continue;
      }

      // ── 尝试解析为独立节点定义 ──
      const soloMatch = line.match(SOLO_NODE_REGEX);
      if (soloMatch) {
        ensureNode(soloMatch[1], currentLayerId);
      }
    }

    // ── 后处理：应用样式 ──
    for (const [nodeId, node] of nodesMap) {
      // 1. classDef（低优先级）
      const className = classApplications.get(nodeId);
      if (className) {
        const classDef = classDefMap.get(className);
        if (classDef) {
          const fill = classDef.get('fill');
          if (fill) node.color = fill;
        }
      }

      // 2. inline style（高优先级）
      const inlineStyle = styleMap.get(nodeId);
      if (inlineStyle) {
        const fill = inlineStyle.get('fill');
        if (fill) node.color = fill;
      }
    }

    // ── 构建层列表 ──
    const layers: Layer[] = [];

    layers.push({
      id: DEFAULT_LAYER_ID,
      label: '默认层',
      zIndex: 0,
      color: '#6366f1',
      opacity: 0.15,
    });

    subgraphs.forEach((sg, index) => {
      layers.push({
        id: sg.id,
        label: sg.label,
        zIndex: index + 1,
        color: LAYER_COLORS[index % LAYER_COLORS.length],
        opacity: 0.15,
      });
    });

    return {
      version: '2.0.0',
      layers,
      nodes: Array.from(nodesMap.values()),
      edges,
      metadata: {
        name: 'Mermaid Import',
        description: 'Imported from Mermaid flowchart',
      },
    };
  }
}
