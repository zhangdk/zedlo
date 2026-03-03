/**
 * 数据库初始化模块
 *
 * 使用 sql.js（SQLite 编译为 WASM）在浏览器端运行 SQL 数据库，
 * 底层通过 IndexedDB 持久化 SQLite 二进制文件。
 */
import initSqlJs from 'sql.js';
import type { Database } from 'sql.js';
import { DB_VERSION, SCHEMA_SQL, MIGRATION_V1_TO_V2, MIGRATION_V2_TO_V3 } from './schema';

// ─── IndexedDB 常量 ────────────────────────────────────────────
const IDB_NAME = 'zedlo-db';
const IDB_STORE = 'database';
const IDB_KEY = 'main';

/** 旧版 IndexedDB 名称（用于一次性迁移） */
const OLD_IDB_NAME = 'spaceflow-db';

// ─── 单例 ──────────────────────────────────────────────────────
let db: Database | null = null;

// ─── IndexedDB 工具函数 ────────────────────────────────────────

/** 打开 IndexedDB 数据库连接 */
function openIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(IDB_NAME, 1);
    request.onupgradeneeded = () => {
      const idb = request.result;
      if (!idb.objectStoreNames.contains(IDB_STORE)) {
        idb.createObjectStore(IDB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** 从 IndexedDB 读取 SQLite 二进制数据 */
async function loadFromIDB(): Promise<Uint8Array | null> {
  const idb = await openIDB();
  return new Promise((resolve, reject) => {
    const tx = idb.transaction(IDB_STORE, 'readonly');
    const store = tx.objectStore(IDB_STORE);
    const request = store.get(IDB_KEY);
    request.onsuccess = () => {
      idb.close();
      const result = request.result as Uint8Array | undefined;
      resolve(result ?? null);
    };
    request.onerror = () => {
      idb.close();
      reject(request.error);
    };
  });
}

/** 将 SQLite 二进制数据写入 IndexedDB */
async function saveToIDB(data: Uint8Array): Promise<void> {
  const idb = await openIDB();
  return new Promise((resolve, reject) => {
    const tx = idb.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    const request = store.put(data, IDB_KEY);
    request.onsuccess = () => {
      idb.close();
      resolve();
    };
    request.onerror = () => {
      idb.close();
      reject(request.error);
    };
  });
}

// ─── 旧名称 IndexedDB 迁移 ──────────────────────────────────────

/** 一次性从旧版 spaceflow-db 迁移数据到 zedlo-db */
async function migrateFromOldIDB(): Promise<Uint8Array | null> {
  try {
    const idb = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(OLD_IDB_NAME, 1);
      request.onupgradeneeded = () => {
        // 旧库不存在，关闭并删除刚创建的空库
        request.result.close();
        indexedDB.deleteDatabase(OLD_IDB_NAME);
        reject(new Error('old db does not exist'));
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const data = await new Promise<Uint8Array | null>((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const request = store.get(IDB_KEY);
      request.onsuccess = () => {
        idb.close();
        resolve((request.result as Uint8Array | undefined) ?? null);
      };
      request.onerror = () => {
        idb.close();
        reject(request.error);
      };
    });
    if (data) {
      // 保存到新库并删除旧库
      await saveToIDB(data);
      indexedDB.deleteDatabase(OLD_IDB_NAME);
    }
    return data;
  } catch {
    return null;
  }
}

// ─── 迁移 ───────────────────────────────────────────────────────

/** 按版本递增执行迁移 SQL */
function runMigrations(database: Database, fromVersion: number): void {
  if (fromVersion < 2) {
    // 逐条执行 ALTER TABLE（sql.js 不支持多条 ALTER 在一个 run 中）
    for (const line of MIGRATION_V1_TO_V2.split('\n')) {
      const trimmed = line.trim();
      if (trimmed.length > 0) {
        database.run(trimmed);
      }
    }
  }
  if (fromVersion < 3) {
    for (const line of MIGRATION_V2_TO_V3.split('\n')) {
      const trimmed = line.trim();
      if (trimmed.length > 0) {
        database.run(trimmed);
      }
    }
  }
  // 未来版本在此追加：if (fromVersion < 4) { ... }
}

// ─── 公共 API ──────────────────────────────────────────────────

/**
 * 初始化数据库
 * 1. 加载 sql.js WASM
 * 2. 尝试从 IndexedDB 恢复已有数据库
 * 3. 如果是新数据库则执行 schema 建表
 * 4. 写入版本号到 settings 表
 */
export async function initDatabase(): Promise<Database> {
  if (db !== null) {
    return db;
  }

  // 加载 sql.js WASM 运行时
  const SQL = await initSqlJs({
    locateFile: () => '/sql-wasm.wasm',
  });

  // 尝试从 IndexedDB 恢复（包含旧名称迁移）
  let savedData = await loadFromIDB();
  if (savedData === null) {
    savedData = await migrateFromOldIDB();
  }

  if (savedData !== null) {
    db = new SQL.Database(savedData);
  } else {
    db = new SQL.Database();
  }

  // 检查是否需要初始化 schema
  // 使用 try-catch 处理新数据库（settings 表不存在的情况）
  let versionResult: ReturnType<Database['exec']> = [];
  try {
    versionResult = db.exec("SELECT value FROM settings WHERE key = 'db_version'");
  } catch {
    // 新数据库，settings 表不存在，versionResult 保持为空数组
  }

  if (versionResult.length === 0 || versionResult[0].values.length === 0) {
    // 新数据库或尚未初始化：执行完整 schema
    db.run(SCHEMA_SQL);
    db.run("INSERT OR REPLACE INTO settings (key, value) VALUES ('db_version', ?)", [
      String(DB_VERSION),
    ]);
    await saveToIDB(db.export());
  } else {
    // 已有数据库：检查是否需要迁移
    const currentVersion = Number(versionResult[0].values[0][0]);
    if (currentVersion < DB_VERSION) {
      runMigrations(db, currentVersion);
      db.run("INSERT OR REPLACE INTO settings (key, value) VALUES ('db_version', ?)", [
        String(DB_VERSION),
      ]);
      await saveToIDB(db.export());
    }
  }

  return db;
}

/**
 * 获取数据库实例
 * 如果数据库尚未初始化则抛出错误
 */
export function getDatabase(): Database {
  if (db === null) {
    throw new Error('数据库尚未初始化，请先调用 initDatabase()');
  }
  return db;
}

/**
 * 将当前数据库状态持久化到 IndexedDB
 * 每次写操作后应调用此函数
 */
export async function saveToStorage(): Promise<void> {
  if (db === null) {
    throw new Error('数据库尚未初始化，无法保存');
  }
  const data = db.export();
  await saveToIDB(data);
}
