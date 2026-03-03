-- ============================================================================
-- SpaceFlow 数据库 Schema
-- 数据库引擎: SQLite (通过 sql.js WASM 在浏览器端运行)
-- 版本: 1.0.0
-- ============================================================================

-- 启用 WAL 模式提升并发读取性能
PRAGMA journal_mode = WAL;

-- 注意：不使用物理外键（PRAGMA foreign_keys = OFF）
-- 所有表间关联通过代码逻辑（逻辑外键）实现，级联删除在事务中手动处理

-- ============================================================================
-- 项目表
-- 顶层实体，一个项目可以包含多个图
-- ============================================================================
CREATE TABLE IF NOT EXISTS projects (
  id          TEXT    PRIMARY KEY,                -- UUID 格式的唯一标识
  name        TEXT    NOT NULL,                   -- 项目名称
  description TEXT    DEFAULT '',                 -- 项目描述
  created_at  INTEGER NOT NULL,                   -- 创建时间（Unix 时间戳，毫秒）
  updated_at  INTEGER NOT NULL                    -- 最后更新时间（Unix 时间戳，毫秒）
);

-- ============================================================================
-- 图数据表
-- 存储图的当前状态，包括图数据（FlowGraph JSON）、布局数据和手动覆盖
-- ============================================================================
CREATE TABLE IF NOT EXISTS graphs (
  id               TEXT    PRIMARY KEY,           -- UUID 格式的唯一标识
  project_id       TEXT    NOT NULL,              -- 所属项目 ID
  name             TEXT    NOT NULL,              -- 图名称
  version          TEXT    NOT NULL DEFAULT '1.0.0', -- FlowGraph 数据格式版本
  graph_data       TEXT    NOT NULL,              -- JSON: FlowGraph（layers + nodes + edges）
  layout_data      TEXT,                          -- JSON: LayoutResult（序列化后的 nodePositions + layerPositions）
  manual_overrides TEXT,                          -- JSON: Record<nodeId, Vec3>（手动位置覆盖）
  created_at       INTEGER NOT NULL,              -- 创建时间（Unix 时间戳，毫秒）
  updated_at       INTEGER NOT NULL               -- 最后更新时间（Unix 时间戳，毫秒）
  -- 逻辑外键：project_id → projects(id)，代码中验证并级联删除
);

-- ============================================================================
-- 图版本历史表
-- 存储图的历史版本快照，支持版本回溯
-- 每次保存时创建一个新版本，version_number 递增
-- ============================================================================
CREATE TABLE IF NOT EXISTS graph_versions (
  id             INTEGER PRIMARY KEY AUTOINCREMENT, -- 自增主键
  graph_id       TEXT    NOT NULL,                  -- 所属图 ID
  version_number INTEGER NOT NULL,                  -- 版本序号（同一图内递增）
  graph_data     TEXT    NOT NULL,                  -- 该版本的 FlowGraph JSON 快照
  description    TEXT    DEFAULT '',                -- 版本说明（如 "添加了缓存层"）
  created_at     INTEGER NOT NULL                   -- 版本创建时间（Unix 时间戳，毫秒）
  -- 逻辑外键：graph_id → graphs(id)，代码中验证并级联删除
);

-- ============================================================================
-- 用户配置表
-- 键值对形式存储全局配置项
-- 复杂值使用 JSON 格式存储
-- ============================================================================
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,                         -- 配置键名（如 'theme', 'language'）
  value TEXT NOT NULL                             -- 配置值（简单值直接存储，复杂值用 JSON）
);

-- ============================================================================
-- 索引
-- ============================================================================

-- graphs: 按项目查询图列表
CREATE INDEX IF NOT EXISTS idx_graphs_project_id
  ON graphs(project_id);

-- graphs: 按更新时间排序（用于"最近编辑"列表）
CREATE INDEX IF NOT EXISTS idx_graphs_updated_at
  ON graphs(updated_at);

-- graph_versions: 按图 ID 查询版本历史（按版本号排序）
CREATE INDEX IF NOT EXISTS idx_graph_versions_graph_id
  ON graph_versions(graph_id, version_number);

-- graph_versions: 按创建时间查询（用于全局版本时间线）
CREATE INDEX IF NOT EXISTS idx_graph_versions_created_at
  ON graph_versions(created_at);

-- graph_versions: 同一图的版本号唯一
CREATE UNIQUE INDEX IF NOT EXISTS idx_graph_versions_unique
  ON graph_versions(graph_id, version_number);

-- ============================================================================
-- 触发器
-- ============================================================================

-- 当 graphs 表被更新时，自动设置 updated_at 为当前时间
-- 注意：strftime('%s', 'now') 返回秒级时间戳，乘以 1000 转为毫秒
CREATE TRIGGER IF NOT EXISTS trg_graphs_updated_at
AFTER UPDATE ON graphs
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at  -- 避免无限递归：仅在调用方未主动更新 updated_at 时触发
BEGIN
  UPDATE graphs
  SET updated_at = (CAST(strftime('%s', 'now') AS INTEGER) * 1000)
  WHERE id = NEW.id;
END;

-- 当 graphs 表被更新时，同步更新所属项目的 updated_at
CREATE TRIGGER IF NOT EXISTS trg_projects_updated_at_on_graph_update
AFTER UPDATE ON graphs
FOR EACH ROW
BEGIN
  UPDATE projects
  SET updated_at = (CAST(strftime('%s', 'now') AS INTEGER) * 1000)
  WHERE id = NEW.project_id;
END;

-- 当新增图时，同步更新所属项目的 updated_at
CREATE TRIGGER IF NOT EXISTS trg_projects_updated_at_on_graph_insert
AFTER INSERT ON graphs
FOR EACH ROW
BEGIN
  UPDATE projects
  SET updated_at = (CAST(strftime('%s', 'now') AS INTEGER) * 1000)
  WHERE id = NEW.project_id;
END;

-- 当删除图时，同步更新所属项目的 updated_at
CREATE TRIGGER IF NOT EXISTS trg_projects_updated_at_on_graph_delete
AFTER DELETE ON graphs
FOR EACH ROW
BEGIN
  UPDATE projects
  SET updated_at = (CAST(strftime('%s', 'now') AS INTEGER) * 1000)
  WHERE id = OLD.project_id;
END;

-- ============================================================================
-- 默认数据
-- 插入默认配置项
-- ============================================================================

INSERT OR IGNORE INTO settings (key, value) VALUES ('theme', '"dark"');
INSERT OR IGNORE INTO settings (key, value) VALUES ('language', '"en"');
INSERT OR IGNORE INTO settings (key, value) VALUES ('default_layout', '"precomputed"');
INSERT OR IGNORE INTO settings (key, value) VALUES ('auto_save_interval', '30000');
INSERT OR IGNORE INTO settings (key, value) VALUES ('camera_defaults', '{"position":{"x":12,"y":8,"z":12},"target":{"x":0,"y":5,"z":0},"fov":50}');
