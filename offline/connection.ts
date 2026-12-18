/**
 * 离线版的数据库初始化（替代 electron/db/connection.ts）。
 *
 * 桌面版是「用户库 + 题库库 ATTACH」两文件；浏览器里 sql.js 无法 ATTACH 外部文件，
 * 所以离线包在构建时就把题库文件当作唯一库文件，题库表和用户表同库共存。
 * 相应地 offline/sqlite.ts 会去掉 SQL 里的 bank. / main. 前缀。
 */
import Database from 'better-sqlite3'
import { existsSync } from 'node:fs'
import { BANK_SCHEMA, USER_SCHEMA } from '../electron/db/schema'

const DB_PATH = '/data/study-platform.db'
let db: Database.Database | null = null

export function getDb(): Database.Database {
  if (!db) {
    throw new Error('数据库尚未初始化')
  }
  return db
}

export function getUserDbPath(): string {
  return DB_PATH
}

export function getBankPath(): string {
  return DB_PATH
}

export function initDb(): Database.Database {
  // 首次启动时 DB_PATH 由 entry.ts 从题库文件复制过来，这里只负责建表与校验
  if (existsSync(DB_PATH) === false) {
    throw new Error('题库文件未准备好')
  }
  db = new Database(DB_PATH)
  db.pragma('foreign_keys = OFF')
  db.exec(USER_SCHEMA)
  db.exec(BANK_SCHEMA)
  db.pragma('foreign_keys = ON')
  return db
}

export function isFreshDatabase(): boolean {
  return !existsSync(DB_PATH)
}

export function closeDb(): void {
  if (db) {
    db.close()
    db = null
  }
}
