/**
 * sql.js 类型声明
 * sql.js 不自带 TypeScript 定义，这里只声明项目实际使用的 API 子集。
 */
declare module 'sql.js' {
  /** exec() 返回的查询结果 */
  export interface QueryExecResult {
    columns: string[];
    values: SqlValue[][];
  }

  /** SQL 绑定参数的合法值类型 */
  export type SqlValue = string | number | Uint8Array | null;

  /** 绑定参数：数组形式或具名形式 */
  export type BindParams = SqlValue[] | Record<string, SqlValue>;

  /** 预编译语句 */
  export interface Statement {
    bind(params?: BindParams): boolean;
    step(): boolean;
    getAsObject(params?: BindParams): Record<string, SqlValue>;
    get(params?: BindParams): SqlValue[];
    run(params?: BindParams): void;
    free(): boolean;
    reset(): void;
  }

  /** 数据库实例 */
  export interface Database {
    run(sql: string, params?: BindParams): Database;
    exec(sql: string, params?: BindParams): QueryExecResult[];
    prepare(sql: string, params?: BindParams): Statement;
    export(): Uint8Array;
    close(): void;
  }

  /** initSqlJs 的配置 */
  export interface SqlJsConfig {
    locateFile?: (filename: string) => string;
  }

  /** initSqlJs 返回的静态对象 */
  export interface SqlJsStatic {
    Database: new (data?: ArrayLike<number> | Buffer | null) => Database;
  }

  /** 默认导出：初始化函数 */
  export default function initSqlJs(config?: SqlJsConfig): Promise<SqlJsStatic>;
}
