/**
 * 离线朗读：只用随包 mp3，不联网。
 * 接口与 electron/tts.ts 一致（返回 base64 + mime + source）。
 */
import { findBundledAudio } from './audio-library'

export interface SpeechAudio {
  audio: string
  mime: string
  source: 'bundled' | 'edge'
}

const MAX_TEXT_LENGTH = 400

export async function synthesizeSpeech(input: {
  text: string
  lang: string
}): Promise<SpeechAudio> {
  const text = input.text.trim()
  if (!text) throw new Error('朗读内容不能为空')
  if (text.length > MAX_TEXT_LENGTH) throw new Error('朗读内容过长')

  const bundled = await findBundledAudio(text)
  if (bundled) return { ...bundled, source: 'bundled' }

  throw new Error('离线版没有这段文字的发音（英文单词/句子都自带发音，中文朗读请用电脑上的网页版）')
}

export default { synthesizeSpeech }
