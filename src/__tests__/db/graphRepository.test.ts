/**
 * graphRepository 单元测试
 *
 * 使用 sql.js 内存数据库直接测试图数据 CRUD + 版本管理。
 */
import { describe, it, expect, beforeEach } from 'vitest';
import initSqlJs, { type Database } from 'sql.js';
import { SCHEMA_SQL } from '../../db/schema';
import { createProject } from '../../db/repositories/projectRepository';
import {
  createGraph,
  getGraph,
  listGraphsByProject,
  updateGraph,
  saveVersion,
  pruneVersions,
  listVersions,
} from '../../db/repositories/graphRepository';

let db: Database;
let projectId: string;

const SAMPLE_GRAPH_DATA = JSON.stringify({
  version: '2.0.0',
  layers: [{ id: 'L1', label: 'Layer 1', zIndex: 0, color: '#fff', opacity: 0.15 }],
  nodes: [{ id: 'N1', label: 'Node 1', layerId: 'L1', shape: 'box', color: '#fff' }],
  edges: [],
});

beforeEach(async () => {
  const SQL = await initSqlJs();
  db = new SQL.Database();
  db.run(SCHEMA_SQL);
  // 创建一个项目用于测试
  const project = createProject(db, { name: '测试项目' });
  projectId = project.id;
});

describe('graphRepository', () => {
  describe('createGraph', () => {
    it('应创建图记录并返回正确结构', () => {
      const graph = createGraph(db, {
        projectId,
        name: '测试图',
        graphData: SAMPLE_GRAPH_DATA,
      });

      expect(graph.id).toBeDefined();
      expect(graph.projectId).toBe(projectId);
      expect(graph.name).toBe('测试图');
      expect(graph.graphData).toBe(SAMPLE_GRAPH_DATA);
      expect(graph.version).toBe('1.0.0');
      expect(graph.layoutData).toBeNull();
      expect(graph.manualOverrides).toBeNull();
      expect(graph.cameraState).toBeNull();
    });

    it('应支持可选的 layout/overrides/camera 数据', () => {
      const layoutData = JSON.stringify({ nodePositions: [], layerPositions: [] });
      const overrides = JSON.stringify({ N1: { x: 1, y: 2, z: 3 } });
      const camera = JSON.stringify({ position: { x: 0, y: 0, z: 10 }, target: { x: 0, y: 0, z: 0 }, fov: 50 });

      const graph = createGraph(db, {
        projectId,
        name: '完整图',
        graphData: SAMPLE_GRAPH_DATA,
        layoutData,
        manualOverrides: overrides,
        cameraState: camera,
        version: '2.0.0',
      });

      expect(graph.layoutData).toBe(layoutData);
      expect(graph.manualOverrides).toBe(overrides);
      expect(graph.cameraState).toBe(camera);
      expect(graph.version).toBe('2.0.0');
    });

    it('不存在的项目应抛出错误（逻辑外键验证）', () => {
      expect(() =>
        createGraph(db, {
          projectId: 'non-existent-project',
          name: '图',
          graphData: '{}',
        }),
      ).toThrow('项目不存在');
    });
  });

  describe('getGraph', () => {
    it('应返回已创建的图', () => {
      const created = createGraph(db, { projectId, name: '图1', graphData: SAMPLE_GRAPH_DATA });
      const found = getGraph(db, created.id);

      expect(found).not.toBeNull();
      expect(found!.id).toBe(created.id);
      expect(found!.name).toBe('图1');
    });

    it('不存在的 ID 应返回 null', () => {
      expect(getGraph(db, 'non-existent')).toBeNull();
    });
  });

  describe('listGraphsByProject', () => {
    it('空项目应返回空数组', () => {
      expect(listGraphsByProject(db, projectId)).toEqual([]);
    });

    it('应返回项目下的所有图，按创建时间倒序', () => {
      createGraph(db, { projectId, name: '图A', graphData: '{}' });
      createGraph(db, { projectId, name: '图B', graphData: '{}' });

      const list = listGraphsByProject(db, projectId);
      expect(list).toHaveLength(2);
      expect(list[0].name).toBe('图B');
    });

    it('不应返回其他项目的图', () => {
      const otherProject = createProject(db, { name: '其他项目' });
      createGraph(db, { projectId, name: '本项目图', graphData: '{}' });
      createGraph(db, { projectId: otherProject.id, name: '其他项目图', graphData: '{}' });

      const list = listGraphsByProject(db, projectId);
      expect(list).toHaveLength(1);
      expect(list[0].name).toBe('本项目图');
    });
  });

  describe('updateGraph', () => {
    it('应更新图名称和数据', () => {
      const graph = createGraph(db, { projectId, name: '原始', graphData: '{}' });
      const updated = updateGraph(db, graph.id, { name: '新名', graphData: '{"updated":true}' });

      expect(updated).not.toBeNull();
      expect(updated!.name).toBe('新名');
      expect(updated!.graphData).toBe('{"updated":true}');
    });

    it('部分更新不应影响未指定字段', () => {
      const graph = createGraph(db, {
        projectId,
        name: '图',
        graphData: SAMPLE_GRAPH_DATA,
        layoutData: '{"saved":"layout"}',
      });

      const updated = updateGraph(db, graph.id, { name: '新名' });
      expect(updated!.name).toBe('新名');
      expect(updated!.layoutData).toBe('{"saved":"layout"}');
      expect(updated!.graphData).toBe(SAMPLE_GRAPH_DATA);
    });

    it('应支持更新 layerManualOverrides 和 cameraState', () => {
      const graph = createGraph(db, { projectId, name: '图', graphData: '{}' });
      const updated = updateGraph(db, graph.id, {
        layerManualOverrides: '{"L1":{"x":0,"y":5,"z":0}}',
        cameraState: '{"position":{"x":1,"y":2,"z":3},"target":{"x":0,"y":0,"z":0},"fov":60}',
      });

      expect(updated!.layerManualOverrides).toBe('{"L1":{"x":0,"y":5,"z":0}}');
      expect(updated!.cameraState).toContain('"fov":60');
    });

    it('应允许设置字段为 null', () => {
      const graph = createGraph(db, {
        projectId,
        name: '图',
        graphData: '{}',
        layoutData: '{"data":"saved"}',
      });

      const updated = updateGraph(db, graph.id, { layoutData: null });
      expect(updated!.layoutData).toBeNull();
    });

    it('不存在的 ID 应返回 null', () => {
      expect(updateGraph(db, 'non-existent', { name: 'x' })).toBeNull();
    });
  });

  describe('saveVersion', () => {
    it('应创建版本快照', () => {
      const graph = createGraph(db, { projectId, name: '图', graphData: SAMPLE_GRAPH_DATA });
      const version = saveVersion(db, { graphId: graph.id, graphData: SAMPLE_GRAPH_DATA });

      expect(version.id).toBeGreaterThan(0);
      expect(version.graphId).toBe(graph.id);
      expect(version.versionNumber).toBe(1);
      expect(version.graphData).toBe(SAMPLE_GRAPH_DATA);
    });

    it('版本号应自动递增', () => {
      const graph = createGraph(db, { projectId, name: '图', graphData: '{}' });

      const v1 = saveVersion(db, { graphId: graph.id, graphData: '{"v":1}' });
      const v2 = saveVersion(db, { graphId: graph.id, graphData: '{"v":2}' });
      const v3 = saveVersion(db, { graphId: graph.id, graphData: '{"v":3}' });

      expect(v1.versionNumber).toBe(1);
      expect(v2.versionNumber).toBe(2);
      expect(v3.versionNumber).toBe(3);
    });

    it('应保存完整附属数据', () => {
      const graph = createGraph(db, { projectId, name: '图', graphData: '{}' });
      const version = saveVersion(db, {
        graphId: graph.id,
        graphData: '{}',
        layoutData: '{"layout":"data"}',
        manualOverrides: '{"overrides":"data"}',
        layerManualOverrides: '{"layer":"data"}',
        cameraState: '{"camera":"state"}',
        description: '版本描述',
      });

      expect(version.layoutData).toBe('{"layout":"data"}');
      expect(version.manualOverrides).toBe('{"overrides":"data"}');
      expect(version.layerManualOverrides).toBe('{"layer":"data"}');
      expect(version.cameraState).toBe('{"camera":"state"}');
      expect(version.description).toBe('版本描述');
    });

    it('不存在的图应抛出错误', () => {
      expect(() =>
        saveVersion(db, { graphId: 'non-existent', graphData: '{}' }),
      ).toThrow('图数据不存在');
    });
  });

  describe('pruneVersions', () => {
    it('应只保留指定数量的最新版本', () => {
      const graph = createGraph(db, { projectId, name: '图', graphData: '{}' });

      // 创建 5 个版本
      for (let i = 0; i < 5; i++) {
        saveVersion(db, { graphId: graph.id, graphData: `{"v":${i}}` });
      }

      // 只保留 3 个
      pruneVersions(db, graph.id, 3);

      const versions = listVersions(db, graph.id);
      expect(versions).toHaveLength(3);
      // 保留的是最新的 3 个（版本号 3, 4, 5）
      expect(versions[0].versionNumber).toBe(5);
      expect(versions[2].versionNumber).toBe(3);
    });

    it('版本数不足时不应删除', () => {
      const graph = createGraph(db, { projectId, name: '图', graphData: '{}' });
      saveVersion(db, { graphId: graph.id, graphData: '{}' });
      saveVersion(db, { graphId: graph.id, graphData: '{}' });

      pruneVersions(db, graph.id, 10);

      const versions = listVersions(db, graph.id);
      expect(versions).toHaveLength(2);
    });
  });

  describe('listVersions', () => {
    it('无版本时应返回空数组', () => {
      const graph = createGraph(db, { projectId, name: '图', graphData: '{}' });
      expect(listVersions(db, graph.id)).toEqual([]);
    });

    it('应按版本号倒序返回', () => {
      const graph = createGraph(db, { projectId, name: '图', graphData: '{}' });
      saveVersion(db, { graphId: graph.id, graphData: '{"v":1}' });
      saveVersion(db, { graphId: graph.id, graphData: '{"v":2}' });

      const versions = listVersions(db, graph.id);
      expect(versions).toHaveLength(2);
      expect(versions[0].versionNumber).toBe(2);
      expect(versions[1].versionNumber).toBe(1);
    });
  });
});
