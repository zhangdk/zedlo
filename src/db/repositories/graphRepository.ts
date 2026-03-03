/**
 * 图数据仓库
 * 提供 graphs 表和 graph_versions 表的 CRUD 操作。
 */
import type { Database, SqlValue } from 'sql.js';

/** 图数据记录 */
export interface GraphRecord {
  id: string;
  projectId: string;
  name: string;
  version: string;
  graphData: string;
  layoutData: string | null;
  manualOverrides: string | null;
  layerManualOverrides: string | null;
  cameraState: string | null;
  createdAt: number;
  updatedAt: number;
}

/** 图版本记录 */
export interface GraphVersion {
  id: number;
  graphId: string;
  versionNumber: number;
  graphData: string;
  layoutData: string | null;
  manualOverrides: string | null;
  layerManualOverrides: string | null;
  cameraState: string | null;
  description: string;
  createdAt: number;
}

/** 创建图的输入参数 */
export interface CreateGraphInput {
  projectId: string;
  name: string;
  graphData: string;
  layoutData?: string | null;
  manualOverrides?: string | null;
  layerManualOverrides?: string | null;
  cameraState?: string | null;
  version?: string;
}

/** 更新图的输入参数 */
export interface UpdateGraphInput {
  name?: string;
  graphData?: string;
  layoutData?: string | null;
  manualOverrides?: string | null;
  layerManualOverrides?: string | null;
  cameraState?: string | null;
  version?: string;
}

/** 保存版本的输入参数 */
export interface SaveVersionInput {
  graphId: string;
  graphData: string;
  layoutData?: string | null;
  manualOverrides?: string | null;
  layerManualOverrides?: string | null;
  cameraState?: string | null;
  description?: string;
}

/** 将数据库行映射为 GraphRecord 对象 */
function rowToGraphRecord(row: Record<string, SqlValue>): GraphRecord {
  return {
    id: row['id'] as string,
    projectId: row['project_id'] as string,
    name: row['name'] as string,
    version: row['version'] as string,
    graphData: row['graph_data'] as string,
    layoutData: row['layout_data'] as string | null,
    manualOverrides: row['manual_overrides'] as string | null,
    layerManualOverrides: (row['layer_manual_overrides'] as string | null) ?? null,
    cameraState: (row['camera_state'] as string | null) ?? null,
    createdAt: row['created_at'] as number,
    updatedAt: row['updated_at'] as number,
  };
}

/** 将数据库行映射为 GraphVersion 对象 */
function rowToGraphVersion(row: Record<string, SqlValue>): GraphVersion {
  return {
    id: row['id'] as number,
    graphId: row['graph_id'] as string,
    versionNumber: row['version_number'] as number,
    graphData: row['graph_data'] as string,
    layoutData: (row['layout_data'] as string | null) ?? null,
    manualOverrides: (row['manual_overrides'] as string | null) ?? null,
    layerManualOverrides: (row['layer_manual_overrides'] as string | null) ?? null,
    cameraState: (row['camera_state'] as string | null) ?? null,
    description: (row['description'] as string) ?? '',
    createdAt: row['created_at'] as number,
  };
}

/**
 * 创建新的图数据
 * 逻辑外键：验证 projectId 对应的项目存在
 * @returns 新创建的图记录
 */
export function createGraph(db: Database, input: CreateGraphInput): GraphRecord {
  // 逻辑外键验证：确保所属项目存在
  const projectCheck = db.exec('SELECT id FROM projects WHERE id = ?', [input.projectId]);
  if (projectCheck.length === 0 || projectCheck[0].values.length === 0) {
    throw new Error(`项目不存在: ${input.projectId}`);
  }

  const id = crypto.randomUUID();
  const now = Date.now();
  const version = input.version ?? '1.0.0';

  db.run(
    `INSERT INTO graphs (id, project_id, name, version, graph_data, layout_data, manual_overrides, layer_manual_overrides, camera_state, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.projectId,
      input.name,
      version,
      input.graphData,
      input.layoutData ?? null,
      input.manualOverrides ?? null,
      input.layerManualOverrides ?? null,
      input.cameraState ?? null,
      now,
      now,
    ],
  );

  return {
    id,
    projectId: input.projectId,
    name: input.name,
    version,
    graphData: input.graphData,
    layoutData: input.layoutData ?? null,
    manualOverrides: input.manualOverrides ?? null,
    layerManualOverrides: input.layerManualOverrides ?? null,
    cameraState: input.cameraState ?? null,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * 根据 ID 获取图数据
 * @returns 图记录，不存在时返回 null
 */
export function getGraph(db: Database, id: string): GraphRecord | null {
  const stmt = db.prepare('SELECT * FROM graphs WHERE id = ?');
  stmt.bind([id]);

  if (stmt.step()) {
    const row = stmt.getAsObject();
    stmt.free();
    return rowToGraphRecord(row);
  }

  stmt.free();
  return null;
}

/**
 * 列出某项目下的所有图，按创建时间倒序
 */
export function listGraphsByProject(db: Database, projectId: string): GraphRecord[] {
  const stmt = db.prepare('SELECT * FROM graphs WHERE project_id = ? ORDER BY created_at DESC');
  stmt.bind([projectId]);

  const records: GraphRecord[] = [];
  while (stmt.step()) {
    records.push(rowToGraphRecord(stmt.getAsObject()));
  }
  stmt.free();

  return records;
}

/**
 * 更新图数据
 * @returns 更新后的图记录，不存在时返回 null
 */
export function updateGraph(db: Database, id: string, input: UpdateGraphInput): GraphRecord | null {
  const existing = getGraph(db, id);
  if (existing === null) {
    return null;
  }

  const now = Date.now();
  const newName = input.name ?? existing.name;
  const newVersion = input.version ?? existing.version;
  const newGraphData = input.graphData ?? existing.graphData;
  const newLayoutData = input.layoutData !== undefined ? input.layoutData : existing.layoutData;
  const newManualOverrides =
    input.manualOverrides !== undefined ? input.manualOverrides : existing.manualOverrides;
  const newLayerManualOverrides =
    input.layerManualOverrides !== undefined
      ? input.layerManualOverrides
      : existing.layerManualOverrides;
  const newCameraState = input.cameraState !== undefined ? input.cameraState : existing.cameraState;

  db.run(
    `UPDATE graphs
     SET name = ?, version = ?, graph_data = ?, layout_data = ?, manual_overrides = ?, layer_manual_overrides = ?, camera_state = ?, updated_at = ?
     WHERE id = ?`,
    [
      newName,
      newVersion,
      newGraphData,
      newLayoutData,
      newManualOverrides,
      newLayerManualOverrides,
      newCameraState,
      now,
      id,
    ],
  );

  return {
    ...existing,
    name: newName,
    version: newVersion,
    graphData: newGraphData,
    layoutData: newLayoutData,
    manualOverrides: newManualOverrides,
    layerManualOverrides: newLayerManualOverrides,
    cameraState: newCameraState,
    updatedAt: now,
  };
}

/**
 * 保存图的版本快照
 * 逻辑外键：验证 graphId 对应的图存在
 * 自动递增版本号
 * @returns 新创建的版本记录
 */
export function saveVersion(db: Database, input: SaveVersionInput): GraphVersion {
  // 逻辑外键验证：确保所属图存在
  const graphCheck = db.exec('SELECT id FROM graphs WHERE id = ?', [input.graphId]);
  if (graphCheck.length === 0 || graphCheck[0].values.length === 0) {
    throw new Error(`图数据不存在: ${input.graphId}`);
  }

  const now = Date.now();

  // 查询当前最大版本号
  const maxResult = db.exec(
    'SELECT COALESCE(MAX(version_number), 0) as max_ver FROM graph_versions WHERE graph_id = ?',
    [input.graphId],
  );

  let nextVersion = 1;
  if (maxResult.length > 0 && maxResult[0].values.length > 0) {
    nextVersion = (maxResult[0].values[0][0] as number) + 1;
  }

  db.run(
    `INSERT INTO graph_versions (graph_id, version_number, graph_data, layout_data, manual_overrides, layer_manual_overrides, camera_state, description, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.graphId,
      nextVersion,
      input.graphData,
      input.layoutData ?? null,
      input.manualOverrides ?? null,
      input.layerManualOverrides ?? null,
      input.cameraState ?? null,
      input.description ?? '',
      now,
    ],
  );

  // 获取自增 ID
  const idResult = db.exec('SELECT last_insert_rowid() as id');
  const insertedId =
    idResult.length > 0 && idResult[0].values.length > 0 ? (idResult[0].values[0][0] as number) : 0;

  return {
    id: insertedId,
    graphId: input.graphId,
    versionNumber: nextVersion,
    graphData: input.graphData,
    layoutData: input.layoutData ?? null,
    manualOverrides: input.manualOverrides ?? null,
    layerManualOverrides: input.layerManualOverrides ?? null,
    cameraState: input.cameraState ?? null,
    description: input.description ?? '',
    createdAt: now,
  };
}

/**
 * 裁剪版本历史，只保留最近 N 个版本
 */
export function pruneVersions(db: Database, graphId: string, keep = 50): void {
  db.run(
    `DELETE FROM graph_versions
     WHERE graph_id = ? AND id NOT IN (
       SELECT id FROM graph_versions WHERE graph_id = ? ORDER BY version_number DESC LIMIT ?
     )`,
    [graphId, graphId, keep],
  );
}

/**
 * 列出某图的所有版本历史，按版本号倒序
 */
export function listVersions(db: Database, graphId: string): GraphVersion[] {
  const stmt = db.prepare(
    'SELECT * FROM graph_versions WHERE graph_id = ? ORDER BY version_number DESC',
  );
  stmt.bind([graphId]);

  const versions: GraphVersion[] = [];
  while (stmt.step()) {
    versions.push(rowToGraphVersion(stmt.getAsObject()));
  }
  stmt.free();

  return versions;
}
