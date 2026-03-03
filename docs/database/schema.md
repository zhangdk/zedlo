# SQLite Schema 文档

## 概述

Zedlo 使用 **sql.js**（SQLite 的 WASM 编译版本）在浏览器端实现数据持久化，无需后端服务。数据库文件存储在浏览器的 IndexedDB 或 localStorage 中。

### 技术栈

- **sql.js v1.14.0** — SQLite 3 编译为 WebAssembly
- **存储方式** — 内存中运行 SQLite，定期将二进制数据导出保存到浏览器存储
- **无需服务端** — 完全客户端运行

---

## 表关系图

```
┌──────────────┐
│   projects   │
│──────────────│
│ id (PK)      │──────┐
│ name         │      │
│ description  │      │ 1:N
│ created_at   │      │
│ updated_at   │      │
└──────────────┘      │
                      │
               ┌──────┴───────┐
               │    graphs    │
               │──────────────│
               │ id (PK)      │──────┐
               │ project_id   │      │
               │ name         │      │
               │ version      │      │ 1:N
               │ graph_data   │      │
               │ layout_data  │      │
               │ manual_overrides│   │
               │ created_at   │      │
               │ updated_at   │      │
               └──────────────┘      │
                                     │
                         ┌───────────┴──────────┐
                         │   graph_versions     │
                         │──────────────────────│
                         │ id (PK, AUTO)        │
                         │ graph_id             │
                         │ version_number       │
                         │ graph_data           │
                         │ description          │
                         │ created_at           │
                         └──────────────────────┘

               ┌──────────────┐
               │   settings   │  （独立表，无外键关系）
               │──────────────│
               │ key (PK)     │
               │ value        │
               └──────────────┘
```

---

## 表结构详解

### projects — 项目表

存储顶层项目信息。一个项目可以包含多个图（graphs）。

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `TEXT` | `PRIMARY KEY` | 项目唯一标识，建议使用 UUID |
| `name` | `TEXT` | `NOT NULL` | 项目名称 |
| `description` | `TEXT` | `DEFAULT ''` | 项目描述 |
| `created_at` | `INTEGER` | `NOT NULL` | 创建时间，Unix 时间戳（毫秒） |
| `updated_at` | `INTEGER` | `NOT NULL` | 最后更新时间，Unix 时间戳（毫秒） |

### graphs — 图数据表

存储图的当前状态。每个图属于一个项目。

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `TEXT` | `PRIMARY KEY` | 图唯一标识，建议使用 UUID |
| `project_id` | `TEXT` | `NOT NULL` | 所属项目 ID（逻辑外键 → projects.id，代码中验证） |
| `name` | `TEXT` | `NOT NULL` | 图名称 |
| `version` | `TEXT` | `NOT NULL DEFAULT '1.0.0'` | FlowGraph 数据格式版本 |
| `graph_data` | `TEXT` | `NOT NULL` | JSON 格式的 FlowGraph 数据 |
| `layout_data` | `TEXT` | 可空 | JSON 格式的 LayoutResult（序列化后） |
| `manual_overrides` | `TEXT` | 可空 | JSON 格式的手动位置覆盖 `Record<nodeId, Vec3>` |
| `created_at` | `INTEGER` | `NOT NULL` | 创建时间 |
| `updated_at` | `INTEGER` | `NOT NULL` | 最后更新时间 |

**逻辑外键关系：**
- `project_id` 关联 `projects(id)`，由代码逻辑验证存在性，删除项目时在事务中级联删除

**`graph_data` 字段格式：**

```json
{
  "version": "1.0.0",
  "layers": [
    { "id": "frontend", "label": "Frontend", "zIndex": 0, "color": "#6366f1", "opacity": 0.15 }
  ],
  "nodes": [
    { "id": "web-app", "label": "Web App", "layerId": "frontend", "shape": "box", "color": "#818cf8" }
  ],
  "edges": [
    { "id": "e1", "source": "web-app", "target": "api-gateway", "label": "HTTPS", "color": "#818cf8" }
  ]
}
```

**`layout_data` 字段格式：**

由于 `Map` 不能直接 JSON 序列化，存储时需要转换为普通对象：

```json
{
  "nodePositions": {
    "web-app": { "x": -4, "y": 10, "z": -1 },
    "api-gateway": { "x": 0, "y": 5, "z": -1 }
  },
  "layerPositions": {
    "frontend": { "x": 0, "y": 10, "z": 0 },
    "services": { "x": 0, "y": 5, "z": 0 }
  }
}
```

**`manual_overrides` 字段格式：**

```json
{
  "web-app": { "x": -3.5, "y": 10, "z": -0.5 }
}
```

### graph_versions — 图版本历史

存储图的历史版本快照，支持版本回溯。

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | 自增主键 |
| `graph_id` | `TEXT` | `NOT NULL` | 所属图 ID（逻辑外键 → graphs.id，代码中验证） |
| `version_number` | `INTEGER` | `NOT NULL` | 版本序号（递增） |
| `graph_data` | `TEXT` | `NOT NULL` | 该版本的 FlowGraph JSON 快照 |
| `description` | `TEXT` | `DEFAULT ''` | 版本说明 |
| `created_at` | `INTEGER` | `NOT NULL` | 版本创建时间 |

**逻辑外键关系：**
- `graph_id` 关联 `graphs(id)`，由代码逻辑验证存在性，删除图时在事务中级联删除

**唯一约束：**
- `(graph_id, version_number)` 联合唯一，确保同一图的版本号不重复

### settings — 用户配置表

键值对形式存储全局配置。

| 列名 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `key` | `TEXT` | `PRIMARY KEY` | 配置键名 |
| `value` | `TEXT` | `NOT NULL` | 配置值（JSON 格式存储复杂值） |

**常用 key 示例：**

| key | value 示例 | 说明 |
|-----|-----------|------|
| `theme` | `"dark"` | 主题 |
| `language` | `"zh"` | 界面语言 |
| `default_layout` | `"precomputed"` | 默认布局算法 |
| `camera_defaults` | `{"position":{"x":12,"y":8,"z":12},"fov":50}` | 默认相机参数 |
| `auto_save_interval` | `"30000"` | 自动保存间隔（毫秒） |

---

## 索引

```sql
-- graphs 表：按项目查询
CREATE INDEX idx_graphs_project_id ON graphs(project_id);

-- graphs 表：按更新时间排序
CREATE INDEX idx_graphs_updated_at ON graphs(updated_at);

-- graph_versions 表：按图查询并按版本排序
CREATE INDEX idx_graph_versions_graph_id ON graph_versions(graph_id, version_number);

-- graph_versions 表：按时间查询
CREATE INDEX idx_graph_versions_created_at ON graph_versions(created_at);
```

---

## 触发器

### 自动更新 `updated_at`

当 graphs 表的数据被修改时，自动更新 `updated_at` 字段：

```sql
CREATE TRIGGER trg_graphs_updated_at
AFTER UPDATE ON graphs
FOR EACH ROW
BEGIN
  UPDATE graphs SET updated_at = (strftime('%s', 'now') * 1000)
  WHERE id = NEW.id;
END;
```

### 同步更新项目 `updated_at`

当项目下的图被修改时，同步更新项目的 `updated_at`：

```sql
CREATE TRIGGER trg_projects_updated_at
AFTER UPDATE ON graphs
FOR EACH ROW
BEGIN
  UPDATE projects SET updated_at = (strftime('%s', 'now') * 1000)
  WHERE id = NEW.project_id;
END;
```

---

## 查询示例

### 获取项目列表（按更新时间倒序）

```sql
SELECT id, name, description, created_at, updated_at
FROM projects
ORDER BY updated_at DESC;
```

### 获取项目下的所有图

```sql
SELECT id, name, version, updated_at
FROM graphs
WHERE project_id = ?
ORDER BY updated_at DESC;
```

### 加载图的完整数据（含布局和手动覆盖）

```sql
SELECT graph_data, layout_data, manual_overrides
FROM graphs
WHERE id = ?;
```

### 保存图数据

```sql
UPDATE graphs
SET graph_data = ?,
    layout_data = ?,
    manual_overrides = ?,
    updated_at = ?
WHERE id = ?;
```

### 创建版本快照

```sql
INSERT INTO graph_versions (graph_id, version_number, graph_data, description, created_at)
VALUES (
  ?,
  (SELECT COALESCE(MAX(version_number), 0) + 1 FROM graph_versions WHERE graph_id = ?),
  ?,
  ?,
  ?
);
```

### 获取图的版本历史

```sql
SELECT id, version_number, description, created_at
FROM graph_versions
WHERE graph_id = ?
ORDER BY version_number DESC;
```

### 回滚到指定版本

```sql
UPDATE graphs
SET graph_data = (
  SELECT graph_data
  FROM graph_versions
  WHERE graph_id = ? AND version_number = ?
),
updated_at = ?
WHERE id = ?;
```

### 读写用户配置

```sql
-- 读取
SELECT value FROM settings WHERE key = ?;

-- 写入（存在则更新，不存在则插入）
INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?);
```

### 统计项目下的图数量

```sql
SELECT p.id, p.name, COUNT(g.id) as graph_count
FROM projects p
LEFT JOIN graphs g ON g.project_id = p.id
GROUP BY p.id;
```

---

## 序列化与反序列化

### FlowGraph 存储

FlowGraph 可以直接 `JSON.stringify()` 存入 `graph_data` 字段。

### LayoutResult 存储

`LayoutResult` 包含 `Map` 类型，需要手动转换：

```typescript
// 序列化（存储前）
function serializeLayoutResult(result: LayoutResult): string {
  return JSON.stringify({
    nodePositions: Object.fromEntries(result.nodePositions),
    layerPositions: Object.fromEntries(result.layerPositions),
  });
}

// 反序列化（读取后）
function deserializeLayoutResult(json: string): LayoutResult {
  const data = JSON.parse(json);
  return {
    nodePositions: new Map(Object.entries(data.nodePositions)),
    layerPositions: new Map(Object.entries(data.layerPositions)),
  };
}
```

### 数据库文件导出

sql.js 支持将整个数据库导出为 `Uint8Array`，可保存到 IndexedDB：

```typescript
const data: Uint8Array = db.export();
// 保存到 IndexedDB ...

// 从 IndexedDB 恢复
const db = new SQL.Database(data);
```
