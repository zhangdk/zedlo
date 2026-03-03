/**
 * 数据库 Schema 和迁移测试
 *
 * 验证 schema 建表、版本迁移 V1→V2→V3 的正确性。
 */
import { describe, it, expect } from 'vitest';
import initSqlJs, { type Database } from 'sql.js';
import { DB_VERSION, SCHEMA_SQL, MIGRATION_V1_TO_V2, MIGRATION_V2_TO_V3 } from '../../db/schema';

/** 获取表的列名列表 */
function getTableColumns(db: Database, table: string): string[] {
  const result = db.exec(`PRAGMA table_info(${table})`);
  if (result.length === 0) return [];
  return result[0].values.map((row) => row[1] as string);
}

/** 创建 V1 schema（没有 camera_state, layer_manual_overrides 列） */
function createV1Schema(db: Database): void {
  db.run(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS graphs (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      name TEXT NOT NULL,
      version TEXT NOT NULL DEFAULT '1.0.0',
      graph_data TEXT NOT NULL,
      layout_data TEXT,
      manual_overrides TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS graph_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      graph_id TEXT NOT NULL,
      version_number INTEGER NOT NULL,
      graph_data TEXT NOT NULL,
      description TEXT DEFAULT '',
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
  db.run("INSERT INTO settings (key, value) VALUES ('db_version', '1')");
}

describe('数据库 Schema', () => {
  it('DB_VERSION 应为 3', () => {
    expect(DB_VERSION).toBe(3);
  });

  describe('完整 Schema（新数据库）', () => {
    it('应成功建表', async () => {
      const SQL = await initSqlJs();
      const db = new SQL.Database();
      db.run(SCHEMA_SQL);

      // 验证所有表存在
      const tables = db.exec(
        "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name",
      );
      const tableNames = tables[0].values.map((r) => r[0] as string);
      expect(tableNames).toContain('projects');
      expect(tableNames).toContain('graphs');
      expect(tableNames).toContain('graph_versions');
      expect(tableNames).toContain('settings');
    });

    it('graphs 表应包含所有列', async () => {
      const SQL = await initSqlJs();
      const db = new SQL.Database();
      db.run(SCHEMA_SQL);

      const columns = getTableColumns(db, 'graphs');
      expect(columns).toContain('id');
      expect(columns).toContain('project_id');
      expect(columns).toContain('graph_data');
      expect(columns).toContain('layout_data');
      expect(columns).toContain('manual_overrides');
      expect(columns).toContain('layer_manual_overrides');
      expect(columns).toContain('camera_state');
    });

    it('graph_versions 表应包含所有列', async () => {
      const SQL = await initSqlJs();
      const db = new SQL.Database();
      db.run(SCHEMA_SQL);

      const columns = getTableColumns(db, 'graph_versions');
      expect(columns).toContain('layout_data');
      expect(columns).toContain('manual_overrides');
      expect(columns).toContain('layer_manual_overrides');
      expect(columns).toContain('camera_state');
    });

    it('应创建索引', async () => {
      const SQL = await initSqlJs();
      const db = new SQL.Database();
      db.run(SCHEMA_SQL);

      const indexes = db.exec(
        "SELECT name FROM sqlite_master WHERE type='index' AND name LIKE 'idx_%'",
      );
      const indexNames = indexes[0].values.map((r) => r[0] as string);
      expect(indexNames).toContain('idx_graphs_project_id');
      expect(indexNames).toContain('idx_graph_versions_graph_id');
      expect(indexNames).toContain('idx_projects_created_at');
    });
  });

  describe('迁移 V1 → V2', () => {
    it('应添加 camera_state 和版本附属列', async () => {
      const SQL = await initSqlJs();
      const db = new SQL.Database();
      createV1Schema(db);

      // V1 不应有 camera_state
      let columns = getTableColumns(db, 'graphs');
      expect(columns).not.toContain('camera_state');

      // 执行迁移
      for (const line of MIGRATION_V1_TO_V2.split('\n')) {
        const trimmed = line.trim();
        if (trimmed.length > 0) db.run(trimmed);
      }

      // V2 应有 camera_state
      columns = getTableColumns(db, 'graphs');
      expect(columns).toContain('camera_state');

      // graph_versions 也应有新列
      const versionColumns = getTableColumns(db, 'graph_versions');
      expect(versionColumns).toContain('layout_data');
      expect(versionColumns).toContain('manual_overrides');
      expect(versionColumns).toContain('camera_state');
    });
  });

  describe('迁移 V2 → V3', () => {
    it('应添加 layer_manual_overrides 列', async () => {
      const SQL = await initSqlJs();
      const db = new SQL.Database();
      createV1Schema(db);

      // 先迁移到 V2
      for (const line of MIGRATION_V1_TO_V2.split('\n')) {
        const trimmed = line.trim();
        if (trimmed.length > 0) db.run(trimmed);
      }

      // V2 不应有 layer_manual_overrides
      let columns = getTableColumns(db, 'graphs');
      expect(columns).not.toContain('layer_manual_overrides');

      // 迁移到 V3
      for (const line of MIGRATION_V2_TO_V3.split('\n')) {
        const trimmed = line.trim();
        if (trimmed.length > 0) db.run(trimmed);
      }

      // V3 应有 layer_manual_overrides
      columns = getTableColumns(db, 'graphs');
      expect(columns).toContain('layer_manual_overrides');

      const versionColumns = getTableColumns(db, 'graph_versions');
      expect(versionColumns).toContain('layer_manual_overrides');
    });
  });

  describe('完整迁移链 V1 → V3', () => {
    it('应保留已有数据', async () => {
      const SQL = await initSqlJs();
      const db = new SQL.Database();
      createV1Schema(db);

      // 在 V1 schema 下插入数据
      const now = Date.now();
      db.run('INSERT INTO projects (id, name, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [
        'p1', '测试项目', '', now, now,
      ]);
      db.run(
        'INSERT INTO graphs (id, project_id, name, version, graph_data, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        ['g1', 'p1', '图1', '1.0.0', '{"nodes":[]}', now, now],
      );

      // 执行全部迁移
      for (const line of MIGRATION_V1_TO_V2.split('\n')) {
        const trimmed = line.trim();
        if (trimmed.length > 0) db.run(trimmed);
      }
      for (const line of MIGRATION_V2_TO_V3.split('\n')) {
        const trimmed = line.trim();
        if (trimmed.length > 0) db.run(trimmed);
      }

      // 验证原有数据完整
      const result = db.exec('SELECT name, graph_data FROM graphs WHERE id = ?', ['g1']);
      expect(result[0].values[0][0]).toBe('图1');
      expect(result[0].values[0][1]).toBe('{"nodes":[]}');

      // 新列应为 null
      const fullResult = db.exec('SELECT camera_state, layer_manual_overrides FROM graphs WHERE id = ?', ['g1']);
      expect(fullResult[0].values[0][0]).toBeNull();
      expect(fullResult[0].values[0][1]).toBeNull();
    });
  });
});
