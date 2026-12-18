/**
 * node:path 的最小替身（离线包只用到 join，其余按需补齐）。
 */
export const sep = '/'

export function isAbsolute(p: string): boolean {
  return p.startsWith('/')
}

/** emscripten 的 FS 内部把 path 当 npm:path 用，别名是 isAbsolute */
export const isAbs = isAbsolute

export function join(...parts: string[]): string {
  const joined = parts.filter((p) => p !== '').join('/')
  return normalize(joined)
}

export function normalize(p: string): string {
  const absolute = p.startsWith('/')
  const out: string[] = []
  for (const part of p.replace(/\\/g, '/').split('/')) {
    if (!part || part === '.') continue
    if (part === '..') out.pop()
    else out.push(part)
  }
  return (absolute ? '/' : '') + out.join('/')
}

export function dirname(p: string): string {
  const n = normalize(p)
  const idx = n.lastIndexOf('/')
  return idx <= 0 ? '/' : n.slice(0, idx)
}

export function basename(p: string, ext = ''): string {
  const n = normalize(p)
  const base = n.slice(n.lastIndexOf('/') + 1)
  return ext && base.endsWith(ext) ? base.slice(0, -ext.length) : base
}

export function extname(p: string): string {
  const base = basename(p)
  const idx = base.lastIndexOf('.')
  return idx <= 0 ? '' : base.slice(idx)
}

export function resolve(...parts: string[]): string {
  return join(...parts)
}

export default { join, normalize, dirname, basename, extname, resolve, isAbsolute, sep }
