/**
 * 兜底：sherpa-onnx-node 的替身（真正实现见 offline/asr.ts + offline/sherpa.ts）。
 * 保留这个文件是为了 esbuild 的 alias 配置在任何代码路径下都不会解析失败。
 */
export class OfflineRecognizer {
  static async createAsync(): Promise<never> {
    throw new Error('浏览器环境请使用 offline/asr.ts 的 WASM 识别器')
  }
}
export default { OfflineRecognizer }
