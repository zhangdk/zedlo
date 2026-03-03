/**
 * persistenceService 单元测试
 *
 * 测试保存/加载/自动保存/导出等核心持久化流程。
 * mock 掉 db 模块，使用 sql.js 内存数据库。
 */
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import initSqlJs, { type Database } from 'sql.js';
import { SCHEMA_SQL } from '../../db/schema';
import { createProject } from '../../db/repositories/projectRepository';
import { createGraph, getGraph, listVersions } from '../../db/repositories/graphRepository';
import { createFlowStore } from '../../store/StoreContext';
import type { FlowStore } from '../../store';

// Mock db module to use in-memory database
let testDb: Database;

vi.mock('../../db', () => ({
  getDatabase: () => testDb,
  saveToStorage: vi.fn().mockResolvedValue(undefined),
}));

// Import after mock
const {
  saveCurrentGraph,
  saveManualVersion,
  loadGraph,
  configureAutoSave,
  autoSave,
  exportGraphJSON,
} = await import('../../services/persistenceService');

let store: FlowStore;
let projectId: string;

beforeEach(async () => {
  const SQL = await initSqlJs();
  testDb = new SQL.Database();
  testDb.run(SCHEMA_SQL);

  const project = createProject(testDb, { name: '测试项目' });
  projectId = project.id;

  store = createFlowStore();
  // 设置基础图数据到 store
  store.getState().loadGraph({
    version: '2.0.0',
    layers: [
      { id: 'L1', label: 'Frontend', zIndex: 0, color: '#10b981', opacity: 0.15 },
      { id: 'L2', label: 'Backend', zIndex: 1, color: '#f59e0b', opacity: 0.15 },
    ],
    nodes: [
      { id: 'N1', label: 'UI', layerId: 'L1', shape: 'box', color: '#4a90d9' },
      { id: 'N2', label: 'API', layerId: 'L2', shape: 'cylinder', color: '#4a90d9' },
    ],
    edges: [{ id: 'E1', source: 'N1', target: 'N2', label: 'HTTP' }],
  });

  // 设置布局
  store.getState().applyLayout({
    nodePositions: new Map([
      ['N1', { x: 0, y: 0, z: 0 }],
      ['N2', { x: 0, y: 5, z: 0 }],
    ]),
    layerPositions: new Map([
      ['L1', { x: 0, y: 0, z: 0 }],
      ['L2', { x: 0, y: 5, z: 0 }],
    ]),
  });

  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('persistenceService', () => {
  describe('saveCurrentGraph', () => {
    it('应保存新图并返回 ID', async () => {
      const graphId = await saveCurrentGraph(store, projectId, null, '新图');

      expect(graphId).toBeDefined();
      const record = getGraph(testDb, graphId);
      expect(record).not.toBeNull();
      expect(record!.name).toBe('新图');
    });

    it('保存的图数据应包含正确的 FlowGraph', async () => {
      const graphId = await saveCurrentGraph(store, projectId, null, '图');
      const record = getGraph(testDb, graphId);
      const graph = JSON.parse(record!.graphData);

      expect(graph.version).toBe('2.0.0');
      expect(graph.layers).toHaveLength(2);
      expect(graph.nodes).toHaveLength(2);
      expect(graph.edges).toHaveLength(1);
    });

    it('应保存布局数据', async () => {
      const graphId = await saveCurrentGraph(store, projectId, null, '图');
      const record = getGraph(testDb, graphId);

      expect(record!.layoutData).not.toBeNull();
      const layout = JSON.parse(record!.layoutData!);
      expect(layout.nodePositions).toHaveLength(2);
      expect(layout.layerPositions).toHaveLength(2);
    });

    it('应保存手动覆盖', async () => {
      store.getState().setNodePosition('N1', { x: 10, y: 0, z: 5 });

      const graphId = await saveCurrentGraph(store, projectId, null, '图');
      const record = getGraph(testDb, graphId);

      expect(record!.manualOverrides).not.toBeNull();
      const overrides = JSON.parse(record!.manualOverrides!);
      expect(overrides['N1']).toEqual({ x: 10, y: 0, z: 5 });
    });

    it('应保存相机状态', async () => {
      store.getState().setCameraPosition({ x: 20, y: 15, z: 20 });
      store.getState().setCameraTarget({ x: 5, y: 3, z: 0 });

      const graphId = await saveCurrentGraph(store, projectId, null, '图');
      const record = getGraph(testDb, graphId);

      expect(record!.cameraState).not.toBeNull();
      const camera = JSON.parse(record!.cameraState!);
      expect(camera.position).toEqual({ x: 20, y: 15, z: 20 });
      expect(camera.target).toEqual({ x: 5, y: 3, z: 0 });
    });

    it('已有 graphId 应更新而非新建', async () => {
      const graphId = await saveCurrentGraph(store, projectId, null, '原始');

      // 修改后保存
      store.getState().updateNode('N1', { label: '新标签' });
      await saveCurrentGraph(store, projectId, graphId, '更新');

      const record = getGraph(testDb, graphId);
      expect(record!.name).toBe('更新');
      const graph = JSON.parse(record!.graphData);
      expect(graph.nodes[0].label).toBe('新标签');
    });

    it('createVersion 选项应创建版本快照', async () => {
      const graphId = await saveCurrentGraph(store, projectId, null, '图', {
        createVersion: true,
        versionDescription: '初始版本',
      });

      const versions = listVersions(testDb, graphId);
      expect(versions).toHaveLength(1);
      expect(versions[0].description).toBe('初始版本');
    });

    it('不设 createVersion 时不应创建版本', async () => {
      const graphId = await saveCurrentGraph(store, projectId, null, '图');
      const versions = listVersions(testDb, graphId);
      expect(versions).toHaveLength(0);
    });
  });

  describe('saveManualVersion', () => {
    it('应创建版本快照', async () => {
      const graphId = await saveManualVersion(store, projectId, null, '图', '手动版本');
      const versions = listVersions(testDb, graphId);
      expect(versions).toHaveLength(1);
      expect(versions[0].description).toBe('手动版本');
    });
  });

  describe('loadGraph', () => {
    it('应恢复 FlowGraph 到 store', async () => {
      const graphId = await saveCurrentGraph(store, projectId, null, '图');

      // 创建新 store 加载
      const newStore = createFlowStore();
      await loadGraph(newStore, graphId);

      const state = newStore.getState();
      expect(state.layers).toHaveLength(2);
      expect(state.nodes).toHaveLength(2);
      expect(state.edges).toHaveLength(1);
    });

    it('应恢复布局位置', async () => {
      const graphId = await saveCurrentGraph(store, projectId, null, '图');

      const newStore = createFlowStore();
      await loadGraph(newStore, graphId);

      const state = newStore.getState();
      expect(state.nodePositions.size).toBe(2);
      expect(state.layerPositions.size).toBe(2);
      expect(state.nodePositions.get('N1')).toEqual({ x: 0, y: 0, z: 0 });
    });

    it('应恢复手动覆盖', async () => {
      store.getState().setNodePosition('N1', { x: 10, y: 0, z: 5 });
      const graphId = await saveCurrentGraph(store, projectId, null, '图');

      const newStore = createFlowStore();
      await loadGraph(newStore, graphId);

      const state = newStore.getState();
      expect(state.manualOverrides.get('N1')).toEqual({ x: 10, y: 0, z: 5 });
    });

    it('应恢复相机状态', async () => {
      store.getState().setCameraPosition({ x: 20, y: 15, z: 20 });
      const graphId = await saveCurrentGraph(store, projectId, null, '图');

      const newStore = createFlowStore();
      await loadGraph(newStore, graphId);

      const state = newStore.getState();
      expect(state.cameraPosition).toEqual({ x: 20, y: 15, z: 20 });
    });

    it('无布局数据时应自动计算层次布局', async () => {
      // 直接在 DB 创建一个没有 layout_data 的图
      const graph = createGraph(testDb, {
        projectId,
        name: '无布局图',
        graphData: JSON.stringify({
          version: '2.0.0',
          layers: [{ id: 'L1', label: 'L', zIndex: 0, color: '#fff', opacity: 0.15 }],
          nodes: [{ id: 'N1', label: 'N', layerId: 'L1', shape: 'box', color: '#fff' }],
          edges: [],
        }),
      });

      const newStore = createFlowStore();
      await loadGraph(newStore, graph.id);

      // 应有自动计算的位置
      expect(newStore.getState().nodePositions.size).toBeGreaterThan(0);
    });

    it('不存在的图应抛出错误', async () => {
      await expect(loadGraph(store, 'non-existent')).rejects.toThrow('图数据不存在');
    });

    it('应处理旧版数据的运行时迁移（顶层样式字段）', async () => {
      // 创建包含旧版格式的图数据
      const oldFormatGraph = JSON.stringify({
        version: '1.0.0',
        layers: [{ id: 'L1', label: 'L', zIndex: 0, color: '#fff', opacity: 0.15 }],
        nodes: [
          {
            id: 'N1',
            label: 'N',
            layerId: 'L1',
            shape: 'box',
            color: '#fff',
            opacity: 0.5,
            emissive: '#ff0000',
          },
        ],
        edges: [],
      });

      const graph = createGraph(testDb, {
        projectId,
        name: '旧版图',
        graphData: oldFormatGraph,
      });

      const newStore = createFlowStore();
      await loadGraph(newStore, graph.id);

      const node = newStore.getState().nodes[0];
      // 旧版字段应被迁移到 style bag
      expect(node.style).toBeDefined();
      expect(node.style!.opacity).toBe(0.5);
      expect(node.style!.emissive).toBe('#ff0000');
    });
  });

  describe('autoSave', () => {
    it('未配置时应不报错（仅 warn）', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const freshStore = createFlowStore();
      autoSave(freshStore);
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('未配置保存目标'));
      warnSpy.mockRestore();
    });

    it('应在 2 秒后触发保存', async () => {
      const graphId = await saveCurrentGraph(store, projectId, null, '图');
      configureAutoSave(store, projectId, graphId, '图');

      // 修改数据
      store.getState().updateNode('N1', { label: '自动保存测试' });

      // 触发 autoSave
      autoSave(store);

      // 2 秒前不应保存
      vi.advanceTimersByTime(1000);
      let record = getGraph(testDb, graphId);
      let graph = JSON.parse(record!.graphData);
      expect(graph.nodes[0].label).toBe('UI'); // 还是旧数据

      // 2 秒后应保存
      vi.advanceTimersByTime(1500);
      // 等待 async saveCurrentGraph 完成
      await vi.runAllTimersAsync();

      record = getGraph(testDb, graphId);
      graph = JSON.parse(record!.graphData);
      expect(graph.nodes[0].label).toBe('自动保存测试');
    });

    it('应防抖——连续调用只执行最后一次', async () => {
      const graphId = await saveCurrentGraph(store, projectId, null, '图');
      configureAutoSave(store, projectId, graphId, '图');

      store.getState().updateNode('N1', { label: '第一次' });
      autoSave(store);

      vi.advanceTimersByTime(1000);

      store.getState().updateNode('N1', { label: '第二次' });
      autoSave(store);

      vi.advanceTimersByTime(1000);

      store.getState().updateNode('N1', { label: '第三次' });
      autoSave(store);

      // 等最后一次保存完成
      await vi.advanceTimersByTimeAsync(2500);

      const record = getGraph(testDb, graphId);
      const graph = JSON.parse(record!.graphData);
      expect(graph.nodes[0].label).toBe('第三次');
    });
  });

  describe('exportGraphJSON', () => {
    it('应导出完整的 Open3DFlow Package JSON', async () => {
      store.getState().setNodePosition('N1', { x: 10, y: 0, z: 5 });
      const graphId = await saveCurrentGraph(store, projectId, null, '导出测试');

      const json = exportGraphJSON(graphId);
      const exported = JSON.parse(json);

      expect(exported.format).toBe('open3dflow-package');
      expect(exported.schemaVersion).toBe('1.0.0');
      expect(exported.document).toBeDefined();
      expect(exported.document.format).toBe('open3dflow-core');
      expect(exported.document.document).toBeDefined();
      expect(exported.document.document.nodes).toHaveLength(2);
      expect(exported.document.scene).toBeDefined();
      expect(exported.document.scene.nodeTransforms).toBeDefined();
      expect(exported.document.scene.nodeTransforms['N1']).toBeDefined();
    });

    it('不存在的图应抛出错误', () => {
      expect(() => exportGraphJSON('non-existent')).toThrow('图数据不存在');
    });
  });
});
