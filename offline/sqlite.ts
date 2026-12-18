/**
 * better-sqlite3 的浏览器替身（基于 sql.js）。
 *
 * 离线包里只有一个数据库文件：把 bank.db 的题库表与用户表合到同一库里
 * （构建时不需要额外处理，运行时把 SQL 里的 `bank.` 前缀去掉即可），
 * 这样原有的跨库 JOIN 语句能原样执行。
 *
 * 持久化策略：写操作记成日志增量存 IndexedDB，避免每答一题就导出 37MB。
 */
import type { Database as SqlJsDatabase, SqlJsStatic } from 'sql.js'
import { getFile, setFile, existsSync } from './fs'

let SQL: SqlJsStatic | null = null

export function initSqlite(mod: SqlJsStatic): void {
  SQL = mod
}

export function isSqliteReady(): boolean {
  return Boolean(SQL)
}

export interface WriteEntry {
  sql: string
  params: unknown[]
}

let writeSink: ((entry: WriteEntry) => void) | null = null

/** 注册写操作日志的接收方（由 entry.ts 接到 IndexedDB） */
export function setWriteSink(sink: (entry: WriteEntry) => void): void {
  writeSink = sink
}

const WRITE_RE = /^\s*(insert|update|delete|replace|create|alter|drop|vacuum)\b/i

function isWrite(sql: string): boolean {
  return WRITE_RE.test(sql)
}

/** 把 SQL 里的跨库前缀去掉，并忽略 ATTACH / DETACH */
function rewrite(sql: string): string {
  return sql.replace(/\bbank\./g, '').replace(/\bmain\./g, '')
}

function shouldSkip(sql: string): boolean {
  return /^\s*(attach|detach)\b/i.test(sql)
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function bindParams(stmt: { bind: (v: unknown) => boolean }, params: unknown[]): void {
  if (params.length === 0) return
  if (params.length === 1 && isPlainObject(params[0])) {
    const named: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(params[0])) named[`:${k}`] = v
    stmt.bind(named)
    return
  }
  stmt.bind(
    params.map((p) => {
      if (p === undefined) return null
      if (typeof p === 'boolean') return p ? 1 : 0
      return p
    }) as never
  )
}

export interface RunResult {
  changes: number
  lastInsertRowid: number
}

class Statement {
  constructor(
    private readonly db: SqlJsDatabase,
    private readonly sql: string
  ) {}

  all(...params: unknown[]): Record<string, unknown>[] {
    const prepared = this.db.prepare(rewrite(this.sql))
    try {
      bindParams(prepared, params)
      const rows: Record<string, unknown>[] = []
      while (prepared.step()) rows.push(prepared.getAsObject() as Record<string, unknown>)
      return rows
    } finally {
      prepared.free()
    }
  }

  get(...params: unknown[]): Record<string, unknown> | undefined {
    return this.all(...params)[0]
  }

  run(...params: unknown[]): RunResult {
    this.db.run(rewrite(this.sql), params.length ? (params as never) : undefined)
    const idRow = this.db.prepare('SELECT last_insert_rowid() AS id')
    let lastInsertRowid = 0
    try {
      if (idRow.step()) lastInsertRowid = Number((idRow.getAsObject() as { id: number }).id ?? 0)
    } finally {
      idRow.free()
    }
    if (writeSink && isWrite(this.sql)) writeSink({ sql: this.sql, params })
    return { changes: this.db.getRowsModified(), lastInsertRowid }
  }
}

export default class Database {
  private readonly db: SqlJsDatabase
  /** 事务嵌套深度（better-sqlite3 内部也是这么记的） */
  private txDepth = 0

  constructor(private readonly file: string) {
    if (!SQL) throw new Error('SQLite 尚未初始化')
    const bytes = getFile(file)
    this.db = new SQL.Database(bytes)
    this.db.run('PRAGMA foreign_keys = ON')
  }

  prepare(sql: string): Statement {
    return new Statement(this.db, sql)
  }

  exec(sql: string): this {
    if (shouldSkip(sql)) return this
    this.db.exec(rewrite(sql))
    if (writeSink && isWrite(sql)) writeSink({ sql, params: [] })
    return this
  }

  pragma(statement: string): this {
    // sql.js 是内存库，WAL / journal 之类没意义，直接忽略
    if (/journal_mode|wal|synchronous|locking_mode/i.test(statement)) return this
    try {
      this.db.exec(`PRAGMA ${statement}`)
    } catch {
      /* 单参数 pragma 可能没有结果，忽略 */
    }
    return this
  }

  transaction<T extends (...args: never[]) => unknown>(fn: T): T {
    const db = this.db
    const run = (...args: unknown[]): unknown => {
      const depth = this.txDepth
      const savepoint = `sp_${depth}`
      this.txDepth = depth + 1
      db.run(depth === 0 ? 'BEGIN' : `SAVEPOINT ${savepoint}`)
      try {
        const result = fn(...(args as never[]))
        db.run(depth === 0 ? 'COMMIT' : `RELEASE ${savepoint}`)
        return result
      } catch (error) {
        try {
          db.run(depth === 0 ? 'ROLLBACK' : `ROLLBACK TO ${savepoint}`)
        } catch {
          /* 事务已经被 sql.js 自己回滚掉了，忽略 */
        }
        throw error
      } finally {
        this.txDepth = depth
      }
    }
    return run as unknown as T
  }

  close(): void {
    this.db.close()
  }

  /** 当前库的完整快照（用于压缩日志、写回 IndexedDB） */
  snapshot(): Uint8Array {
    return this.db.export()
  }

  /** 让虚拟文件系统里的文件内容与内存库一致（供二次打开同一文件时读到最新数据） */
  syncToFile(): void {
    if (existsSync(this.file)) setFile(this.file, this.snapshot())
  }

  raw(): SqlJsDatabase {
    return this.db
  }
}
