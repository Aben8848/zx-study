/**
 * 离线语音识别（对外接口与 electron/asr.ts 一致：isAsrAvailable / transcribePcm）。
 *
 * 真正的识别跑在 assets/asr-worker.js 里：sherpa-onnx 的 wasm 有 16MB，
 * 浏览器不允许主线程同步编译这么大的模块，必须放 Worker。
 */
let worker: Worker | null = null
let ready: Promise<void> | null = null
let seq = 0
const pending = new Map<
  number,
  { resolve: (result: { text: string }) => void; reject: (error: Error) => void }
>()

export function isAsrAvailable(): boolean {
  return typeof Worker !== 'undefined' && Boolean(globalThis.fetch)
}

function getWorker(): Promise<void> {
  if (ready) return ready
  ready = new Promise<void>((resolve, reject) => {
    const instance = new Worker('/assets/asr-worker.js')
    instance.onmessage = (
      event: MessageEvent<{
        id: number
        ok: boolean
        text?: string
        message?: string
      }>
    ) => {
      const { id, ok, text, message } = event.data
      if (id === 0) {
        if (ok) resolve()
        else reject(new Error(message || '本地语音识别初始化失败'))
        return
      }
      const item = pending.get(id)
      if (!item) return
      pending.delete(id)
      if (ok) item.resolve({ text: text ?? '' })
      else item.reject(new Error(message || '语音识别失败'))
    }
    instance.onerror = (event) => {
      const error = new Error(event.message || '语音识别组件加载失败')
      for (const [, item] of pending) item.reject(error)
      pending.clear()
      reject(error)
    }
    worker = instance
    instance.postMessage({ id: 0, type: 'init' })
  })
  return ready
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

export async function transcribePcm(base64: string, sampleRate = 16000): Promise<{ text: string }> {
  const bytes = base64ToBytes(base64)
  const count = Math.floor(bytes.length / 2)
  const samples = new Float32Array(count)
  for (let i = 0; i < count; i += 1) {
    const lo = bytes[i * 2] ?? 0
    const hi = bytes[i * 2 + 1] ?? 0
    const value = (hi << 8) | lo
    samples[i] = (value >= 0x8000 ? value - 0x10000 : value) / 32768
  }

  await getWorker()
  const id = ++seq
  const result = await new Promise<{ text: string }>(
    (resolve, reject) => {
      pending.set(id, { resolve, reject })
      ;(worker as Worker).postMessage({ id, type: 'transcribe', samples, sampleRate })
    }
  )
  return result
}

export default { isAsrAvailable, transcribePcm }
