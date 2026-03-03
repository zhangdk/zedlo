/**
 * 项目仓库
 * 提供 projects 表的 CRUD 操作。
 */
import type { Database, SqlValue } from 'sql.js';

/** 项目数据结构 */
export interface Project {
  id: string;
  name: string;
  description: string;
  createdAt: number;
  updatedAt: number;
}

/** 创建项目的输入参数 */
export interface CreateProjectInput {
  name: string;
  description?: string;
}

/** 更新项目的输入参数 */
export interface UpdateProjectInput {
  name?: string;
  description?: string;
}

/** 将数据库行映射为 Project 对象 */
function rowToProject(row: Record<string, SqlValue>): Project {
  return {
    id: row['id'] as string,
    name: row['name'] as string,
    description: (row['description'] as string) ?? '',
    createdAt: row['created_at'] as number,
    updatedAt: row['updated_at'] as number,
  };
}

/**
 * 创建新项目
 * @returns 新创建的项目
 */
export function createProject(db: Database, input: CreateProjectInput): Project {
  const id = crypto.randomUUID();
  const now = Date.now();

  db.run(
    'INSERT INTO projects (id, name, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    [id, input.name, input.description ?? '', now, now],
  );

  return {
    id,
    name: input.name,
    description: input.description ?? '',
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * 根据 ID 获取项目
 * @returns 项目对象，不存在时返回 null
 */
export function getProject(db: Database, id: string): Project | null {
  const stmt = db.prepare('SELECT * FROM projects WHERE id = ?');
  stmt.bind([id]);

  if (stmt.step()) {
    const row = stmt.getAsObject();
    stmt.free();
    return rowToProject(row);
  }

  stmt.free();
  return null;
}

/**
 * 获取所有项目列表，按创建时间倒序
 */
export function listProjects(db: Database): Project[] {
  const results = db.exec('SELECT * FROM projects ORDER BY created_at DESC');

  if (results.length === 0 || results[0].values.length === 0) {
    return [];
  }

  const { columns, values } = results[0];
  return values.map((row) => {
    const obj: Record<string, SqlValue> = {};
    columns.forEach((col, i) => {
      obj[col] = row[i];
    });
    return rowToProject(obj);
  });
}

/**
 * 更新项目信息
 * @returns 更新后的项目，不存在时返回 null
 */
export function updateProject(db: Database, id: string, input: UpdateProjectInput): Project | null {
  const existing = getProject(db, id);
  if (existing === null) {
    return null;
  }

  const now = Date.now();
  const newName = input.name ?? existing.name;
  const newDescription = input.description ?? existing.description;

  db.run('UPDATE projects SET name = ?, description = ?, updated_at = ? WHERE id = ?', [
    newName,
    newDescription,
    now,
    id,
  ]);

  return {
    ...existing,
    name: newName,
    description: newDescription,
    updatedAt: now,
  };
}

/**
 * 删除项目（事务内逻辑级联删除关联的图和版本数据）
 * 删除顺序：graph_versions → graphs → projects
 * @returns 是否删除成功
 */
export function deleteProject(db: Database, id: string): boolean {
  const existing = getProject(db, id);
  if (existing === null) {
    return false;
  }

  try {
    db.run('BEGIN TRANSACTION');
    // 先删除该项目下所有图的版本历史
    db.run(
      'DELETE FROM graph_versions WHERE graph_id IN (SELECT id FROM graphs WHERE project_id = ?)',
      [id],
    );
    // 再删除该项目下所有图
    db.run('DELETE FROM graphs WHERE project_id = ?', [id]);
    // 最后删除项目本身
    db.run('DELETE FROM projects WHERE id = ?', [id]);
    db.run('COMMIT');
    return true;
  } catch (err) {
    db.run('ROLLBACK');
    throw err;
  }
}
