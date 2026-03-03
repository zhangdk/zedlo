/**
 * projectRepository 单元测试
 *
 * 使用 sql.js 内存数据库直接测试 CRUD 操作。
 */
import { describe, it, expect, beforeEach } from 'vitest';
import initSqlJs, { type Database } from 'sql.js';
import { SCHEMA_SQL } from '../../db/schema';
import {
  createProject,
  getProject,
  listProjects,
  updateProject,
  deleteProject,
} from '../../db/repositories/projectRepository';

let db: Database;

beforeEach(async () => {
  const SQL = await initSqlJs();
  db = new SQL.Database();
  db.run(SCHEMA_SQL);
});

describe('projectRepository', () => {
  describe('createProject', () => {
    it('应创建项目并返回正确结构', () => {
      const project = createProject(db, { name: '测试项目' });

      expect(project.id).toBeDefined();
      expect(project.name).toBe('测试项目');
      expect(project.description).toBe('');
      expect(project.createdAt).toBeGreaterThan(0);
      expect(project.updatedAt).toBeGreaterThan(0);
    });

    it('应支持可选的 description', () => {
      const project = createProject(db, { name: '项目', description: '描述文本' });
      expect(project.description).toBe('描述文本');
    });

    it('生成唯一 ID', () => {
      const p1 = createProject(db, { name: 'A' });
      const p2 = createProject(db, { name: 'B' });
      expect(p1.id).not.toBe(p2.id);
    });
  });

  describe('getProject', () => {
    it('应返回已创建的项目', () => {
      const created = createProject(db, { name: '查找测试' });
      const found = getProject(db, created.id);

      expect(found).not.toBeNull();
      expect(found!.id).toBe(created.id);
      expect(found!.name).toBe('查找测试');
    });

    it('不存在的 ID 应返回 null', () => {
      expect(getProject(db, 'non-existent-id')).toBeNull();
    });
  });

  describe('listProjects', () => {
    it('空数据库应返回空数组', () => {
      expect(listProjects(db)).toEqual([]);
    });

    it('应返回所有项目，按创建时间倒序', () => {
      createProject(db, { name: '第一个' });
      createProject(db, { name: '第二个' });
      createProject(db, { name: '第三个' });

      const list = listProjects(db);
      expect(list).toHaveLength(3);
      // 最新的在前面
      expect(list[0].name).toBe('第三个');
    });
  });

  describe('updateProject', () => {
    it('应更新项目名称', () => {
      const project = createProject(db, { name: '原始名称' });
      const updated = updateProject(db, project.id, { name: '新名称' });

      expect(updated).not.toBeNull();
      expect(updated!.name).toBe('新名称');
      expect(updated!.updatedAt).toBeGreaterThanOrEqual(project.updatedAt);
    });

    it('应更新描述', () => {
      const project = createProject(db, { name: 'P', description: '旧' });
      const updated = updateProject(db, project.id, { description: '新' });

      expect(updated!.description).toBe('新');
    });

    it('部分更新不应影响未指定字段', () => {
      const project = createProject(db, { name: '名称', description: '描述' });
      const updated = updateProject(db, project.id, { name: '新名称' });

      expect(updated!.name).toBe('新名称');
      expect(updated!.description).toBe('描述');
    });

    it('不存在的 ID 应返回 null', () => {
      expect(updateProject(db, 'non-existent', { name: 'x' })).toBeNull();
    });
  });

  describe('deleteProject', () => {
    it('应删除项目', () => {
      const project = createProject(db, { name: '待删除' });
      const result = deleteProject(db, project.id);

      expect(result).toBe(true);
      expect(getProject(db, project.id)).toBeNull();
    });

    it('不存在的 ID 应返回 false', () => {
      expect(deleteProject(db, 'non-existent')).toBe(false);
    });

    it('应级联删除关联的图和版本', async () => {
      const project = createProject(db, { name: '级联测试' });

      // 创建关联的图
      const { createGraph, saveVersion } = await import('../../db/repositories/graphRepository');
      const graph = createGraph(db, {
        projectId: project.id,
        name: '图1',
        graphData: '{}',
      });

      // 创建版本
      saveVersion(db, { graphId: graph.id, graphData: '{}' });

      // 删除项目
      deleteProject(db, project.id);

      // 验证图和版本也被删除
      const graphs = db.exec('SELECT * FROM graphs WHERE project_id = ?', [project.id]);
      expect(graphs.length === 0 || graphs[0].values.length === 0).toBe(true);

      const versions = db.exec('SELECT * FROM graph_versions WHERE graph_id = ?', [graph.id]);
      expect(versions.length === 0 || versions[0].values.length === 0).toBe(true);
    });
  });
});
