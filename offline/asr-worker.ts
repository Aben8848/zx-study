/**
 * 语音识别 Worker。
 *
 * 为什么必须在 Worker 里跑：sherpa-onnx 的 wasm 有 16MB，浏览器禁止主线程
 * 同步编译/实例化超过 8MB 的模块，放到 Worker 里就没这个限制。
 */
import './worker-env'
import { getFile, setFile } from './fs'
import { createRecognizer, createWasm } from './sherpa'

const MODEL_FILE = '/asr/sherpa-onnx-nemo-ctc-en-conformer-small/model.int8.onnx'
const TOKENS_FILE = '/asr/sherpa-onnx-nemo-ctc-en-conformer-small/tokens.txt'

type Recognizer = {
  createStream: () => { acceptWaveform: (sampleRate: number, samples: Float32Array) => void }
  decode: (stream: unknown) => void
  getResult: (stream: unknown) => { text?: string }
}

let recognizer: Recognizer | null = null
let loading: Promise<void> | null = null

async function load(): Promise<void> {
  const [model, tokens] = await Promise.all([
    fetch('/assets/asr/model.int8.onnx').then((r) => r.arrayBuffer()),
    fetch('/assets/asr/tokens.txt').then((r) => r.arrayBuffer())
  ])
  setFile(MODEL_FILE, new Uint8Array(model))
  setFile(TOKENS_FILE, new Uint8Array(tokens))
  const wasm = await createWasm()
  recognizer = createRecognizer(wasm, MODEL_FILE, TOKENS_FILE) as unknown as Recognizer
}

export interface WorkerRequest {
  id: number
  type: 'init' | 'transcribe'
  samples?: Float32Array
  sampleRate?: number
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const { id, type } = event.data
  try {
    if (!loading) loading = load()
    await loading
    if (type === 'init') {
      self.postMessage({ id, ok: true })
      return
    }
    const samples = event.data.samples as Float32Array
    const stream = (recognizer as Recognizer).createStream()
    stream.acceptWaveform(event.data.sampleRate ?? 16000, samples)
    ;(recognizer as Recognizer).decode(stream)
    const text = ((recognizer as Recognizer).getResult(stream).text ?? '').trim()
    self.postMessage({ id, ok: true, text })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (error instanceof Error) console.error('[asr-worker]', error.stack)
    self.postMessage({ id, ok: false, message })
  }
}
