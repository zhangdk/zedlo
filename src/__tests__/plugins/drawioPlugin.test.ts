import { describe, it, expect } from 'vitest';
import { DrawIOPlugin } from '../../plugins/drawioPlugin';

describe('DrawIOPlugin', () => {
  const plugin = new DrawIOPlugin();

  // ─── detect ────────────────────────────────────────────────

  describe('detect', () => {
    it('应识别 mxfile 格式', () => {
      const content = `<?xml version="1.0" encoding="UTF-8"?>
<mxfile host="app.diagrams.net">
  <diagram name="Page-1"><mxGraphModel><root>
    <mxCell id="0"/><mxCell id="1" parent="0"/>
  </root></mxGraphModel></diagram>
</mxfile>`;
      expect(plugin.detect(content)).toBe(true);
    });

    it('应识别直接的 mxGraphModel 格式', () => {
      const content = `<mxGraphModel>
  <root><mxCell id="0"/><mxCell id="1" parent="0"/></root>
</mxGraphModel>`;
      expect(plugin.detect(content)).toBe(true);
    });

    it('不应匹配普通 XML', () => {
      expect(plugin.detect('<root><item>hello</item></root>')).toBe(false);
    });

    it('不应匹配非 XML', () => {
      expect(plugin.detect('graph TD\n  A --> B')).toBe(false);
    });

    it('不应匹配空字符串', () => {
      expect(plugin.detect('')).toBe(false);
    });
  });

  // ─── parse: 基础节点和边 ───────────────────────────────────

  describe('parse: 基础节点和边', () => {
    it('应解析简单的节点和边', () => {
      const content = `<mxfile>
  <diagram name="Test"><mxGraphModel><root>
    <mxCell id="0"/>
    <mxCell id="1" parent="0"/>
    <mxCell id="2" value="Start" style="rounded=1;" vertex="1" parent="1">
      <mxGeometry x="100" y="100" width="120" height="60"/>
    </mxCell>
    <mxCell id="3" value="End" style="ellipse;" vertex="1" parent="1">
      <mxGeometry x="300" y="100" width="120" height="60"/>
    </mxCell>
    <mxCell id="4" edge="1" source="2" target="3" parent="1"/>
  </root></mxGraphModel></diagram>
</mxfile>`;

      const graph = plugin.parse(content);

      expect(graph.nodes).toHaveLength(2);
      expect(graph.edges).toHaveLength(1);
      expect(graph.nodes[0].label).toBe('Start');
      expect(graph.nodes[0].shape).toBe('rounded-box');
      expect(graph.nodes[1].label).toBe('End');
      expect(graph.nodes[1].shape).toBe('sphere');
      expect(graph.edges[0].source).toBe('node-2');
      expect(graph.edges[0].target).toBe('node-3');
    });

    it('应处理无标签的节点', () => {
      const content = `<mxfile>
  <diagram><mxGraphModel><root>
    <mxCell id="0"/><mxCell id="1" parent="0"/>
    <mxCell id="2" vertex="1" parent="1">
      <mxGeometry x="0" y="0" width="80" height="40"/>
    </mxCell>
  </root></mxGraphModel></diagram>
</mxfile>`;

      const graph = plugin.parse(content);
      expect(graph.nodes).toHaveLength(1);
      expect(graph.nodes[0].label).toBe('Node 1');
    });
  });

  // ─── parse: 形状映射 ──────────────────────────────────────

  describe('parse: 形状映射', () => {
    it('应正确映射 DrawIO 形状到 Zedlo 形状', () => {
      const content = `<mxfile>
  <diagram><mxGraphModel><root>
    <mxCell id="0"/><mxCell id="1" parent="0"/>
    <mxCell id="a" value="Box" style="" vertex="1" parent="1">
      <mxGeometry width="80" height="40"/>
    </mxCell>
    <mxCell id="b" value="Ellipse" style="ellipse;" vertex="1" parent="1">
      <mxGeometry width="80" height="40"/>
    </mxCell>
    <mxCell id="c" value="Diamond" style="rhombus;" vertex="1" parent="1">
      <mxGeometry width="80" height="40"/>
    </mxCell>
    <mxCell id="d" value="Cylinder" style="shape=cylinder3;" vertex="1" parent="1">
      <mxGeometry width="80" height="40"/>
    </mxCell>
  </root></mxGraphModel></diagram>
</mxfile>`;

      const graph = plugin.parse(content);
      expect(graph.nodes[0].shape).toBe('box');
      expect(graph.nodes[1].shape).toBe('sphere');
      expect(graph.nodes[2].shape).toBe('diamond');
      expect(graph.nodes[3].shape).toBe('cylinder');
    });
  });

  // ─── parse: 分层 ──────────────────────────────────────────

  describe('parse: 分层（泳道/分组）', () => {
    it('应将容器 cell 映射为 Layer', () => {
      const content = `<mxfile>
  <diagram><mxGraphModel><root>
    <mxCell id="0"/>
    <mxCell id="1" parent="0"/>
    <mxCell id="group1" value="Frontend" style="group;" vertex="1" parent="1">
      <mxGeometry width="200" height="200"/>
    </mxCell>
    <mxCell id="n1" value="UI" vertex="1" parent="group1">
      <mxGeometry width="80" height="40"/>
    </mxCell>
    <mxCell id="group2" value="Backend" style="group;" vertex="1" parent="1">
      <mxGeometry width="200" height="200"/>
    </mxCell>
    <mxCell id="n2" value="API" vertex="1" parent="group2">
      <mxGeometry width="80" height="40"/>
    </mxCell>
  </root></mxGraphModel></diagram>
</mxfile>`;

      const graph = plugin.parse(content);

      // 应有 2 个层（Frontend、Backend），不含默认层（因无孤立节点）
      expect(graph.layers).toHaveLength(2);
      expect(graph.layers.map((l) => l.label)).toContain('Frontend');
      expect(graph.layers.map((l) => l.label)).toContain('Backend');

      // 节点应归属于正确的层
      const uiNode = graph.nodes.find((n) => n.label === 'UI');
      const apiNode = graph.nodes.find((n) => n.label === 'API');
      expect(uiNode?.layerId).toBe('layer-group1');
      expect(apiNode?.layerId).toBe('layer-group2');
    });

    it('应将 swimlane style 的 cell 识别为容器层', () => {
      const content = `<mxfile>
  <diagram><mxGraphModel><root>
    <mxCell id="0"/>
    <mxCell id="1" parent="0"/>
    <mxCell id="sw1" value="Presentation" style="swimlane;" vertex="1" parent="1">
      <mxGeometry width="200" height="200"/>
    </mxCell>
    <mxCell id="n1" value="View" vertex="1" parent="sw1">
      <mxGeometry width="80" height="40"/>
    </mxCell>
    <mxCell id="sw2" value="Business" style="swimlane;" vertex="1" parent="1">
      <mxGeometry width="200" height="200"/>
    </mxCell>
    <mxCell id="n2" value="Service" vertex="1" parent="sw2">
      <mxGeometry width="80" height="40"/>
    </mxCell>
  </root></mxGraphModel></diagram>
</mxfile>`;

      const graph = plugin.parse(content);

      expect(graph.layers).toHaveLength(2);
      expect(graph.layers.map((l) => l.label)).toContain('Presentation');
      expect(graph.layers.map((l) => l.label)).toContain('Business');

      const viewNode = graph.nodes.find((n) => n.label === 'View');
      const serviceNode = graph.nodes.find((n) => n.label === 'Service');
      expect(viewNode?.layerId).toBe('layer-sw1');
      expect(serviceNode?.layerId).toBe('layer-sw2');
    });

    it('应通过 container="1" 属性识别容器', () => {
      const content = `<mxfile>
  <diagram><mxGraphModel><root>
    <mxCell id="0"/>
    <mxCell id="1" parent="0"/>
    <mxCell id="c1" value="Container" style="" container="1" vertex="1" parent="1">
      <mxGeometry width="200" height="200"/>
    </mxCell>
    <mxCell id="n1" value="Inner" vertex="1" parent="c1">
      <mxGeometry width="80" height="40"/>
    </mxCell>
  </root></mxGraphModel></diagram>
</mxfile>`;

      const graph = plugin.parse(content);

      expect(graph.layers.map((l) => l.label)).toContain('Container');
      const innerNode = graph.nodes.find((n) => n.label === 'Inner');
      expect(innerNode?.layerId).toBe('layer-c1');
    });

    it('应处理嵌套容器，节点归属最近的父容器', () => {
      const content = `<mxfile>
  <diagram><mxGraphModel><root>
    <mxCell id="0"/>
    <mxCell id="1" parent="0"/>
    <mxCell id="outer" value="Outer" style="swimlane;" vertex="1" parent="1">
      <mxGeometry width="400" height="400"/>
    </mxCell>
    <mxCell id="inner" value="Inner" style="swimlane;" vertex="1" parent="outer">
      <mxGeometry width="200" height="200"/>
    </mxCell>
    <mxCell id="n1" value="Deep" vertex="1" parent="inner">
      <mxGeometry width="80" height="40"/>
    </mxCell>
    <mxCell id="n2" value="Shallow" vertex="1" parent="outer">
      <mxGeometry width="80" height="40"/>
    </mxCell>
  </root></mxGraphModel></diagram>
</mxfile>`;

      const graph = plugin.parse(content);

      // Outer (depth=0) 和 Inner (depth=1) 都是层
      expect(graph.layers).toHaveLength(2);

      // Inner 层的 zIndex 应大于 Outer 层
      const outerLayer = graph.layers.find((l) => l.label === 'Outer');
      const innerLayer = graph.layers.find((l) => l.label === 'Outer / Inner');
      expect(outerLayer).toBeDefined();
      expect(innerLayer).toBeDefined();
      expect(innerLayer!.zIndex).toBeGreaterThan(outerLayer!.zIndex);

      // 节点应归属正确的层
      const deepNode = graph.nodes.find((n) => n.label === 'Deep');
      const shallowNode = graph.nodes.find((n) => n.label === 'Shallow');
      expect(deepNode?.layerId).toBe('layer-inner');
      expect(shallowNode?.layerId).toBe('layer-outer');
    });
  });

  // ─── parse: 边样式 ────────────────────────────────────────

  describe('parse: 边样式', () => {
    it('应识别虚线边', () => {
      const content = `<mxfile>
  <diagram><mxGraphModel><root>
    <mxCell id="0"/><mxCell id="1" parent="0"/>
    <mxCell id="a" value="A" vertex="1" parent="1"><mxGeometry width="80" height="40"/></mxCell>
    <mxCell id="b" value="B" vertex="1" parent="1"><mxGeometry width="80" height="40"/></mxCell>
    <mxCell id="e1" style="dashed=1;" edge="1" source="a" target="b" parent="1"/>
  </root></mxGraphModel></diagram>
</mxfile>`;

      const graph = plugin.parse(content);
      expect(graph.edges[0].animated).toBe(true);
    });

    it('应提取边标签', () => {
      const content = `<mxfile>
  <diagram><mxGraphModel><root>
    <mxCell id="0"/><mxCell id="1" parent="0"/>
    <mxCell id="a" value="A" vertex="1" parent="1"><mxGeometry width="80" height="40"/></mxCell>
    <mxCell id="b" value="B" vertex="1" parent="1"><mxGeometry width="80" height="40"/></mxCell>
    <mxCell id="e1" value="Yes" edge="1" source="a" target="b" parent="1"/>
  </root></mxGraphModel></diagram>
</mxfile>`;

      const graph = plugin.parse(content);
      expect(graph.edges[0].label).toBe('Yes');
    });
  });

  // ─── parse: HTML 标签清理 ──────────────────────────────────

  describe('parse: HTML 标签清理', () => {
    it('应从节点值中去除 HTML 标签', () => {
      const content = `<mxfile>
  <diagram><mxGraphModel><root>
    <mxCell id="0"/><mxCell id="1" parent="0"/>
    <mxCell id="2" value="&lt;b&gt;Bold&lt;/b&gt; text" vertex="1" parent="1">
      <mxGeometry width="80" height="40"/>
    </mxCell>
  </root></mxGraphModel></diagram>
</mxfile>`;

      const graph = plugin.parse(content);
      expect(graph.nodes[0].label).toBe('Bold text');
    });
  });

  // ─── parse: 错误处理 ──────────────────────────────────────

  describe('parse: 错误处理', () => {
    it('应在无效 XML 时抛出错误', () => {
      expect(() => plugin.parse('not xml at all <<<<')).toThrow();
    });

    it('应在缺少 mxGraphModel 时抛出错误', () => {
      expect(() => plugin.parse('<root><item/></root>')).toThrow('未找到 mxGraphModel');
    });

    it('应处理空图（无节点无边）', () => {
      const content = `<mxfile>
  <diagram><mxGraphModel><root>
    <mxCell id="0"/><mxCell id="1" parent="0"/>
  </root></mxGraphModel></diagram>
</mxfile>`;

      const graph = plugin.parse(content);
      expect(graph.nodes).toHaveLength(0);
      expect(graph.edges).toHaveLength(0);
      expect(graph.layers.length).toBeGreaterThanOrEqual(1);
    });
  });

  // ─── parse: 颜色提取 ──────────────────────────────────────

  describe('parse: 颜色提取', () => {
    it('应提取 fillColor 作为节点颜色', () => {
      const content = `<mxfile>
  <diagram><mxGraphModel><root>
    <mxCell id="0"/><mxCell id="1" parent="0"/>
    <mxCell id="2" value="Colored" style="fillColor=#ff0000;" vertex="1" parent="1">
      <mxGeometry width="80" height="40"/>
    </mxCell>
  </root></mxGraphModel></diagram>
</mxfile>`;

      const graph = plugin.parse(content);
      expect(graph.nodes[0].color).toBe('#ff0000');
    });
  });
});
