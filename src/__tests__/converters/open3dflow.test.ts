import { describe, it, expect } from 'vitest';
import {
  toOpen3DFlowCore,
  toOpen3DFlowPackage,
  fromOpen3DFlowCore,
  fromOpen3DFlowPackage,
} from '../../open3dflow/converters';
import type { FlowGraph } from '../../types/graph';
import type { Open3DFlowCore } from '../../open3dflow/types';

describe('Open3DFlow Converter', () => {
  const sampleFlowGraph: FlowGraph = {
    version: '2.0.0',
    layers: [
      {
        id: 'layer1',
        label: 'Frontend',
        zIndex: 0,
        color: '#1e293b',
        opacity: 0.15,
        visible: true,
        locked: false,
      },
      {
        id: 'layer2',
        label: 'Backend',
        zIndex: 1,
        color: '#334155',
        opacity: 0.2,
      },
    ],
    nodes: [
      {
        id: 'node1',
        label: 'Web App',
        layerId: 'layer1',
        shape: 'box',
        width: 2,
        height: 1,
        depth: 1,
        color: '#3b82f6',
        style: {
          opacity: 0.9,
          emissive: '#60a5fa',
          emissiveIntensity: 0.3,
        },
        textStyle: {
          fontSize: 14,
          bold: true,
        },
        metadata: {
          description: 'Main web application',
        },
      },
      {
        id: 'node2',
        label: 'API Gateway',
        layerId: 'layer2',
        shape: 'diamond',
        width: 1.5,
        height: 1,
        depth: 1,
        color: '#10b981',
      },
    ],
    edges: [
      {
        id: 'edge1',
        source: 'node1',
        target: 'node2',
        label: 'HTTPS',
        color: '#64748b',
        sourcePort: '+x',
        targetPort: '-x',
        style: {
          lineWidth: 2,
          dashArray: [5, 5],
        },
        controlPoints: [{ x: 1, y: 0, z: 0 }],
        textStyle: {
          fontSize: 12,
        },
        metadata: {
          protocol: 'https',
        },
      },
    ],
    metadata: {
      name: 'Test Graph',
      description: 'A test flow graph',
      author: 'Test User',
    },
  };

  describe('toOpen3DFlowCore', () => {
    it('should convert FlowGraph to Open3DFlow Core format', () => {
      const core = toOpen3DFlowCore(sampleFlowGraph);

      expect(core.format).toBe('open3dflow-core');
      expect(core.schemaVersion).toBe('1.0.0');
      expect(core.generator?.name).toBe('Zedlo');
      expect(core.generator?.version).toBe('2.0.0');
      expect(core.document).toBeDefined();
    });

    it('should convert layers correctly', () => {
      const core = toOpen3DFlowCore(sampleFlowGraph);

      expect(core.document.layers).toHaveLength(2);
      expect(core.document.layers[0]).toMatchObject({
        id: 'layer1',
        label: 'Frontend',
        order: 0,
        visible: true,
        locked: false,
      });
      expect(core.document.layers[0].style?.fill).toBe('#1e293b');
      expect(core.document.layers[0].style?.opacity).toBe(0.15);
    });

    it('should convert nodes correctly', () => {
      const core = toOpen3DFlowCore(sampleFlowGraph);

      expect(core.document.nodes).toHaveLength(2);
      const node1 = core.document.nodes[0];
      expect(node1).toMatchObject({
        id: 'node1',
        label: 'Web App',
        layer: 'layer1',
        shapeRef: 'core/box',
        fallbackShapeRef: 'core/box',
      });
      expect(node1.size).toEqual({ x: 2, y: 1, z: 1 });
      expect(node1.style?.fill).toBe('#3b82f6');
      expect(node1.style?.opacity).toBe(0.9);
      expect(node1.style?.materialHint).toBe('emissive');
      expect(node1.style?.emissive).toBe('#60a5fa');
      expect(node1.metadata).toEqual({ description: 'Main web application' });
    });

    it('should convert edges correctly', () => {
      const core = toOpen3DFlowCore(sampleFlowGraph);

      expect(core.document.edges).toHaveLength(1);
      const edge1 = core.document.edges[0];
      expect(edge1).toMatchObject({
        id: 'edge1',
        label: 'HTTPS',
        directed: true,
      });
      expect(edge1.source).toEqual({ node: 'node1', port: '+x' });
      expect(edge1.target).toEqual({ node: 'node2', port: '-x' });
      expect(edge1.style?.stroke).toBe('#64748b');
      expect(edge1.style?.strokeWidth).toBe(2);
      expect(edge1.style?.dashArray).toEqual([5, 5]);
      expect(edge1.routing?.controlPoints).toEqual([{ x: 1, y: 0, z: 0 }]);
      expect(edge1.metadata).toEqual({ protocol: 'https' });
    });

    it('should include scene when requested', () => {
      const core = toOpen3DFlowCore(sampleFlowGraph, {
        includeScene: true,
        nodePositions: {
          node1: { x: 0, y: 0, z: 0 },
          node2: { x: 4, y: 4, z: 0 },
        },
        layerPositions: {
          layer1: { x: 0, y: 0, z: 0 },
          layer2: { x: 0, y: 4, z: 0 },
        },
        camera: {
          projection: 'perspective',
          position: { x: 10, y: 8, z: 12 },
          target: { x: 0, y: 0, z: 0 },
          fov: 50,
        },
      });

      expect(core.scene).toBeDefined();
      expect(core.scene?.coordinateSystem).toBe('right-handed-y-up');
      expect(core.scene?.unit).toBe('world');
      expect(core.scene?.nodeTransforms?.node1).toEqual({
        position: { x: 0, y: 0, z: 0 },
      });
      expect(core.scene?.views).toHaveLength(1);
      expect(core.scene?.views?.[0].camera.projection).toBe('perspective');
    });

    it('should initialize groups and annotations as empty arrays', () => {
      const core = toOpen3DFlowCore(sampleFlowGraph);

      expect(core.document.groups).toEqual([]);
      expect(core.document.annotations).toEqual([]);
    });
  });

  describe('fromOpen3DFlowCore', () => {
    it('should convert Open3DFlow Core to FlowGraph', () => {
      const core = toOpen3DFlowCore(sampleFlowGraph);
      const graph = fromOpen3DFlowCore(core);

      expect(graph.version).toBe('1.0.0');
      expect(graph.layers).toHaveLength(2);
      expect(graph.nodes).toHaveLength(2);
      expect(graph.edges).toHaveLength(1);
    });

    it('should convert layers correctly', () => {
      const core = toOpen3DFlowCore(sampleFlowGraph);
      const graph = fromOpen3DFlowCore(core);

      expect(graph.layers[0]).toMatchObject({
        id: 'layer1',
        label: 'Frontend',
        zIndex: 0,
        color: '#1e293b',
        opacity: 0.15,
        visible: true,
        locked: false,
      });
    });

    it('should convert nodes correctly', () => {
      const core = toOpen3DFlowCore(sampleFlowGraph);
      const graph = fromOpen3DFlowCore(core);

      const node1 = graph.nodes[0];
      expect(node1).toMatchObject({
        id: 'node1',
        label: 'Web App',
        layerId: 'layer1',
        shape: 'box',
        width: 2,
        height: 1,
        depth: 1,
        color: '#3b82f6',
      });
      expect(node1.style?.opacity).toBe(0.9);
      expect(node1.style?.emissive).toBe('#60a5fa');
      expect(node1.metadata).toEqual({ description: 'Main web application' });
    });

    it('should convert edges correctly', () => {
      const core = toOpen3DFlowCore(sampleFlowGraph);
      const graph = fromOpen3DFlowCore(core);

      const edge1 = graph.edges[0];
      expect(edge1).toMatchObject({
        id: 'edge1',
        source: 'node1',
        target: 'node2',
        label: 'HTTPS',
        sourcePort: '+x',
        targetPort: '-x',
        color: '#64748b',
      });
      expect(edge1.style?.lineWidth).toBe(2);
      expect(edge1.style?.dashArray).toEqual([5, 5]);
      expect(edge1.controlPoints).toEqual([{ x: 1, y: 0, z: 0 }]);
      expect(edge1.metadata).toEqual({ protocol: 'https' });
    });

    it('should handle shapeRef with namespace correctly', () => {
      const core: Open3DFlowCore = {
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
              shapeRef: 'aws/ec2',
              fallbackShapeRef: 'core/box',
            },
          ],
          edges: [],
          groups: [],
          annotations: [],
        },
      };

      const graph = fromOpen3DFlowCore(core);
      expect(graph.nodes[0].shape).toBe('ec2');
    });
  });

  describe('toOpen3DFlowPackage', () => {
    it('should convert FlowGraph to Open3DFlow Package format', () => {
      const pkg = toOpen3DFlowPackage(sampleFlowGraph);

      expect(pkg.format).toBe('open3dflow-package');
      expect(pkg.schemaVersion).toBe('1.0.0');
      expect(pkg.generator?.name).toBe('Zedlo');
      expect(pkg.document).toBeDefined();
      expect(pkg.document.format).toBe('open3dflow-core');
    });

    it('should include workspace when provided', () => {
      const pkg = toOpen3DFlowPackage(sampleFlowGraph, {
        workspace: {
          activeViewId: 'default',
          theme: 'dark',
          selection: {
            nodes: ['node1'],
            edges: ['edge1'],
          },
        },
      });

      expect(pkg.workspace).toBeDefined();
      expect(pkg.workspace?.activeViewId).toBe('default');
      expect(pkg.workspace?.theme).toBe('dark');
      expect(pkg.workspace?.selection?.nodes).toEqual(['node1']);
    });

    it('should include scene data when provided', () => {
      const pkg = toOpen3DFlowPackage(sampleFlowGraph, {
        nodePositions: {
          node1: { x: 0, y: 0, z: 0 },
        },
        camera: {
          projection: 'perspective',
          position: { x: 10, y: 8, z: 12 },
          target: { x: 0, y: 0, z: 0 },
          fov: 50,
        },
      });

      expect(pkg.document.scene).toBeDefined();
      expect(pkg.document.scene?.nodeTransforms?.node1).toBeDefined();
      expect(pkg.document.scene?.views).toHaveLength(1);
    });
  });

  describe('fromOpen3DFlowPackage', () => {
    it('should convert Open3DFlow Package to FlowGraph with extras', () => {
      const pkg = toOpen3DFlowPackage(sampleFlowGraph, {
        nodePositions: {
          node1: { x: 0, y: 0, z: 0 },
          node2: { x: 4, y: 4, z: 0 },
        },
        layerPositions: {
          layer1: { x: 0, y: 0, z: 0 },
          layer2: { x: 0, y: 4, z: 0 },
        },
        camera: {
          projection: 'perspective',
          position: { x: 10, y: 8, z: 12 },
          target: { x: 0, y: 0, z: 0 },
          fov: 50,
        },
        workspace: {
          activeViewId: 'default',
          theme: 'dark',
          selection: {
            nodes: ['node1'],
          },
        },
      });

      const result = fromOpen3DFlowPackage(pkg);

      expect(result.graph).toBeDefined();
      expect(result.graph.nodes).toHaveLength(2);
      expect(result.nodePositions).toBeDefined();
      expect(result.nodePositions?.node1).toEqual({ x: 0, y: 0, z: 0 });
      expect(result.layerPositions).toBeDefined();
      expect(result.layerPositions?.layer1).toEqual({ x: 0, y: 0, z: 0 });
      expect(result.camera).toBeDefined();
      expect(result.camera?.projection).toBe('perspective');
      expect(result.workspace).toBeDefined();
      expect(result.workspace?.theme).toBe('dark');
    });
  });

  describe('Round-trip conversion', () => {
    it('should preserve data through FlowGraph → Core → FlowGraph', () => {
      const core = toOpen3DFlowCore(sampleFlowGraph);
      const graph = fromOpen3DFlowCore(core);

      expect(graph.layers).toHaveLength(sampleFlowGraph.layers.length);
      expect(graph.nodes).toHaveLength(sampleFlowGraph.nodes.length);
      expect(graph.edges).toHaveLength(sampleFlowGraph.edges.length);

      // Check key properties are preserved
      expect(graph.nodes[0].id).toBe(sampleFlowGraph.nodes[0].id);
      expect(graph.nodes[0].label).toBe(sampleFlowGraph.nodes[0].label);
      expect(graph.nodes[0].shape).toBe(sampleFlowGraph.nodes[0].shape);
      expect(graph.edges[0].source).toBe(sampleFlowGraph.edges[0].source);
      expect(graph.edges[0].target).toBe(sampleFlowGraph.edges[0].target);
    });

    it('should preserve data through FlowGraph → Package → FlowGraph', () => {
      const pkg = toOpen3DFlowPackage(sampleFlowGraph, {
        nodePositions: {
          node1: { x: 0, y: 0, z: 0 },
        },
      });
      const result = fromOpen3DFlowPackage(pkg);

      expect(result.graph.layers).toHaveLength(sampleFlowGraph.layers.length);
      expect(result.graph.nodes).toHaveLength(sampleFlowGraph.nodes.length);
      expect(result.nodePositions?.node1).toEqual({ x: 0, y: 0, z: 0 });
    });
  });
});
