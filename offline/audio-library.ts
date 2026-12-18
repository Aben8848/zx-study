/**
 * 离线发音库：把随包的 mp3 当成"发音缓存"。
 *
 * 原版的命名规则是 sha1(文本).mp3，构建时把 resources/audio/en 整个复制进
 * dist-offline/audio/en，这里按同样规则拼路径取文件。
 */
import { createHash } from './crypto'

export interface BundledAudio {
  audio: string
  mime: string
}

const BASE = '/assets/audio/en/'

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

export function audioKey(text: string): string {
  return createHash('sha1').update(text.trim()).digest('hex')
}

/** 查找预生成发音，找不到返回 null（离线版没有在线合成兜底） */
export async function findBundledAudio(text: string): Promise<BundledAudio | null> {
  const content = text.trim()
  if (!content) return null
  const url = `${BASE}${audioKey(content)}.mp3`
  try {
    const response = await fetch(url)
    if (!response.ok) return null
    const buffer = await response.arrayBuffer()
    return { audio: bytesToBase64(new Uint8Array(buffer)), mime: 'audio/mpeg' }
  } catch {
    return null
  }
}

export default { findBundledAudio, audioKey }
