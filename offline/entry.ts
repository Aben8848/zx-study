/**
 * 离线包入口：在浏览器里把后端跑起来。
 *
 * 启动顺序：sql.js 就绪 → 灌入题库 → 恢复用户数据（IndexedDB 快照 + 增量日志）
 * → 初始化数据库 → 注册全部 IPC 通道 → 暴露 window.__zxInvoke 给前端。
 *
 * 持久化：写操作按条记录（增量日志），攒够或空闲时导出一份完整快照压缩日志，
 * 避免每答一题就序列化 37MB。
 */
import initSqlJs from 'sql.js'
import { initSqlite, setWriteSink, type WriteEntry } from './sqlite'
import { setFile, existsSync, getFile } from './fs'
import { registerIpcHandlers } from '../electron/ipc'
import { initDb } from './connection'
import { handlers } from './electron'

const BANK_ASSET = '/assets/bank.db'
const USER_PATH = '/data/study-platform.db'
const DB_NAME = 'zx-study-offline'
const STORE = 'kv'
const LOG_LIMIT = 400

interface PersistState {
  snapshot?: Uint8Array
  log: WriteEntry[]
}

let pendingLog: WriteEntry[] = []
let flushTimer: number | null = null
let compacting = false

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function readState(): Promise<PersistState | null> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const get = tx.objectStore(STORE).get('state')
    get.onsuccess = () => resolve((get.result as PersistState) ?? null)
    get.onerror = () => reject(get.error)
  })
}

async function writeState(state: PersistState): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(state, 'state')
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

function scheduleFlush(): void {
  if (flushTimer !== null) return
  flushTimer = window.setTimeout(() => {
    flushTimer = null
    void flush()
  }, 600)
}

async function flush(): Promise<void> {
  if (pendingLog.length === 0 && !compacting) return
  const batch = pendingLog
  pendingLog = []
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    const store = tx.objectStore(STORE)
    const get = store.get('state')
    get.onsuccess = () => {
      const state = (get.result as PersistState) ?? { log: [] }
      state.log = [...(state.log ?? []), ...batch]
      store.put(state, 'state')
    }
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  if (batch.length > LOG_LIMIT) await compact()
}

/** 导出一份完整快照并清空日志 */
async function compact(): Promise<void> {
  if (compacting) return
  compacting = true
  try {
    const { getDb } = await import('./connection')
    const db = getDb() as unknown as { snapshot: () => Uint8Array }
    const snapshot = db.snapshot()
    setFile(USER_PATH, snapshot)
    await writeState({ snapshot, log: [] })
  } finally {
    compacting = false
  }
}

async function boot(): Promise<void> {
  // 直接给 wasm 字节：页面里的 process 让 emscripten 走 Node 分支，读路径会落到内存文件系统
  const sqlWasm = await fetch('/assets/sql-wasm.wasm')
  if (!sqlWasm.ok) throw new Error('数据库引擎文件缺失')
  const SQL = await initSqlJs({
    wasmBinary: new Uint8Array(await sqlWasm.arrayBuffer()),
    locateFile: () => '/assets/sql-wasm.wasm'
  })
  initSqlite(SQL)

  // 数据库：有本地快照就用快照，否则用随包的题库文件打底（题库表 + 用户表同库）
  const state = await readState()
  if (state?.snapshot) {
    setFile(USER_PATH, state.snapshot)
  } else {
    const response = await fetch(BANK_ASSET)
    if (!response.ok) throw new Error('题库文件缺失')
    setFile(USER_PATH, new Uint8Array(await response.arrayBuffer()))
  }

  initDb()

  // 重放未压缩的写日志
  if (state?.log?.length) {
    const { getDb } = await import('./connection')
    const db = getDb() as unknown as {
      prepare: (sql: string) => { run: (...params: unknown[]) => unknown }
      exec: (sql: string) => unknown
    }
    for (const entry of state.log) {
      try {
        if (entry.params.length) db.prepare(entry.sql).run(...entry.params)
        else db.exec(entry.sql)
      } catch (error) {
        console.warn('[offline] 日志重放失败', entry.sql.slice(0, 80), error)
      }
    }
  }

  registerIpcHandlers()
  overridePrintChannels()

  setWriteSink((entry) => {
    pendingLog.push(entry)
    if (pendingLog.length >= LOG_LIMIT) void flush()
    else scheduleFlush()
  })

  window.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flush()
  })
}

function overridePrintChannels(): void {
  const message = '离线 App 里不能直接打印，请在电脑上的网页版导出 PDF'
  for (const channel of [
    'print:save',
    'print:preview',
    'print:preview-pdf',
    'print:save-job',
    'print:print',
    'print:batch'
  ]) {
    handlers.set(channel, async () => ({ code: 500, message }))
  }
}

export interface InvokeResult {
  code: number
  message: string
  data?: unknown
}

export async function invoke(channel: string, payload: unknown): Promise<InvokeResult> {
  const handler = handlers.get(channel)
  if (!handler) return { code: 404, message: `通道 ${channel} 未注册` }
  try {
    // ipc.ts 里的 handler 已经把结果包成 { code, message, data }，这里直接透传
    return (await handler({}, payload ?? {})) as InvokeResult
  } catch (error) {
    const message = error instanceof Error ? error.message : '操作失败'
    if (error instanceof Error) console.error('[offline] invoke 失败：', error)
    return { code: 500, message }
  }
}

const ready = boot()

/** 页面一加载就挂上派发器，调用方不必等初始化完成（invoke 内部会等） */
const bootState: { ok: boolean; error?: string } = { ok: false }
const api = {
  isOffline: true,
  get ready() {
    return bootState.ok
  },
  get error() {
    return bootState.error
  },
  async invoke(channel: string, payload: unknown): Promise<InvokeResult> {
    await ready
    return invoke(channel, payload)
  }
}

;(window as unknown as Record<string, unknown>).__zxOffline = api
;(window as unknown as Record<string, unknown>).__zxOfflineReady = ready

ready
  .then(() => {
    bootState.ok = true
    window.dispatchEvent(new CustomEvent('zx-offline-ready'))
  })
  .catch((error) => {
    bootState.error = error instanceof Error ? error.message : String(error)
    console.error('[offline] 启动失败', error)
  })

export default ready
