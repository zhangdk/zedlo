/**
 * 数据库 Schema 定义
 * 包含建表语句和版本号，用于数据库初始化与迁移。
 */

/** 当前数据库版本，后续迁移时递增 */
export const DB_VERSION = 3;

/** 完整的 DDL 建表语句（V2，新数据库使用） */
export const SCHEMA_SQL = `
-- 项目表：一个项目包含多个图
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- 图数据表：存储 FlowGraph 及其布局信息
CREATE TABLE IF NOT EXISTS graphs (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  name TEXT NOT NULL,
  version TEXT NOT NULL DEFAULT '1.0.0',
  graph_data TEXT NOT NULL,
  layout_data TEXT,
  manual_overrides TEXT,
  layer_manual_overrides TEXT,
  camera_state TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- 图版本历史表：每次保存自动记录版本
CREATE TABLE IF NOT EXISTS graph_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  graph_id TEXT NOT NULL,
  version_number INTEGER NOT NULL,
  graph_data TEXT NOT NULL,
  layout_data TEXT,
  manual_overrides TEXT,
  layer_manual_overrides TEXT,
  camera_state TEXT,
  description TEXT DEFAULT '',
  created_at INTEGER NOT NULL
);

-- 全局设置表：键值对存储
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- 索引：按项目查询图
CREATE INDEX IF NOT EXISTS idx_graphs_project_id ON graphs(project_id);

-- 索引：按图查询版本历史
CREATE INDEX IF NOT EXISTS idx_graph_versions_graph_id ON graph_versions(graph_id);

-- 索引：按创建时间排序项目
CREATE INDEX IF NOT EXISTS idx_projects_created_at ON projects(created_at);

-- 索引：按创建时间排序图
CREATE INDEX IF NOT EXISTS idx_graphs_created_at ON graphs(created_at);

-- 索引：按创建时间排序版本
CREATE INDEX IF NOT EXISTS idx_graph_versions_created_at ON graph_versions(created_at);
`;

/** V1 → V2 迁移 SQL：给已有表添加新列 */
export const MIGRATION_V1_TO_V2 = `
ALTER TABLE graphs ADD COLUMN camera_state TEXT;
ALTER TABLE graph_versions ADD COLUMN layout_data TEXT;
ALTER TABLE graph_versions ADD COLUMN manual_overrides TEXT;
ALTER TABLE graph_versions ADD COLUMN camera_state TEXT;
`;

/** V2 → V3 迁移 SQL：添加层手动覆盖列 */
export const MIGRATION_V2_TO_V3 = `
ALTER TABLE graphs ADD COLUMN layer_manual_overrides TEXT;
ALTER TABLE graph_versions ADD COLUMN layer_manual_overrides TEXT;
`;
