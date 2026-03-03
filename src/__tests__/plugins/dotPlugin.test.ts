import { describe, it, expect } from 'vitest';
import { DotPlugin } from '../../plugins/dotPlugin';

describe('DotPlugin', () => {
  const plugin = new DotPlugin();

  // ─── detect ────────────────────────────────────────────────

  describe('detect', () => {
    it('应识别 digraph', () => {
      expect(plugin.detect('digraph G {\n  A -> B\n}')).toBe(true);
    });

    it('应识别 graph（无向）', () => {
      expect(plugin.detect('graph G {\n  A -- B\n}')).toBe(true);
    });

    it('应识别 strict digraph', () => {
      expect(plugin.detect('strict digraph {\n  A -> B\n}')).toBe(true);
    });

    it('不应匹配 Mermaid 代码', () => {
      expect(plugin.detect('graph TD\n  A --> B')).toBe(false);
    });

    it('不应匹配 JSON', () => {
      expect(plugin.detect('{"nodes":[]}')).toBe(false);
    });

    it('不应匹配空字符串', () => {
      expect(plugin.detect('')).toBe(false);
    });

    it('不应匹配 PlantUML', () => {
      expect(plugin.detect('@startuml\nA --> B\n@enduml')).toBe(false);
    });
  });

  // ─── parse: 基础有向图 ────────────────────────────────────

  describe('parse: 基础有向图', () => {
    it('应解析简单的 A -> B', () => {
      const content = `digraph G {
  A -> B
}`;
      const graph = plugin.parse(content);

      expect(graph.nodes).toHaveLength(2);
      expect(graph.edges).toHaveLength(1);
      expect(graph.edges[0].source).toBe('node-A');
      expect(graph.edges[0].target).toBe('node-B');
    });

    it('应解析多条边', () => {
      const content = `digraph G {
  A -> B
  B -> C
  C -> A
}`;
      const graph = plugin.parse(content);

      expect(graph.nodes).toHaveLength(3);
      expect(graph.edges).toHaveLength(3);
    });

    it('应解析链式边 A -> B -> C', () => {
      const content = `digraph G {
  A -> B -> C
}`;
      const graph = plugin.parse(content);

      expect(graph.nodes).toHaveLength(3);
      expect(graph.edges).toHaveLength(2);
      expect(graph.edges[0].source).toBe('node-A');
      expect(graph.edges[0].target).toBe('node-B');
      expect(graph.edges[1].source).toBe('node-B');
      expect(graph.edges[1].target).toBe('node-C');
    });
  });

  // ─── parse: 无向图 ───────────────────────────────────────

  describe('parse: 无向图', () => {
    it('应解析 A -- B', () => {
      const content = `graph G {
  A -- B
}`;
      const graph = plugin.parse(content);

      expect(graph.nodes).toHaveLength(2);
      expect(graph.edges).toHaveLength(1);
    });
  });

  // ─── parse: 节点属性 ─────────────────────────────────────

  describe('parse: 节点属性', () => {
    it('应解析节点 label', () => {
      const content = `digraph G {
  A [label="Start Node"]
  B [label="End Node"]
  A -> B
}`;
      const graph = plugin.parse(content);

      const startNode = graph.nodes.find((n) => n.label === 'Start Node');
      expect(startNode).toBeDefined();
      const endNode = graph.nodes.find((n) => n.label === 'End Node');
      expect(endNode).toBeDefined();
    });

    it('应映射节点形状', () => {
      const content = `digraph G {
  A [shape=diamond]
  B [shape=ellipse]
  C [shape=cylinder]
  D [shape=box]
}`;
      const graph = plugin.parse(content);

      const nodeA = graph.nodes.find((n) => n.id === 'node-A');
      expect(nodeA!.shape).toBe('diamond');

      const nodeB = graph.nodes.find((n) => n.id === 'node-B');
      expect(nodeB!.shape).toBe('sphere');

      const nodeC = graph.nodes.find((n) => n.id === 'node-C');
      expect(nodeC!.shape).toBe('cylinder');

      const nodeD = graph.nodes.find((n) => n.id === 'node-D');
      expect(nodeD!.shape).toBe('box');
    });

    it('应提取节点颜色', () => {
      const content = `digraph G {
  A [fillcolor="#ff0000"]
}`;
      const graph = plugin.parse(content);

      const nodeA = graph.nodes.find((n) => n.id === 'node-A');
      expect(nodeA!.color).toBe('#ff0000');
    });
  });

  // ─── parse: 边属性 ───────────────────────────────────────

  describe('parse: 边属性', () => {
    it('应解析边 label', () => {
      const content = `digraph G {
  A -> B [label="yes"]
}`;
      const graph = plugin.parse(content);

      expect(graph.edges[0].label).toBe('yes');
    });

    it('应识别 dashed 边为 animated', () => {
      const content = `digraph G {
  A -> B [style=dashed]
}`;
      const graph = plugin.parse(content);

      expect(graph.edges[0].animated).toBe(true);
    });

    it('应识别 dotted 边为 animated', () => {
      const content = `digraph G {
  A -> B [style=dotted]
}`;
      const graph = plugin.parse(content);

      expect(graph.edges[0].animated).toBe(true);
    });

    it('实线边 animated 为 false', () => {
      const content = `digraph G {
  A -> B
}`;
      const graph = plugin.parse(content);

      expect(graph.edges[0].animated).toBe(false);
    });
  });

  // ─── parse: subgraph/cluster → Layer ──────────────────────

  describe('parse: subgraph/cluster → Layer', () => {
    it('应将 subgraph cluster 映射为 Layer', () => {
      const content = `digraph G {
  subgraph cluster_frontend {
    label="Frontend"
    A
    B
  }
  subgraph cluster_backend {
    label="Backend"
    C
    D
  }
  A -> C
}`;
      const graph = plugin.parse(content);

      const layerLabels = graph.layers.map((l) => l.label);
      expect(layerLabels).toContain('Frontend');
      expect(layerLabels).toContain('Backend');

      const nodeA = graph.nodes.find((n) => n.id === 'node-A');
      const frontendLayer = graph.layers.find((l) => l.label === 'Frontend');
      expect(nodeA!.layerId).toBe(frontendLayer!.id);

      const nodeC = graph.nodes.find((n) => n.id === 'node-C');
      const backendLayer = graph.layers.find((l) => l.label === 'Backend');
      expect(nodeC!.layerId).toBe(backendLayer!.id);
    });

    it('应使用 label 属性更新层标签', () => {
      const content = `digraph G {
  subgraph cluster_0 {
    label="My Cluster"
    A
  }
}`;
      const graph = plugin.parse(content);

      const layer = graph.layers.find((l) => l.label === 'My Cluster');
      expect(layer).toBeDefined();
    });
  });

  // ─── parse: 注释处理 ─────────────────────────────────────

  describe('parse: 注释处理', () => {
    it('应忽略 C 风格注释', () => {
      const content = `digraph G {
  /* This is a comment */
  A -> B
  // Another comment
}`;
      const graph = plugin.parse(content);

      expect(graph.nodes).toHaveLength(2);
      expect(graph.edges).toHaveLength(1);
    });

    it('应忽略 # 注释', () => {
      const content = `digraph G {
  # Hash comment
  A -> B
}`;
      const graph = plugin.parse(content);

      expect(graph.nodes).toHaveLength(2);
    });
  });

  // ─── parse: 全局属性跳过 ──────────────────────────────────

  describe('parse: 全局属性跳过', () => {
    it('应忽略 rankdir 等图属性', () => {
      const content = `digraph G {
  rankdir=LR
  nodesep=0.5
  node [shape=box]
  edge [color=gray]
  A -> B
}`;
      const graph = plugin.parse(content);

      expect(graph.nodes).toHaveLength(2);
      expect(graph.edges).toHaveLength(1);
    });
  });

  // ─── parse: 默认层处理 ────────────────────────────────────

  describe('parse: 默认层处理', () => {
    it('无 subgraph 时应有默认层', () => {
      const content = `digraph G {
  A -> B
}`;
      const graph = plugin.parse(content);

      expect(graph.layers.length).toBeGreaterThanOrEqual(1);
      const defaultLayer = graph.layers.find((l) => l.label === 'Default');
      expect(defaultLayer).toBeDefined();

      for (const node of graph.nodes) {
        expect(node.layerId).toBe(defaultLayer!.id);
      }
    });
  });

  // ─── parse: 综合场景 ─────────────────────────────────────

  describe('parse: 综合场景', () => {
    it('应解析完整的架构图', () => {
      const content = `digraph architecture {
  rankdir=TB

  subgraph cluster_web {
    label="Web Tier"
    nginx [label="Nginx", shape=box]
    webapp [label="Web App", shape=box]
  }

  subgraph cluster_app {
    label="App Tier"
    api [label="API Server", shape=box]
    worker [label="Worker", shape=box]
  }

  subgraph cluster_data {
    label="Data Tier"
    db [label="PostgreSQL", shape=cylinder]
    cache [label="Redis", shape=cylinder]
  }

  nginx -> webapp
  webapp -> api [label="REST"]
  api -> db [label="SQL"]
  api -> cache [style=dashed]
  api -> worker [label="async"]
}`;
      const graph = plugin.parse(content);

      expect(graph.version).toBe('2.0.0');

      // 3 个 cluster 层 + 默认层
      expect(graph.layers.length).toBeGreaterThanOrEqual(3);
      const layerLabels = graph.layers.map((l) => l.label);
      expect(layerLabels).toContain('Web Tier');
      expect(layerLabels).toContain('App Tier');
      expect(layerLabels).toContain('Data Tier');

      // 6 个节点
      expect(graph.nodes).toHaveLength(6);

      // 5 条边
      expect(graph.edges).toHaveLength(5);

      // 边标签
      const restEdge = graph.edges.find((e) => e.label === 'REST');
      expect(restEdge).toBeDefined();

      // dashed 边
      const dashedEdge = graph.edges.find((e) => e.animated);
      expect(dashedEdge).toBeDefined();

      // 形状映射
      const dbNode = graph.nodes.find((n) => n.label === 'PostgreSQL');
      expect(dbNode!.shape).toBe('cylinder');
    });
  });

  // ─── parse: 空图 ─────────────────────────────────────────

  describe('parse: 空图', () => {
    it('应处理空 digraph', () => {
      const content = `digraph G {
}`;
      const graph = plugin.parse(content);

      expect(graph.nodes).toHaveLength(0);
      expect(graph.edges).toHaveLength(0);
      expect(graph.layers.length).toBeGreaterThanOrEqual(1);
    });
  });

  // ─── parse: 带引号的节点名 ────────────────────────────────

  describe('parse: 带引号的节点名', () => {
    it('应解析引号节点名', () => {
      const content = `digraph G {
  "Web Server" -> "Database"
}`;
      const graph = plugin.parse(content);

      expect(graph.nodes).toHaveLength(2);
      const labels = graph.nodes.map((n) => n.label);
      expect(labels).toContain('Web Server');
      expect(labels).toContain('Database');
    });
  });

  // ─── 元数据 ──────────────────────────────────────────────

  describe('元数据', () => {
    it('应有正确的 name', () => {
      expect(plugin.name).toBe('dot');
    });

    it('应有正确的 extensions', () => {
      expect(plugin.extensions).toContain('.dot');
      expect(plugin.extensions).toContain('.gv');
    });
  });
});
