import { describe, it, expect } from 'vitest';
import { MermaidPlugin } from '../../plugins/mermaidPlugin';

describe('MermaidPlugin', () => {
  const plugin = new MermaidPlugin();

  it('should have name "mermaid"', () => {
    expect(plugin.name).toBe('mermaid');
  });

  it('should have .mmd and .mermaid extensions', () => {
    expect(plugin.extensions).toContain('.mmd');
    expect(plugin.extensions).toContain('.mermaid');
  });

  describe('detect()', () => {
    it('should return true for "graph TD"', () => {
      expect(plugin.detect('graph TD\n  A --> B')).toBe(true);
    });

    it('should return true for "flowchart LR"', () => {
      expect(plugin.detect('flowchart LR\n  A --> B')).toBe(true);
    });

    it('should return true for "graph TB" with leading whitespace', () => {
      expect(plugin.detect('  graph TB\n  A --> B')).toBe(true);
    });

    it('should return true for all direction variants', () => {
      expect(plugin.detect('graph TD')).toBe(true);
      expect(plugin.detect('graph TB')).toBe(true);
      expect(plugin.detect('graph BT')).toBe(true);
      expect(plugin.detect('graph LR')).toBe(true);
      expect(plugin.detect('graph RL')).toBe(true);
      expect(plugin.detect('flowchart TD')).toBe(true);
      expect(plugin.detect('flowchart TB')).toBe(true);
      expect(plugin.detect('flowchart BT')).toBe(true);
      expect(plugin.detect('flowchart LR')).toBe(true);
      expect(plugin.detect('flowchart RL')).toBe(true);
    });

    it('should return false for random text', () => {
      expect(plugin.detect('Hello World')).toBe(false);
    });

    it('should return false for JSON content', () => {
      expect(
        plugin.detect('{"version":"1.0.0","nodes":[],"edges":[]}'),
      ).toBe(false);
    });

    it('should return false for empty string', () => {
      expect(plugin.detect('')).toBe(false);
    });

    it('should return false for whitespace only', () => {
      expect(plugin.detect('   \n  \t  ')).toBe(false);
    });

    it('should return false for "graph" without direction', () => {
      expect(plugin.detect('graph\n  A --> B')).toBe(false);
    });

    it('should return false for "graph" with invalid direction', () => {
      expect(plugin.detect('graph XY\n  A --> B')).toBe(false);
    });
  });

  describe('parse()', () => {
    it('should parse basic nodes and edges', () => {
      const content = 'graph TD\n  A[Start] --> B[End]';
      const result = plugin.parse(content);

      expect(result.version).toBe('2.0.0');
      expect(result.nodes).toHaveLength(2);
      expect(result.edges).toHaveLength(1);

      const nodeA = result.nodes.find((n) => n.id === 'A');
      expect(nodeA).toBeDefined();
      expect(nodeA!.label).toBe('Start');
      expect(nodeA!.shape).toBe('box');

      const nodeB = result.nodes.find((n) => n.id === 'B');
      expect(nodeB).toBeDefined();
      expect(nodeB!.label).toBe('End');
      expect(nodeB!.shape).toBe('box');

      expect(result.edges[0].source).toBe('A');
      expect(result.edges[0].target).toBe('B');
    });

    it('should parse box shape with []', () => {
      const content = 'graph TD\n  A[Box Node]';
      const result = plugin.parse(content);
      const node = result.nodes.find((n) => n.id === 'A');
      expect(node!.shape).toBe('box');
      expect(node!.label).toBe('Box Node');
    });

    it('should parse sphere shape with ()', () => {
      const content = 'graph TD\n  A(Sphere Node)';
      const result = plugin.parse(content);
      const node = result.nodes.find((n) => n.id === 'A');
      expect(node!.shape).toBe('sphere');
      expect(node!.label).toBe('Sphere Node');
    });

    it('should parse diamond shape with {}', () => {
      const content = 'graph TD\n  A{Diamond Node}';
      const result = plugin.parse(content);
      const node = result.nodes.find((n) => n.id === 'A');
      expect(node!.shape).toBe('diamond');
      expect(node!.label).toBe('Diamond Node');
    });

    it('should parse cylinder shape with [()]', () => {
      const content = 'graph TD\n  A[(Cylinder Node)]';
      const result = plugin.parse(content);
      const node = result.nodes.find((n) => n.id === 'A');
      expect(node!.shape).toBe('cylinder');
      expect(node!.label).toBe('Cylinder Node');
    });

    it('should parse circle/sphere shape with (())', () => {
      const content = 'graph TD\n  A((Circle Node))';
      const result = plugin.parse(content);
      const node = result.nodes.find((n) => n.id === 'A');
      expect(node!.shape).toBe('sphere');
      expect(node!.label).toBe('Circle Node');
    });

    it('should parse parallelogram as box fallback with [//]', () => {
      const content = 'graph TD\n  A[/Para Node/]';
      const result = plugin.parse(content);
      const node = result.nodes.find((n) => n.id === 'A');
      expect(node!.shape).toBe('box');
      expect(node!.label).toBe('Para Node');
    });

    it('should parse node without brackets as default box', () => {
      const content = 'graph TD\n  A --> B';
      const result = plugin.parse(content);

      const nodeA = result.nodes.find((n) => n.id === 'A');
      expect(nodeA!.shape).toBe('box');
      expect(nodeA!.label).toBe('A');

      const nodeB = result.nodes.find((n) => n.id === 'B');
      expect(nodeB!.shape).toBe('box');
      expect(nodeB!.label).toBe('B');
    });

    it('should parse edge with pipe label syntax A -->|label| B', () => {
      const content = 'graph TD\n  A -->|yes| B';
      const result = plugin.parse(content);

      expect(result.edges).toHaveLength(1);
      expect(result.edges[0].label).toBe('yes');
      expect(result.edges[0].source).toBe('A');
      expect(result.edges[0].target).toBe('B');
    });

    it('should parse edge with text label syntax A -- label --> B', () => {
      const content = 'graph TD\n  A -- proceed --> B';
      const result = plugin.parse(content);

      expect(result.edges).toHaveLength(1);
      expect(result.edges[0].label).toBe('proceed');
      expect(result.edges[0].source).toBe('A');
      expect(result.edges[0].target).toBe('B');
    });

    it('should parse dashed edge A -.-> B', () => {
      const content = 'graph TD\n  A -.-> B';
      const result = plugin.parse(content);

      expect(result.edges).toHaveLength(1);
      expect(result.edges[0].style).toBeDefined();
      expect(result.edges[0].style!.dashArray).toEqual([5, 3]);
    });

    it('should parse dashed edge with label A -.->|label| B', () => {
      const content = 'graph TD\n  A -.->|maybe| B';
      const result = plugin.parse(content);

      expect(result.edges).toHaveLength(1);
      expect(result.edges[0].label).toBe('maybe');
      expect(result.edges[0].style).toBeDefined();
      expect(result.edges[0].style!.dashArray).toEqual([5, 3]);
    });

    it('should parse thick arrow ==> with lineWidth', () => {
      const content = 'graph TD\n  A ==> B';
      const result = plugin.parse(content);

      expect(result.edges).toHaveLength(1);
      expect(result.edges[0].source).toBe('A');
      expect(result.edges[0].target).toBe('B');
      expect(result.edges[0].style?.lineWidth).toBe(3);
    });

    it('should skip comment lines starting with %%', () => {
      const content = 'graph TD\n  %% This is a comment\n  A --> B';
      const result = plugin.parse(content);

      expect(result.nodes).toHaveLength(2);
      expect(result.edges).toHaveLength(1);
    });

    it('should always include default layer', () => {
      const content = 'graph TD\n  A --> B';
      const result = plugin.parse(content);

      const defaultLayer = result.layers.find(
        (l) => l.id === 'layer-default',
      );
      expect(defaultLayer).toBeDefined();
      expect(defaultLayer!.label).toBe('默认层');
      expect(defaultLayer!.zIndex).toBe(0);
      expect(defaultLayer!.color).toBe('#6366f1');
      expect(defaultLayer!.opacity).toBe(0.15);
    });

    it('should place nodes without subgraph into default layer', () => {
      const content = 'graph TD\n  A[Node A] --> B[Node B]';
      const result = plugin.parse(content);

      result.nodes.forEach((node) => {
        expect(node.layerId).toBe('layer-default');
      });
    });

    it('should parse subgraph as Layer', () => {
      const content = [
        'graph TD',
        '  subgraph Frontend',
        '    A[React App]',
        '  end',
      ].join('\n');

      const result = plugin.parse(content);

      expect(result.layers).toHaveLength(2);

      const sgLayer = result.layers.find((l) => l.label === 'Frontend');
      expect(sgLayer).toBeDefined();
      expect(sgLayer!.zIndex).toBe(1);
      expect(sgLayer!.opacity).toBe(0.15);
    });

    it('should place subgraph nodes into corresponding layer', () => {
      const content = [
        'graph TD',
        '  subgraph Backend',
        '    A[API Server] --> B[Database]',
        '  end',
      ].join('\n');

      const result = plugin.parse(content);

      const sgLayer = result.layers.find((l) => l.label === 'Backend');
      expect(sgLayer).toBeDefined();

      const nodeA = result.nodes.find((n) => n.id === 'A');
      const nodeB = result.nodes.find((n) => n.id === 'B');
      expect(nodeA!.layerId).toBe(sgLayer!.id);
      expect(nodeB!.layerId).toBe(sgLayer!.id);
    });

    it('should handle multiple subgraphs with incrementing zIndex', () => {
      const content = [
        'graph TD',
        '  subgraph Frontend',
        '    A[UI]',
        '  end',
        '  subgraph Backend',
        '    B[API]',
        '  end',
        '  subgraph Database',
        '    C[DB]',
        '  end',
      ].join('\n');

      const result = plugin.parse(content);

      expect(result.layers).toHaveLength(4);

      const frontend = result.layers.find((l) => l.label === 'Frontend');
      const backend = result.layers.find((l) => l.label === 'Backend');
      const database = result.layers.find((l) => l.label === 'Database');

      expect(frontend!.zIndex).toBe(1);
      expect(backend!.zIndex).toBe(2);
      expect(database!.zIndex).toBe(3);
    });

    it('should cycle subgraph layer colors from palette', () => {
      const palette = [
        '#10b981',
        '#f59e0b',
        '#ef4444',
        '#8b5cf6',
        '#ec4899',
        '#06b6d4',
      ];

      const subgraphLines: string[] = [];
      for (let i = 0; i < 7; i++) {
        subgraphLines.push(`  subgraph SG${i}`);
        subgraphLines.push(`    N${i}[Node ${i}]`);
        subgraphLines.push('  end');
      }

      const content = ['graph TD', ...subgraphLines].join('\n');
      const result = plugin.parse(content);

      const sgLayers = result.layers.filter(
        (l) => l.id !== 'layer-default',
      );
      expect(sgLayers).toHaveLength(7);

      for (let i = 0; i < 7; i++) {
        expect(sgLayers[i].color).toBe(palette[i % palette.length]);
      }
    });

    it('should set default node color to #4a90d9', () => {
      const content = 'graph TD\n  A[Node]';
      const result = plugin.parse(content);
      expect(result.nodes[0].color).toBe('#4a90d9');
    });

    it('should set FlowGraph version to 2.0.0', () => {
      const content = 'graph TD\n  A --> B';
      const result = plugin.parse(content);
      expect(result.version).toBe('2.0.0');
    });

    it('should include metadata', () => {
      const content = 'graph TD\n  A --> B';
      const result = plugin.parse(content);
      expect(result.metadata).toBeDefined();
      expect(result.metadata!.name).toBe('Mermaid Import');
    });

    it('should parse style and apply fill color to node', () => {
      const content = [
        'graph TD',
        '  A[Node A] --> B[Node B]',
        '  style A fill:#f9f,stroke:#333',
      ].join('\n');

      const result = plugin.parse(content);
      expect(result.nodes).toHaveLength(2);
      expect(result.edges).toHaveLength(1);
      const nodeA = result.nodes.find((n) => n.id === 'A');
      expect(nodeA!.color).toBe('#f9f');
    });

    it('should parse classDef and apply via class directive', () => {
      const content = [
        'graph TD',
        '  classDef highlight fill:#ff0',
        '  A[Node A] --> B[Node B]',
        '  class A,B highlight',
      ].join('\n');

      const result = plugin.parse(content);
      const nodeA = result.nodes.find((n) => n.id === 'A');
      const nodeB = result.nodes.find((n) => n.id === 'B');
      expect(nodeA!.color).toBe('#ff0');
      expect(nodeB!.color).toBe('#ff0');
    });

    it('should silently ignore click events', () => {
      const content = [
        'graph TD',
        '  A[Node A] --> B[Node B]',
        '  click A "https://example.com"',
      ].join('\n');

      const result = plugin.parse(content);
      expect(result.nodes).toHaveLength(2);
    });

    it('should handle complex flowchart with mixed features', () => {
      const content = [
        'graph TD',
        '  %% 这是一个复杂的流程图',
        '  A[开始] --> B{判断}',
        '  B -->|是| C(处理)',
        '  B -->|否| D[(数据库)]',
        '  C -.-> E((结束))',
        '  subgraph 后端服务',
        '    F[API] ==> G[Cache]',
        '  end',
      ].join('\n');

      const result = plugin.parse(content);

      expect(result.nodes).toHaveLength(7);
      expect(result.nodes.find((n) => n.id === 'A')!.shape).toBe('box');
      expect(result.nodes.find((n) => n.id === 'B')!.shape).toBe('diamond');
      expect(result.nodes.find((n) => n.id === 'C')!.shape).toBe('sphere');
      expect(result.nodes.find((n) => n.id === 'D')!.shape).toBe('cylinder');
      expect(result.nodes.find((n) => n.id === 'E')!.shape).toBe('sphere');

      expect(result.edges).toHaveLength(5);
      expect(result.layers).toHaveLength(2);

      const sgLayer = result.layers.find((l) => l.label === '后端服务');
      expect(
        result.nodes.find((n) => n.id === 'F')!.layerId,
      ).toBe(sgLayer!.id);
      expect(
        result.nodes.find((n) => n.id === 'G')!.layerId,
      ).toBe(sgLayer!.id);
    });

    it('should assign unique edge IDs', () => {
      const content = [
        'graph TD',
        '  A --> B',
        '  B --> C',
        '  C --> A',
      ].join('\n');

      const result = plugin.parse(content);
      const edgeIds = result.edges.map((e) => e.id);
      const uniqueIds = new Set(edgeIds);
      expect(uniqueIds.size).toBe(edgeIds.length);
    });

    it('should parse chain arrows A --> B --> C into two edges', () => {
      const content = 'graph TD\n  X --> Y --> Z';
      const result = plugin.parse(content);

      expect(result.nodes).toHaveLength(3);
      expect(result.edges).toHaveLength(2);
      expect(result.edges[0].source).toBe('X');
      expect(result.edges[0].target).toBe('Y');
      expect(result.edges[1].source).toBe('Y');
      expect(result.edges[1].target).toBe('Z');
    });

    it('should parse chain arrows with labels', () => {
      const content = 'graph TD\n  A -->|yes| B -->|no| C';
      const result = plugin.parse(content);

      expect(result.edges).toHaveLength(2);
      expect(result.edges[0].label).toBe('yes');
      expect(result.edges[0].source).toBe('A');
      expect(result.edges[0].target).toBe('B');
      expect(result.edges[1].label).toBe('no');
      expect(result.edges[1].source).toBe('B');
      expect(result.edges[1].target).toBe('C');
    });

    it('should parse chain arrows with node shapes', () => {
      const content = 'graph TD\n  A[Start] --> B{Decision} --> C(End)';
      const result = plugin.parse(content);

      expect(result.nodes).toHaveLength(3);
      expect(result.nodes.find((n) => n.id === 'A')!.shape).toBe('box');
      expect(result.nodes.find((n) => n.id === 'B')!.shape).toBe('diamond');
      expect(result.nodes.find((n) => n.id === 'C')!.shape).toBe('sphere');
      expect(result.edges).toHaveLength(2);
    });

    it('should handle flowchart keyword the same as graph', () => {
      const content = 'flowchart LR\n  A[Start] --> B[End]';
      const result = plugin.parse(content);

      expect(result.nodes).toHaveLength(2);
      expect(result.edges).toHaveLength(1);
    });

    it('should not duplicate nodes when referenced in multiple edges', () => {
      const content = [
        'graph TD',
        '  A[Hub] --> B[Target1]',
        '  A --> C[Target2]',
        '  A --> D[Target3]',
      ].join('\n');

      const result = plugin.parse(content);

      const nodesA = result.nodes.filter((n) => n.id === 'A');
      expect(nodesA).toHaveLength(1);
      expect(nodesA[0].label).toBe('Hub');

      expect(result.nodes).toHaveLength(4);
      expect(result.edges).toHaveLength(3);
    });

    it('should handle empty subgraph', () => {
      const content = [
        'graph TD',
        '  subgraph Empty Group',
        '  end',
        '  A --> B',
      ].join('\n');

      const result = plugin.parse(content);

      expect(result.layers).toHaveLength(2);
      expect(result.nodes[0].layerId).toBe('layer-default');
    });
  });

  // ═══════════════════════════════════════════════════════════
  // 新增测试：P0 数据丢失修复
  // ═══════════════════════════════════════════════════════════

  describe('P0: data loss fixes', () => {
    it('should parse --- undirected link', () => {
      const content = 'graph TD\n  A --- B';
      const result = plugin.parse(content);

      expect(result.nodes).toHaveLength(2);
      expect(result.edges).toHaveLength(1);
      expect(result.edges[0].source).toBe('A');
      expect(result.edges[0].target).toBe('B');
      // 无向实线没有 dashArray
      expect(result.edges[0].style?.dashArray).toBeUndefined();
    });

    it('should parse ---- long undirected link', () => {
      const content = 'graph TD\n  A ---- B';
      const result = plugin.parse(content);

      expect(result.edges).toHaveLength(1);
      expect(result.edges[0].source).toBe('A');
      expect(result.edges[0].target).toBe('B');
    });

    it('should parse -.- dashed undirected link', () => {
      const content = 'graph TD\n  A -.- B';
      const result = plugin.parse(content);

      expect(result.edges).toHaveLength(1);
      expect(result.edges[0].style?.dashArray).toEqual([5, 3]);
    });

    it('should parse === thick undirected link', () => {
      const content = 'graph TD\n  A === B';
      const result = plugin.parse(content);

      expect(result.edges).toHaveLength(1);
      expect(result.edges[0].style?.lineWidth).toBe(3);
    });

    it('should parse <--> bidirectional arrow as two edges', () => {
      const content = 'graph TD\n  A <--> B';
      const result = plugin.parse(content);

      expect(result.edges).toHaveLength(2);
      expect(result.edges[0].source).toBe('A');
      expect(result.edges[0].target).toBe('B');
      expect(result.edges[1].source).toBe('B');
      expect(result.edges[1].target).toBe('A');
    });

    it('should parse --o and --x as normal edges', () => {
      const content = [
        'graph TD',
        '  A --o B',
        '  C --x D',
      ].join('\n');
      const result = plugin.parse(content);

      expect(result.edges).toHaveLength(2);
      expect(result.edges[0].source).toBe('A');
      expect(result.edges[0].target).toBe('B');
      expect(result.edges[1].source).toBe('C');
      expect(result.edges[1].target).toBe('D');
    });

    it('should parse o--o as bidirectional edges', () => {
      const content = 'graph TD\n  A o--o B';
      const result = plugin.parse(content);

      expect(result.edges).toHaveLength(2);
    });

    it('should support node IDs with hyphens', () => {
      const content = 'graph TD\n  my-node[Label] --> other-node[Other]';
      const result = plugin.parse(content);

      expect(result.nodes).toHaveLength(2);
      expect(result.nodes.find((n) => n.id === 'my-node')).toBeDefined();
      expect(result.nodes.find((n) => n.id === 'other-node')).toBeDefined();
    });

    it('should expand & operator with cartesian product', () => {
      const content = 'graph TD\n  A & B --> C & D';
      const result = plugin.parse(content);

      expect(result.edges).toHaveLength(4);
      const edgePairs = result.edges.map((e) => `${e.source}->${e.target}`);
      expect(edgePairs).toContain('A->C');
      expect(edgePairs).toContain('A->D');
      expect(edgePairs).toContain('B->C');
      expect(edgePairs).toContain('B->D');
    });

    it('should expand & operator with single side', () => {
      const content = 'graph TD\n  A & B --> C';
      const result = plugin.parse(content);

      expect(result.edges).toHaveLength(2);
      const edgePairs = result.edges.map((e) => `${e.source}->${e.target}`);
      expect(edgePairs).toContain('A->C');
      expect(edgePairs).toContain('B->C');
    });

    it('should strip :::className and preserve label', () => {
      const content = 'graph TD\n  A[Label]:::myClass --> B';
      const result = plugin.parse(content);

      expect(result.nodes).toHaveLength(2);
      const nodeA = result.nodes.find((n) => n.id === 'A');
      expect(nodeA!.label).toBe('Label');
      // :::myClass should not appear in any label
      expect(nodeA!.label).not.toContain(':::');
    });

    it('should strip trailing %% comments', () => {
      const content = 'graph TD\n  A --> B %% inline comment';
      const result = plugin.parse(content);

      expect(result.nodes).toHaveLength(2);
      expect(result.edges).toHaveLength(1);
    });

    it('should split semicolon-separated statements', () => {
      const content = 'graph TD\n  A --> B; C --> D';
      const result = plugin.parse(content);

      expect(result.nodes).toHaveLength(4);
      expect(result.edges).toHaveLength(2);
    });

    it('should parse ---> long directed arrow', () => {
      const content = 'graph TD\n  A ---> B';
      const result = plugin.parse(content);

      expect(result.edges).toHaveLength(1);
      expect(result.edges[0].source).toBe('A');
      expect(result.edges[0].target).toBe('B');
    });
  });

  // ═══════════════════════════════════════════════════════════
  // 新增测试：P1 输出质量
  // ═══════════════════════════════════════════════════════════

  describe('P1: output quality', () => {
    it('should clean quoted labels', () => {
      const content = 'graph TD\n  A["Quoted Label"]';
      const result = plugin.parse(content);
      const node = result.nodes.find((n) => n.id === 'A');
      expect(node!.label).toBe('Quoted Label');
    });

    it('should convert <br/> to newline in labels', () => {
      const content = 'graph TD\n  A[Line 1<br/>Line 2]';
      const result = plugin.parse(content);
      const node = result.nodes.find((n) => n.id === 'A');
      expect(node!.label).toBe('Line 1\nLine 2');
    });

    it('should convert <br> without slash to newline', () => {
      const content = 'graph TD\n  A[Hello<br>World]';
      const result = plugin.parse(content);
      const node = result.nodes.find((n) => n.id === 'A');
      expect(node!.label).toBe('Hello\nWorld');
    });

    it('should strip HTML tags from labels', () => {
      const content = 'graph TD\n  A[<b>Bold</b> text]';
      const result = plugin.parse(content);
      const node = result.nodes.find((n) => n.id === 'A');
      expect(node!.label).toBe('Bold text');
    });

    it('should decode HTML entities in labels', () => {
      const content = 'graph TD\n  A[A &amp; B &lt;C&gt;]';
      const result = plugin.parse(content);
      const node = result.nodes.find((n) => n.id === 'A');
      expect(node!.label).toBe('A & B <C>');
    });

    it('should decode &quot; and &#39; entities', () => {
      const content = 'graph TD\n  A[say &quot;hello&#39;s&quot;]';
      const result = plugin.parse(content);
      const node = result.nodes.find((n) => n.id === 'A');
      expect(node!.label).toBe('say "hello\'s"');
    });

    it('should parse (((Label))) as sphere (double circle)', () => {
      const content = 'graph TD\n  A(((Inner)))';
      const result = plugin.parse(content);
      const node = result.nodes.find((n) => n.id === 'A');
      expect(node!.shape).toBe('sphere');
      expect(node!.label).toBe('Inner');
    });

    it('should parse {{Label}} as box (hexagon)', () => {
      const content = 'graph TD\n  A{{Hexagon}}';
      const result = plugin.parse(content);
      const node = result.nodes.find((n) => n.id === 'A');
      expect(node!.shape).toBe('box');
      expect(node!.label).toBe('Hexagon');
    });

    it('should parse [[Label]] as box (subroutine)', () => {
      const content = 'graph TD\n  A[[Subroutine]]';
      const result = plugin.parse(content);
      const node = result.nodes.find((n) => n.id === 'A');
      expect(node!.shape).toBe('box');
      expect(node!.label).toBe('Subroutine');
    });

    it('should parse ([Label]) as rounded-box (stadium)', () => {
      const content = 'graph TD\n  A([Stadium])';
      const result = plugin.parse(content);
      const node = result.nodes.find((n) => n.id === 'A');
      expect(node!.shape).toBe('rounded-box');
      expect(node!.label).toBe('Stadium');
    });

    it('should parse >Label] as box (asymmetric/flag)', () => {
      const content = 'graph TD\n  A>Flag Shape]';
      const result = plugin.parse(content);
      const node = result.nodes.find((n) => n.id === 'A');
      expect(node!.shape).toBe('box');
      expect(node!.label).toBe('Flag Shape');
    });

    it('should parse [/Label\\] as box (trapezoid)', () => {
      const content = 'graph TD\n  A[/Trapezoid\\]';
      const result = plugin.parse(content);
      const node = result.nodes.find((n) => n.id === 'A');
      expect(node!.shape).toBe('box');
      expect(node!.label).toBe('Trapezoid');
    });

    it('should parse [\\Label/] as box (inverse trapezoid)', () => {
      const content = 'graph TD\n  A[\\Inv Trap/]';
      const result = plugin.parse(content);
      const node = result.nodes.find((n) => n.id === 'A');
      expect(node!.shape).toBe('box');
      expect(node!.label).toBe('Inv Trap');
    });

    it('should parse subgraph with quoted name', () => {
      const content = [
        'graph TD',
        '  subgraph "Name with spaces"',
        '    A[Node]',
        '  end',
      ].join('\n');

      const result = plugin.parse(content);
      const layer = result.layers.find((l) => l.label === 'Name with spaces');
      expect(layer).toBeDefined();
    });

    it('should parse subgraph id[Label] syntax', () => {
      const content = [
        'graph TD',
        '  subgraph sg1[Display Name]',
        '    A[Node]',
        '  end',
      ].join('\n');

      const result = plugin.parse(content);
      const layer = result.layers.find((l) => l.label === 'Display Name');
      expect(layer).toBeDefined();
    });

    it('should parse subgraph id["Quoted Label"] syntax', () => {
      const content = [
        'graph TD',
        '  subgraph sg1["Quoted Label"]',
        '    A[Node]',
        '  end',
      ].join('\n');

      const result = plugin.parse(content);
      const layer = result.layers.find((l) => l.label === 'Quoted Label');
      expect(layer).toBeDefined();
    });

    it('should skip direction LR inside subgraph', () => {
      const content = [
        'graph TD',
        '  subgraph MyGroup',
        '    direction LR',
        '    A --> B',
        '  end',
      ].join('\n');

      const result = plugin.parse(content);
      expect(result.nodes).toHaveLength(2);
      expect(result.edges).toHaveLength(1);
      // 'direction' should not appear as a node
      expect(result.nodes.find((n) => n.id === 'direction')).toBeUndefined();
    });
  });

  // ═══════════════════════════════════════════════════════════
  // 新增测试：P1 样式映射
  // ═══════════════════════════════════════════════════════════

  describe('P1: style mapping', () => {
    it('should apply style fill color to node', () => {
      const content = [
        'graph TD',
        '  A[Node]',
        '  style A fill:#f00',
      ].join('\n');

      const result = plugin.parse(content);
      const node = result.nodes.find((n) => n.id === 'A');
      expect(node!.color).toBe('#f00');
    });

    it('should apply classDef + class as fill color', () => {
      const content = [
        'graph TD',
        '  classDef red fill:#f00,stroke:#900',
        '  A[Node A]',
        '  B[Node B]',
        '  class A red',
      ].join('\n');

      const result = plugin.parse(content);
      const nodeA = result.nodes.find((n) => n.id === 'A');
      expect(nodeA!.color).toBe('#f00');
      // B should keep default color
      const nodeB = result.nodes.find((n) => n.id === 'B');
      expect(nodeB!.color).toBe('#4a90d9');
    });

    it('should apply :::className from preprocessing', () => {
      const content = [
        'graph TD',
        '  classDef blue fill:#00f',
        '  A[Node]:::blue --> B',
      ].join('\n');

      const result = plugin.parse(content);
      const nodeA = result.nodes.find((n) => n.id === 'A');
      expect(nodeA!.color).toBe('#00f');
    });

    it('inline style should override classDef', () => {
      const content = [
        'graph TD',
        '  classDef red fill:#f00',
        '  A[Node]',
        '  class A red',
        '  style A fill:#0f0',
      ].join('\n');

      const result = plugin.parse(content);
      const nodeA = result.nodes.find((n) => n.id === 'A');
      // inline style (fill:#0f0) wins over classDef (fill:#f00)
      expect(nodeA!.color).toBe('#0f0');
    });

    it('should apply class to multiple nodes via comma-separated list', () => {
      const content = [
        'graph TD',
        '  classDef important fill:#ff0',
        '  A[Node A] --> B[Node B] --> C[Node C]',
        '  class A,B,C important',
      ].join('\n');

      const result = plugin.parse(content);
      for (const id of ['A', 'B', 'C']) {
        const node = result.nodes.find((n) => n.id === id);
        expect(node!.color).toBe('#ff0');
      }
    });
  });

  // ═══════════════════════════════════════════════════════════
  // 新增测试：P2 杂项
  // ═══════════════════════════════════════════════════════════

  describe('P2: miscellaneous', () => {
    it('should skip linkStyle directive', () => {
      const content = [
        'graph TD',
        '  A --> B',
        '  linkStyle 0 stroke:#f00',
      ].join('\n');

      const result = plugin.parse(content);
      expect(result.nodes).toHaveLength(2);
      expect(result.edges).toHaveLength(1);
    });

    it('should handle ~~~ invisible link without generating edge', () => {
      const content = 'graph TD\n  A ~~~ B';
      const result = plugin.parse(content);

      expect(result.nodes).toHaveLength(2);
      expect(result.edges).toHaveLength(0);
    });

    it('should handle dashed text label A -. text .-> B', () => {
      const content = 'graph TD\n  A -. optional .-> B';
      const result = plugin.parse(content);

      expect(result.edges).toHaveLength(1);
      expect(result.edges[0].label).toBe('optional');
      expect(result.edges[0].style?.dashArray).toEqual([5, 3]);
    });

    it('should handle thick text label A == text ==> B', () => {
      const content = 'graph TD\n  A == important ==> B';
      const result = plugin.parse(content);

      expect(result.edges).toHaveLength(1);
      expect(result.edges[0].label).toBe('important');
      expect(result.edges[0].style?.lineWidth).toBe(3);
    });

    it('should handle chain with mixed arrow types', () => {
      const content = 'graph TD\n  A --> B --- C -.-> D';
      const result = plugin.parse(content);

      expect(result.edges).toHaveLength(3);
      // A --> B: directed
      expect(result.edges[0].source).toBe('A');
      expect(result.edges[0].target).toBe('B');
      // B --- C: undirected
      expect(result.edges[1].source).toBe('B');
      expect(result.edges[1].target).toBe('C');
      // C -.-> D: dashed
      expect(result.edges[2].source).toBe('C');
      expect(result.edges[2].target).toBe('D');
      expect(result.edges[2].style?.dashArray).toEqual([5, 3]);
    });
  });
});
