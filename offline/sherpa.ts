/**
 * sherpa-onnx 的 WASM 封装。
 *
 * npm 包 sherpa-onnx 自带 emscripten 构建（sherpa-onnx-wasm-nodejs.js/.wasm），
 * 它是 Node 目标：文件读写走 node:fs、初始化时要求 Node 环境。
 * 离线包在 Worker 里挂上 process 兼容层和内存文件系统（见 worker-env.ts / fs.ts），
 * 于是模型可以从虚拟路径直接打开，不用再往 wasm 里灌一份。
 */
import loadWasmGlue from 'sherpa-onnx/sherpa-onnx-wasm-nodejs.js'
import * as asrApi from 'sherpa-onnx/sherpa-onnx-asr.js'

export type SherpaModule = {
  FS?: {
    writeFile: (path: string, data: Uint8Array) => void
    mkdirTree?: (path: string) => void
  }
}

export async function createWasm(): Promise<SherpaModule> {
  const factory = ((loadWasmGlue as unknown as { default?: unknown }).default ??
    loadWasmGlue) as (arg: Record<string, unknown>) => Promise<SherpaModule>
  const response = await fetch('/assets/sherpa/sherpa-onnx-wasm-nodejs.wasm')
  if (!response.ok) throw new Error('语音识别引擎文件缺失')
  const wasmBinary = new Uint8Array(await response.arrayBuffer())
  return factory({
    wasmBinary,
    locateFile: (path: string) => `/assets/sherpa/${path}`,
    print: () => {},
    printErr: () => {}
  })
}

export function createRecognizer(mod: SherpaModule, model: string, tokens: string) {
  const Ctor = (asrApi as unknown as {
    OfflineRecognizer: new (config: unknown, mod: unknown) => unknown
  }).OfflineRecognizer
  return new Ctor(
    {
      featConfig: { sampleRate: 16000, featureDim: 80 },
      modelConfig: {
        nemoCtc: { model },
        tokens,
        numThreads: 2,
        provider: 'cpu',
        debug: 0
      }
    },
    mod
  )
}
