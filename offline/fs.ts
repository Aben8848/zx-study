/**
 * 浏览器里的内存文件系统（离线包专用）。
 *
 * 两套调用面共用同一份数据：
 * 1. 后端业务代码那点 node:fs 用法（existsSync / readFileSync / writeFileSync / mkdirSync …）
 * 2. emscripten 的 NODERAWFS —— sherpa-onnx 的 wasm 构建把文件读写直接转到 node:fs，
 *    所以这里还要实现 fd、stat、open/read/write 这一层，模型文件才能被 wasm 读到。
 */

const files = new Map<string, Uint8Array>()
const dirs = new Set<string>(['/'])

function normalize(p: string): string {
  const parts = String(p).replace(/\\/g, '/').split('/')
  const out: string[] = []
  for (const part of parts) {
    if (!part || part === '.') continue
    if (part === '..') out.pop()
    else out.push(part)
  }
  return '/' + out.join('/')
}

function toBytes(data: string | Uint8Array | ArrayBuffer): Uint8Array {
  if (typeof data === 'string') return new TextEncoder().encode(data)
  if (data instanceof Uint8Array) return data
  return new Uint8Array(data)
}

export function setFile(path: string, data: string | Uint8Array | ArrayBuffer): void {
  const p = normalize(path)
  files.set(p, toBytes(data))
  const segs = p.split('/').filter(Boolean)
  let cur = ''
  for (const seg of segs.slice(0, -1)) {
    cur += '/' + seg
    dirs.add(cur)
  }
}

export function getFile(path: string): Uint8Array | undefined {
  return files.get(normalize(path))
}

export function existsSync(path: string): boolean {
  const p = normalize(path)
  return files.has(p) || dirs.has(p)
}

type ReadOptions = string | { encoding?: string | null } | undefined

function decode(data: Uint8Array, options: ReadOptions): Uint8Array | string {
  const encoding = typeof options === 'string' ? options : options?.encoding ?? null
  if (!encoding) return data
  if (encoding === 'utf8' || encoding === 'utf-8') return new TextDecoder().decode(data)
  if (encoding === 'base64') {
    let binary = ''
    for (const byte of data) binary += String.fromCharCode(byte)
    return btoa(binary)
  }
  return new TextDecoder().decode(data)
}

export function readFileSync(path: string, options?: ReadOptions): string | Uint8Array {
  const p = normalize(path)
  const data = files.get(p)
  if (!data) {
    const error = new Error(`ENOENT: no such file or directory, open '${p}'`) as Error & { code?: string }
    error.code = 'ENOENT'
    throw error
  }
  return decode(data, options)
}

export function writeFileSync(
  path: string,
  data: string | Uint8Array,
  options?: { encoding?: string; flag?: string } | string
): void {
  const p = normalize(path)
  const append = typeof options === 'object' && options?.flag?.includes('a')
  const bytes = toBytes(data)
  if (append) {
    const old = files.get(p) ?? new Uint8Array(0)
    const next = new Uint8Array(old.length + bytes.length)
    next.set(old)
    next.set(bytes, old.length)
    files.set(p, next)
    return
  }
  setFile(p, bytes)
}

export function appendFileSync(path: string, data: string | Uint8Array): void {
  writeFileSync(path, data, { flag: 'a' })
}

export function mkdirSync(path: string, _mode?: unknown, _options?: unknown): void {
  const p = normalize(path)
  const segs = p.split('/').filter(Boolean)
  let cur = ''
  for (const seg of segs) {
    cur += '/' + seg
    dirs.add(cur)
  }
}

export function rmdirSync(path: string): void {
  const p = normalize(path)
  const prefix = p === '/' ? '/' : p + '/'
  if ([...files.keys()].some((key) => key.startsWith(prefix))) {
    const error = new Error(`ENOTEMPTY: directory not empty, rmdir '${p}'`) as Error & { code?: string }
    error.code = 'ENOTEMPTY'
    throw error
  }
  for (const dir of [...dirs]) if (dir.startsWith(prefix)) dirs.delete(dir)
  dirs.delete(p)
}

export function unlinkSync(path: string): void {
  const p = normalize(path)
  if (!files.delete(p)) {
    const error = new Error(`ENOENT: no such file or directory, unlink '${p}'`) as Error & { code?: string }
    error.code = 'ENOENT'
    throw error
  }
}

export function renameSync(from: string, to: string): void {
  const data = files.get(normalize(from))
  if (!data) throw new Error(`ENOENT: no such file '${from}'`)
  files.delete(normalize(from))
  setFile(to, data)
}

export function copyFileSync(from: string, to: string): void {
  const data = files.get(normalize(from))
  if (!data) throw new Error(`ENOENT: no such file '${from}'`)
  setFile(to, data)
}

export function readdirSync(path: string): string[] {
  const p = normalize(path)
  if (!dirs.has(p)) {
    const error = new Error(`ENOENT: no such directory, scandir '${p}'`) as Error & { code?: string }
    error.code = 'ENOENT'
    throw error
  }
  const prefix = p === '/' ? '/' : p + '/'
  const names = new Set<string>()
  for (const key of files.keys()) {
    if (key.startsWith(prefix)) names.add(key.slice(prefix.length).split('/')[0] as string)
  }
  for (const dir of dirs) {
    if (dir !== p && dir.startsWith(prefix)) names.add(dir.slice(prefix.length).split('/')[0] as string)
  }
  return [...names].filter(Boolean)
}

export function rmSync(path: string, options?: { recursive?: boolean }): void {
  const p = normalize(path)
  if (files.delete(p)) return
  const prefix = p === '/' ? '/' : p + '/'
  if (options?.recursive === false && [...files.keys()].some((key) => key.startsWith(prefix))) return
  for (const key of [...files.keys()]) if (key.startsWith(prefix)) files.delete(key)
  for (const dir of [...dirs]) if (dir === p || dir.startsWith(prefix)) dirs.delete(dir)
}

// ---------------------------------------------------------------- stat / fd

let inode = 1
const inodes = new Map<string, number>()

interface Stats {
  size: number
  mode: number
  ino: number
  dev: number
  nlink: number
  uid: number
  gid: number
  rdev: number
  blksize: number
  blocks: number
  atimeMs: number
  mtimeMs: number
  ctimeMs: number
  atime: Date
  mtime: Date
  ctime: Date
  isDirectory: () => boolean
  isFile: () => boolean
  isSymbolicLink: () => boolean
}

const S_IFDIR = 0o040000
const S_IFREG = 0o100000

function makeStats(path: string): Stats {
  const p = normalize(path)
  const isDir = dirs.has(p)
  if (!isDir && !files.has(p)) {
    const error = new Error(`ENOENT: no such file or directory, stat '${p}'`) as Error & { code?: string }
    error.code = 'ENOENT'
    throw error
  }
  if (!inodes.has(p)) inodes.set(p, inode++)
  const size = isDir ? 4096 : (files.get(p) as Uint8Array).length
  const now = Date.now()
  return {
    size,
    mode: (isDir ? S_IFDIR : S_IFREG) | (isDir ? 0o755 : 0o644),
    ino: inodes.get(p) as number,
    dev: 1,
    nlink: 1,
    uid: 0,
    gid: 0,
    rdev: 0,
    blksize: 4096,
    blocks: Math.ceil(size / 4096),
    atimeMs: now,
    mtimeMs: now,
    ctimeMs: now,
    atime: new Date(now),
    mtime: new Date(now),
    ctime: new Date(now),
    isDirectory: () => isDir,
    isFile: () => !isDir,
    isSymbolicLink: () => false
  }
}

export function statSync(path: string): Stats {
  return makeStats(path)
}

export const lstatSync = statSync

interface FdEntry {
  path: string
  position: number
  writable: boolean
  append: boolean
}

const fds = new Map<number, FdEntry>()
let nextFd = 10

const O_WRONLY = 1
const O_RDWR = 2
const O_CREAT = 64
const O_TRUNC = 512
const O_APPEND = 1024

export function openSync(path: string, flags = 0, _mode?: number): number {
  const p = normalize(path)
  const exists = files.has(p)
  if (!exists && !(flags & O_CREAT)) {
    const error = new Error(`ENOENT: no such file or directory, open '${p}'`) as Error & { code?: string }
    error.code = 'ENOENT'
    throw error
  }
  if (!exists && flags & O_CREAT) setFile(p, new Uint8Array(0))
  if (flags & O_TRUNC) files.set(p, new Uint8Array(0))
  const fd = nextFd++
  fds.set(fd, {
    path: p,
    position: flags & O_APPEND ? (files.get(p) as Uint8Array).length : 0,
    writable: Boolean(flags & (O_WRONLY | O_RDWR)),
    append: Boolean(flags & O_APPEND)
  })
  return fd
}

export function closeSync(fd: number): void {
  fds.delete(fd)
}

export function readSync(
  fd: number,
  buffer: Uint8Array,
  offset = 0,
  length = buffer.length,
  position?: number | null
): number {
  const entry = fds.get(fd)
  if (!entry) throw new Error(`EBADF: 无效的文件描述符 ${fd}`)
  const data = files.get(entry.path) ?? new Uint8Array(0)
  const start = typeof position === 'number' && position >= 0 ? position : entry.position
  const available = Math.max(0, Math.min(length, data.length - start))
  buffer.set(data.subarray(start, start + available), offset)
  entry.position = start + available
  return available
}

export function writeSync(
  fd: number,
  buffer: Uint8Array,
  offset = 0,
  length = buffer.length,
  position?: number | null
): number {
  const entry = fds.get(fd)
  if (!entry) return length
  const chunk = buffer.subarray(offset, offset + length)
  const data = files.get(entry.path) ?? new Uint8Array(0)
  const start = entry.append
    ? data.length
    : typeof position === 'number' && position >= 0
      ? position
      : entry.position
  const end = start + chunk.length
  const next = new Uint8Array(Math.max(data.length, end))
  next.set(data)
  next.set(chunk, start)
  files.set(entry.path, next)
  entry.position = end
  return chunk.length
}

export function fstatSync(fd: number): Stats {
  const entry = fds.get(fd)
  if (!entry) throw new Error(`EBADF: 无效的文件描述符 ${fd}`)
  return makeStats(entry.path)
}

export function ftruncateSync(fd: number, length = 0): void {
  const entry = fds.get(fd)
  if (!entry) return
  const data = files.get(entry.path) ?? new Uint8Array(0)
  const next = new Uint8Array(length)
  next.set(data.subarray(0, Math.min(length, data.length)))
  files.set(entry.path, next)
}

export function truncateSync(path: string, length = 0): void {
  const p = normalize(path)
  const data = files.get(p) ?? new Uint8Array(0)
  const next = new Uint8Array(length)
  next.set(data.subarray(0, Math.min(length, data.length)))
  files.set(p, next)
}

export function readlinkSync(path: string): string {
  return normalize(path)
}

export function symlinkSync(_target: string, path: string): void {
  mkdirSync(normalize(path))
}

export function noop(): void {}

export const chmodSync = noop
export const chownSync = noop
export const fchmodSync = noop
export const fchownSync = noop
export const utimesSync = noop
export const statfsSync = () => ({ bsize: 4096, blocks: 1 << 20, bfree: 1 << 19, bavail: 1 << 19 })

export const constants = { O_RDONLY: 0, O_WRONLY, O_RDWR, O_CREAT, O_TRUNC, O_APPEND }

export default {
  existsSync,
  readFileSync,
  writeFileSync,
  appendFileSync,
  mkdirSync,
  rmdirSync,
  unlinkSync,
  renameSync,
  copyFileSync,
  readdirSync,
  rmSync,
  statSync,
  lstatSync,
  openSync,
  closeSync,
  readSync,
  writeSync,
  fstatSync,
  ftruncateSync,
  truncateSync,
  readlinkSync,
  symlinkSync,
  chmodSync,
  chownSync,
  fchmodSync,
  fchownSync,
  utimesSync,
  statfsSync,
  constants
}
