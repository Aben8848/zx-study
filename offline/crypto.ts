/**
 * node:crypto 的同步替身：只实现 createHash('sha1'|'sha256') 与 randomUUID。
 * 用 @noble/hashes（纯 JS、同步、无依赖）。
 */
import { sha1 } from '@noble/hashes/sha1'
import { sha256 } from '@noble/hashes/sha256'

type Algo = 'sha1' | 'sha256'

const enc = new TextEncoder()

function bytesToHex(bytes: Uint8Array): string {
  let out = ''
  for (const byte of bytes) out += byte.toString(16).padStart(2, '0')
  return out
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

export function createHash(algo: Algo | string) {
  const chunks: Uint8Array[] = []
  const fn = algo === 'sha256' ? sha256 : sha1
  return {
    update(data: string | Uint8Array) {
      chunks.push(typeof data === 'string' ? enc.encode(data) : data)
      return this
    },
    digest(encoding: 'hex' | 'base64' = 'hex'): string {
      let total = 0
      for (const c of chunks) total += c.length
      const merged = new Uint8Array(total)
      let offset = 0
      for (const c of chunks) {
        merged.set(c, offset)
        offset += c.length
      }
      const hash = fn(merged)
      return encoding === 'base64' ? bytesToBase64(hash) : bytesToHex(hash)
    }
  }
}

export function randomUUID(): string {
  const c = globalThis.crypto
  if (c && typeof c.randomUUID === 'function') return c.randomUUID()
  const bytes = new Uint8Array(16)
  if (c && c.getRandomValues) c.getRandomValues(bytes)
  else for (let i = 0; i < 16; i += 1) bytes[i] = Math.floor(Math.random() * 256)
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = bytesToHex(bytes)
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export default { createHash, randomUUID }
