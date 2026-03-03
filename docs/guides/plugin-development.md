# 插件开发指南

## 概述

Zedlo 通过 **PluginParser** 接口支持多种文件格式的导入。每个插件负责将特定格式的内容解析为统一的 `FlowGraph` 数据结构。插件系统采用 registry 模式，支持运行时注册和自动检测。

---

## PluginParser 接口

```typescript
// src/types/plugin.ts
import type { FlowGraph } from './graph';

export interface PluginParser {
  name: string;                              // 插件名称（唯一标识）
  extensions: string[];                      // 支持的文件扩展名（如 ['.json']）
  detect(content: string): boolean;          // 内容检测：判断给定内容是否为本格式
  parse(content: string): FlowGraph;         // 将内容解析为 FlowGraph
}
```

### 方法说明

| 方法 | 参数 | 返回值 | 说明 |
|------|------|--------|------|
| `detect` | `content: string` | `boolean` | 快速判断内容是否为本插件支持的格式。应尽量高效，避免完整解析。 |
| `parse` | `content: string` | `FlowGraph` | 将内容完整解析为 FlowGraph。解析失败时应抛出有意义的错误。 |

---

## 插件注册

### 注册 API

```typescript
// src/plugins/index.ts
import type { PluginParser } from '../types';

const registry: PluginParser[] = [];

// 注册插件
export function registerPlugin(plugin: PluginParser): void;

// 自动检测内容格式，返回第一个匹配的插件
export function detectPlugin(content: string): PluginParser | undefined;

// 按名称查找插件
export function getPluginByName(name: string): PluginParser | undefined;
```

### 注册方式

在 `src/plugins/index.ts` 中导入并注册：

```typescript
import { JsonPlugin } from './jsonPlugin';
import { MyCustomPlugin } from './myCustomPlugin';

// 注册内置插件
registerPlugin(new JsonPlugin());

// 注册自定义插件
registerPlugin(new MyCustomPlugin());
```

### 检测优先级

`detectPlugin` 按注册顺序遍历插件列表，返回第一个 `detect()` 返回 `true` 的插件。因此，注册顺序决定了检测优先级。建议将更具体的格式（如 Zedlo JSON）放在通用格式之前。

---

## 内置插件：JsonPlugin

### 源码

```typescript
// src/plugins/jsonPlugin.ts
import type { PluginParser, FlowGraph } from '../types';

export class JsonPlugin implements PluginParser {
  name = 'json';
  extensions = ['.json'];

  detect(content: string): boolean {
    try {
      const parsed = JSON.parse(content);
      return (
        typeof parsed === 'object' &&
        parsed !== null &&
        'version' in parsed &&
        'nodes' in parsed &&
        'edges' in parsed
      );
    } catch {
      return false;
    }
  }

  parse(content: string): FlowGraph {
    const parsed = JSON.parse(content);
    return {
      version: parsed.version ?? '1.0.0',
      layers: parsed.layers ?? [],
      nodes: parsed.nodes ?? [],
      edges: parsed.edges ?? [],
    };
  }
}
```

### 检测逻辑

JsonPlugin 通过检查以下条件判断内容是否为 Zedlo JSON 格式：

1. 内容是合法 JSON
2. 顶层是对象
3. 包含 `version`、`nodes`、`edges` 字段

### 解析容错

- `version` 缺失时默认为 `'1.0.0'`
- `layers` 缺失时默认为空数组
- 不进行严格的字段校验（宽进严出）

---

## 自定义插件开发步骤

### 步骤 1：创建插件文件

在 `src/plugins/` 目录下创建新文件：

```
src/plugins/myFormatPlugin.ts
```

### 步骤 2：实现 PluginParser 接口

```typescript
// src/plugins/myFormatPlugin.ts
import type { PluginParser, FlowGraph } from '../types';

export class MyFormatPlugin implements PluginParser {
  name = 'my-format';
  extensions = ['.myf', '.myformat'];

  detect(content: string): boolean {
    // 快速检测：检查文件头或特征字符串
    return content.trimStart().startsWith('MYFORMAT:');
  }

  parse(content: string): FlowGraph {
    // 解析逻辑
    const lines = content.split('\n');

    const layers: FlowGraph['layers'] = [];
    const nodes: FlowGraph['nodes'] = [];
    const edges: FlowGraph['edges'] = [];

    // ... 解析逻辑 ...

    return {
      version: '2.0.0',
      layers,
      nodes,
      edges,
    };
  }
}
```

### 步骤 3：注册插件

在 `src/plugins/index.ts` 中添加注册：

```typescript
import { MyFormatPlugin } from './myFormatPlugin';

registerPlugin(new MyFormatPlugin());
```

### 步骤 4：使用插件

```typescript
import { detectPlugin, getPluginByName } from './plugins';

// 方式 1：自动检测
const content = '...文件内容...';
const plugin = detectPlugin(content);
if (plugin) {
  const graph = plugin.parse(content);
  // 使用 graph ...
}

// 方式 2：指定插件
const jsonPlugin = getPluginByName('json');
if (jsonPlugin) {
  const graph = jsonPlugin.parse(jsonContent);
}
```

---

## 示例：Mermaid 插件开发思路

Mermaid 是一种流行的文本流程图格式。以下是实现 Mermaid 插件的**简化参考思路**。

> **注意**：以下代码是简化的伪代码，仅展示核心逻辑。实际实现（`src/plugins/mermaidPlugin.ts`）更为复杂，包含：子图（subgraph）→ Layer 映射、Mermaid 形状语法→ 3D shape 自动推断、更完整的边标签/样式解析等。

### 目标格式

```mermaid
graph TD
    A[Web App] -->|HTTPS| B{API Gateway}
    B --> C[Auth Service]
    B --> D[User Service]
    D --> E[(Database)]
```

### 实现思路

```typescript
// src/plugins/mermaidPlugin.ts
import type { PluginParser, FlowGraph, FlowNode, FlowEdge, Layer } from '../types';

export class MermaidPlugin implements PluginParser {
  name = 'mermaid';
  extensions = ['.mmd', '.mermaid'];

  detect(content: string): boolean {
    const trimmed = content.trimStart();
    // Mermaid 流程图以 'graph' 或 'flowchart' 关键词开头
    return /^(graph|flowchart)\s+(TD|TB|BT|LR|RL)/m.test(trimmed);
  }

  parse(content: string): FlowGraph {
    const lines = content.split('\n').map(l => l.trim()).filter(Boolean);
    const nodes: FlowNode[] = [];
    const edges: FlowEdge[] = [];
    const nodeMap = new Map<string, FlowNode>();

    // 跳过第一行（graph TD）
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      this.parseLine(line, nodes, edges, nodeMap);
    }

    // 所有节点放在默认层
    const defaultLayer: Layer = {
      id: 'default',
      label: 'Default',
      zIndex: 0,
      color: '#6366f1',
      opacity: 0.15,
    };

    // 为节点设置 layerId
    for (const node of nodes) {
      node.layerId = 'default';
    }

    return {
      version: '2.0.0',
      layers: [defaultLayer],
      nodes,
      edges,
    };
  }

  private parseLine(
    line: string,
    nodes: FlowNode[],
    edges: FlowEdge[],
    nodeMap: Map<string, FlowNode>,
  ): void {
    // 解析连接: A -->|label| B 或 A --> B
    const edgeMatch = line.match(
      /(\w+)(?:\[([^\]]+)\]|\{([^}]+)\}|\(\(([^)]+)\)\)|\[?\(([^)]+)\)\]?|\[\(([^)]+)\)\])?\s*-->?\|?([^|]*)\|?\s*(\w+)(?:\[([^\]]+)\]|\{([^}]+)\}|\(\(([^)]+)\)\)|\[?\(([^)]+)\)\]?|\[\(([^)]+)\)\])?/
    );

    if (edgeMatch) {
      const sourceId = edgeMatch[1];
      const targetId = edgeMatch[8];
      const edgeLabel = edgeMatch[7]?.trim() || undefined;

      // 确保源和目标节点存在
      this.ensureNode(sourceId, edgeMatch, nodeMap, nodes, true);
      this.ensureNode(targetId, edgeMatch, nodeMap, nodes, false);

      edges.push({
        id: `e-${sourceId}-${targetId}`,
        source: sourceId,
        target: targetId,
        label: edgeLabel,
      });
    }
  }

  private ensureNode(
    id: string,
    _match: RegExpMatchArray,
    nodeMap: Map<string, FlowNode>,
    nodes: FlowNode[],
    _isSource: boolean,
  ): void {
    if (nodeMap.has(id)) return;

    const node: FlowNode = {
      id,
      label: id,         // 如果有标签，从 match 中提取
      layerId: '',        // 后续统一设置
      shape: 'box',       // 根据 Mermaid 语法映射形状
      color: '#818cf8',
    };

    nodeMap.set(id, node);
    nodes.push(node);
  }
}
```

### Mermaid 形状映射

| Mermaid 语法 | 含义 | Zedlo shape |
|-------------|------|-----------------|
| `A[text]` | 矩形 | `box` |
| `A{text}` | 菱形 | `diamond` |
| `A((text))` | 圆形 | `sphere` |
| `A[(text)]` | 圆柱 | `cylinder` |
| `A([text])` | 胶囊 | `capsule` |
| `A(text)` | 圆角矩形 | `rounded-box` |

### 方向映射

Mermaid 的方向（TD/LR 等）可以映射为 Zedlo 布局参数：

| Mermaid 方向 | 含义 | Zedlo 布局方向 |
|-------------|------|------------------|
| `TD` / `TB` | 自上而下 | Y 轴正方向递减（默认） |
| `BT` | 自下而上 | Y 轴正方向递增 |
| `LR` | 从左到右 | X 轴正方向递增 |
| `RL` | 从右到左 | X 轴负方向递增 |

---

## 最佳实践

### detect() 方法

- **保持快速** — 不要做完整解析，只检查特征标记
- **避免误判** — 特征检测要足够具体，避免与其他格式混淆
- **try-catch** — 对可能抛出异常的操作（如 JSON.parse）进行捕获

### parse() 方法

- **宽进严出** — 尽量容错，缺失字段使用合理默认值
- **有意义的错误** — 解析失败时抛出描述性错误
- **ID 唯一性** — 确保生成的 node/edge/layer ID 全局唯一
- **默认层** — 如果源格式没有层概念，创建一个默认层
- **颜色分配** — 为节点分配合理的默认颜色

### 通用建议

- 一个插件只处理一种格式
- 文件扩展名使用小写，以点号开头
- 插件命名使用 kebab-case（如 `'mermaid'`, `'draw-io'`）
- 为复杂插件编写单元测试
