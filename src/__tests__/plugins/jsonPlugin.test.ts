import { describe, it, expect } from 'vitest';
import { JsonPlugin } from '../../plugins/jsonPlugin';

describe('JsonPlugin', () => {
  const plugin = new JsonPlugin();

  it('should have name "json"', () => {
    expect(plugin.name).toBe('json');
  });

  it('should have .json extension', () => {
    expect(plugin.extensions).toContain('.json');
  });

  describe('detect()', () => {
    it('should return true for valid FlowGraph JSON with all required fields', () => {
      const content = JSON.stringify({
        version: '1.0.0',
        nodes: [],
        edges: [],
        layers: [],
      });
      expect(plugin.detect(content)).toBe(true);
    });

    it('should return true when JSON has version, nodes, and edges (minimum required)', () => {
      const content = JSON.stringify({
        version: '1.0.0',
        nodes: [{ id: 'n1' }],
        edges: [{ id: 'e1' }],
      });
      expect(plugin.detect(content)).toBe(true);
    });

    it('should return false for invalid JSON string', () => {
      expect(plugin.detect('not json at all')).toBe(false);
    });

    it('should return false for a JSON array', () => {
      expect(plugin.detect('[1, 2, 3]')).toBe(false);
    });

    it('should return false for a JSON string primitive', () => {
      expect(plugin.detect('"hello"')).toBe(false);
    });

    it('should return false for null JSON', () => {
      expect(plugin.detect('null')).toBe(false);
    });

    it('should return false for JSON object missing version', () => {
      const content = JSON.stringify({ nodes: [], edges: [] });
      expect(plugin.detect(content)).toBe(false);
    });

    it('should return false for JSON object missing nodes', () => {
      const content = JSON.stringify({ version: '1.0.0', edges: [] });
      expect(plugin.detect(content)).toBe(false);
    });

    it('should return false for JSON object missing edges', () => {
      const content = JSON.stringify({ version: '1.0.0', nodes: [] });
      expect(plugin.detect(content)).toBe(false);
    });

    it('should return false for an empty JSON object', () => {
      expect(plugin.detect('{}')).toBe(false);
    });
  });

  describe('parse()', () => {
    it('should correctly parse a complete FlowGraph JSON', () => {
      const input = {
        version: '2.0.0',
        layers: [{ id: 'l1', label: 'Layer 1', zIndex: 0, color: '#fff', opacity: 0.5 }],
        nodes: [
          { id: 'n1', label: 'Node 1', layerId: 'l1', shape: 'box', color: '#f00' },
          { id: 'n2', label: 'Node 2', layerId: 'l1', shape: 'box', color: '#0f0' },
        ],
        edges: [{ id: 'e1', source: 'n1', target: 'n2' }],
      };

      const result = plugin.parse(JSON.stringify(input));

      expect(result.version).toBe('2.0.0');
      expect(result.layers).toEqual(input.layers);
      expect(result.nodes).toEqual(input.nodes);
      expect(result.edges).toEqual(input.edges);
    });

    it('should default version to "1.0.0" when missing', () => {
      const input = { nodes: [], edges: [] };
      const result = plugin.parse(JSON.stringify(input));
      expect(result.version).toBe('1.0.0');
    });

    it('should default layers to empty array when missing', () => {
      const input = { version: '1.0.0', nodes: [], edges: [] };
      const result = plugin.parse(JSON.stringify(input));
      expect(result.layers).toEqual([]);
    });

    it('should default nodes to empty array when missing', () => {
      const input = { version: '1.0.0', edges: [] };
      const result = plugin.parse(JSON.stringify(input));
      expect(result.nodes).toEqual([]);
    });

    it('should default edges to empty array when missing', () => {
      const input = { version: '1.0.0', nodes: [] };
      const result = plugin.parse(JSON.stringify(input));
      expect(result.edges).toEqual([]);
    });

    it('should default all fields when parsing an empty object', () => {
      const result = plugin.parse('{}');

      expect(result.version).toBe('1.0.0');
      expect(result.layers).toEqual([]);
      expect(result.nodes).toEqual([]);
      expect(result.edges).toEqual([]);
    });

    it('should throw on invalid JSON input', () => {
      expect(() => plugin.parse('not json')).toThrow();
    });

    it('should preserve extra node properties during parsing', () => {
      const input = {
        version: '1.0.0',
        nodes: [
          {
            id: 'n1',
            label: 'Node',
            layerId: 'l1',
            shape: 'sphere',
            color: '#00f',
            opacity: 0.8,
            emissive: '#ff0',
            emissiveIntensity: 0.5,
            width: 2,
            height: 3,
            depth: 4,
          },
        ],
        edges: [],
      };

      const result = plugin.parse(JSON.stringify(input));
      const node = result.nodes[0];

      expect(node.opacity).toBe(0.8);
      expect(node.emissive).toBe('#ff0');
      expect(node.emissiveIntensity).toBe(0.5);
      expect(node.width).toBe(2);
      expect(node.height).toBe(3);
      expect(node.depth).toBe(4);
    });

    it('should parse node with style bag correctly', () => {
      const input = {
        version: '2.0.0',
        nodes: [
          {
            id: 'n1',
            label: 'Styled Node',
            layerId: 'l1',
            shape: 'box',
            color: '#f00',
            style: {
              opacity: 0.7,
              emissive: '#00ff00',
              emissiveIntensity: 0.4,
            },
          },
        ],
        edges: [],
      };

      const result = plugin.parse(JSON.stringify(input));
      const node = result.nodes[0];

      expect(node.style).toBeDefined();
      expect(node.style?.opacity).toBe(0.7);
      expect(node.style?.emissive).toBe('#00ff00');
      expect(node.style?.emissiveIntensity).toBe(0.4);
    });

    it('should parse edges with port and controlPoints', () => {
      const input = {
        version: '2.0.0',
        nodes: [
          { id: 'n1', label: 'A', shape: 'box', color: '#f00' },
          { id: 'n2', label: 'B', shape: 'box', color: '#0f0' },
        ],
        edges: [
          {
            id: 'e1',
            source: 'n1',
            target: 'n2',
            sourcePort: '+x',
            targetPort: '-x',
            controlPoints: [{ x: 1, y: 2, z: 3 }],
          },
        ],
      };

      const result = plugin.parse(JSON.stringify(input));
      const edge = result.edges[0];

      expect(edge.sourcePort).toBe('+x');
      expect(edge.targetPort).toBe('-x');
      expect(edge.controlPoints).toEqual([{ x: 1, y: 2, z: 3 }]);
    });

    it('should parse layers with visible and locked fields', () => {
      const input = {
        version: '2.0.0',
        layers: [
          { id: 'l1', label: 'Visible', zIndex: 0, color: '#fff', opacity: 0.5, visible: true },
          {
            id: 'l2',
            label: 'Hidden',
            zIndex: 1,
            color: '#000',
            opacity: 0.5,
            visible: false,
            locked: true,
          },
        ],
        nodes: [],
        edges: [],
      };

      const result = plugin.parse(JSON.stringify(input));

      expect(result.layers[0].visible).toBe(true);
      expect(result.layers[1].visible).toBe(false);
      expect(result.layers[1].locked).toBe(true);
    });

    it('should parse graph with metadata', () => {
      const input = {
        version: '2.0.0',
        metadata: {
          name: 'Test Graph',
          description: 'A test',
          author: 'Claude',
          tags: ['test'],
        },
        nodes: [],
        edges: [],
      };

      const result = plugin.parse(JSON.stringify(input));

      expect(result.metadata).toBeDefined();
      expect(result.metadata?.name).toBe('Test Graph');
      expect(result.metadata?.tags).toEqual(['test']);
    });
  });

  describe('validation', () => {
    it('should throw when node IDs are duplicated', () => {
      const input = {
        version: '1.0.0',
        nodes: [
          { id: 'n1', label: 'A', layerId: 'l1', shape: 'box', color: '#f00' },
          { id: 'n1', label: 'B', layerId: 'l1', shape: 'box', color: '#0f0' },
        ],
        edges: [],
      };
      expect(() => plugin.parse(JSON.stringify(input))).toThrow('节点 ID 重复: n1');
    });

    it('should throw when edge IDs are duplicated', () => {
      const input = {
        version: '1.0.0',
        nodes: [
          { id: 'n1', label: 'A', layerId: 'l1', shape: 'box', color: '#f00' },
          { id: 'n2', label: 'B', layerId: 'l1', shape: 'box', color: '#0f0' },
        ],
        edges: [
          { id: 'e1', source: 'n1', target: 'n2' },
          { id: 'e1', source: 'n2', target: 'n1' },
        ],
      };
      expect(() => plugin.parse(JSON.stringify(input))).toThrow('边 ID 重复: e1');
    });

    it('should throw when layer IDs are duplicated', () => {
      const input = {
        version: '1.0.0',
        layers: [
          { id: 'l1', label: 'Layer 1', zIndex: 0, color: '#fff', opacity: 0.5 },
          { id: 'l1', label: 'Layer 2', zIndex: 1, color: '#000', opacity: 0.5 },
        ],
        nodes: [],
        edges: [],
      };
      expect(() => plugin.parse(JSON.stringify(input))).toThrow('层 ID 重复: l1');
    });

    it('should throw when edge source references a non-existent node', () => {
      const input = {
        version: '1.0.0',
        nodes: [{ id: 'n1', label: 'A', layerId: 'l1', shape: 'box', color: '#f00' }],
        edges: [{ id: 'e1', source: 'ghost', target: 'n1' }],
      };
      expect(() => plugin.parse(JSON.stringify(input))).toThrow('引用了不存在的节点');
    });

    it('should throw when edge target references a non-existent node', () => {
      const input = {
        version: '1.0.0',
        nodes: [{ id: 'n1', label: 'A', layerId: 'l1', shape: 'box', color: '#f00' }],
        edges: [{ id: 'e1', source: 'n1', target: 'ghost' }],
      };
      expect(() => plugin.parse(JSON.stringify(input))).toThrow('引用了不存在的节点');
    });

    it('should throw when node layerId references a non-existent layer', () => {
      const input = {
        version: '1.0.0',
        layers: [{ id: 'l1', label: 'Layer 1', zIndex: 0, color: '#fff', opacity: 0.5 }],
        nodes: [{ id: 'n1', label: 'A', layerId: 'l999', shape: 'box', color: '#f00' }],
        edges: [],
      };
      expect(() => plugin.parse(JSON.stringify(input))).toThrow('引用了不存在的层');
    });

    it('should not check layerId when layers array is empty', () => {
      const input = {
        version: '1.0.0',
        layers: [],
        nodes: [{ id: 'n1', label: 'A', layerId: 'l999', shape: 'box', color: '#f00' }],
        edges: [],
      };
      expect(() => plugin.parse(JSON.stringify(input))).not.toThrow();
    });

    it('should not check layerId when node has no layerId field', () => {
      const input = {
        version: '1.0.0',
        layers: [{ id: 'l1', label: 'Layer 1', zIndex: 0, color: '#fff', opacity: 0.5 }],
        nodes: [{ id: 'n1', label: 'A', shape: 'box', color: '#f00' }],
        edges: [],
      };
      expect(() => plugin.parse(JSON.stringify(input))).not.toThrow();
    });

    it('should pass validation for valid data', () => {
      const input = {
        version: '1.0.0',
        layers: [{ id: 'l1', label: 'Layer 1', zIndex: 0, color: '#fff', opacity: 0.5 }],
        nodes: [
          { id: 'n1', label: 'A', layerId: 'l1', shape: 'box', color: '#f00' },
          { id: 'n2', label: 'B', layerId: 'l1', shape: 'sphere', color: '#0f0' },
        ],
        edges: [{ id: 'e1', source: 'n1', target: 'n2' }],
      };
      expect(() => plugin.parse(JSON.stringify(input))).not.toThrow();
    });
  });

  describe('Open3DFlow format support', () => {
    it('should detect Open3DFlow Core format', () => {
      const content = JSON.stringify({
        format: 'open3dflow-core',
        schemaVersion: '1.0.0',
        document: {
          layers: [],
          nodes: [],
          edges: [],
          groups: [],
          annotations: [],
        },
      });
      expect(plugin.detect(content)).toBe(true);
    });

    it('should detect Open3DFlow Package format', () => {
      const content = JSON.stringify({
        format: 'open3dflow-package',
        schemaVersion: '1.0.0',
        document: {
          format: 'open3dflow-core',
          schemaVersion: '1.0.0',
          document: {
            layers: [],
            nodes: [],
            edges: [],
            groups: [],
            annotations: [],
          },
        },
      });
      expect(plugin.detect(content)).toBe(true);
    });

    it('should parse Open3DFlow Core format correctly', () => {
      const content = JSON.stringify({
        format: 'open3dflow-core',
        schemaVersion: '1.0.0',
        document: {
          layers: [{ id: 'l1', label: 'Layer 1', order: 0 }],
          nodes: [
            {
              id: 'n1',
              type: 'process',
              label: 'Node 1',
              layer: 'l1',
              shapeRef: 'core/box',
            },
          ],
          edges: [
            {
              id: 'e1',
              source: { node: 'n1' },
              target: { node: 'n1' },
            },
          ],
          groups: [],
          annotations: [],
        },
      });

      const result = plugin.parse(content);
      expect(result.layers).toHaveLength(1);
      expect(result.nodes).toHaveLength(1);
      expect(result.edges).toHaveLength(1);
      expect(result.nodes[0].shape).toBe('box');
      expect(result.layers[0].zIndex).toBe(0);
    });

    it('should parse Open3DFlow Package format correctly', () => {
      const content = JSON.stringify({
        format: 'open3dflow-package',
        schemaVersion: '1.0.0',
        document: {
          format: 'open3dflow-core',
          schemaVersion: '1.0.0',
          document: {
            layers: [{ id: 'l1', label: 'Layer 1', order: 0 }],
            nodes: [
              {
                id: 'n1',
                type: 'service',
                label: 'Node 1',
                layer: 'l1',
                shapeRef: 'core/sphere',
              },
            ],
            edges: [],
            groups: [],
            annotations: [],
          },
        },
      });

      const result = plugin.parse(content);
      expect(result.layers).toHaveLength(1);
      expect(result.nodes).toHaveLength(1);
      expect(result.nodes[0].shape).toBe('sphere');
    });

    it('should detect legacy Zedlo format', () => {
      const content = JSON.stringify({
        format: 'zedlo',
        version: '2.0.0',
        graph: {
          version: '2.0.0',
          layers: [],
          nodes: [],
          edges: [],
        },
      });
      expect(plugin.detect(content)).toBe(true);
    });

    it('should parse legacy Zedlo format correctly', () => {
      const content = JSON.stringify({
        format: 'zedlo',
        version: '2.0.0',
        graph: {
          version: '2.0.0',
          layers: [{ id: 'l1', label: 'Layer 1', zIndex: 0, color: '#fff', opacity: 0.5 }],
          nodes: [{ id: 'n1', label: 'Node 1', layerId: 'l1', shape: 'box', color: '#f00' }],
          edges: [],
        },
      });

      const result = plugin.parse(content);
      expect(result.version).toBe('2.0.0');
      expect(result.layers).toHaveLength(1);
      expect(result.nodes).toHaveLength(1);
    });
  });
});
