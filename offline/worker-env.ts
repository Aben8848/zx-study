/**
 * Worker 里的 Node 兼容层。
 *
 * sherpa-onnx 的 wasm 是 Node 目标构建：初始化时如果判定不在 Node 环境就直接抛错，
 * 文件读写也走 node:fs。这里先挂一个最小的 process，让 emscripten 走 Node 分支，
 * 文件操作则由 offline/fs.ts（内存文件系统，Worker 内各有一份）接住。
 *
 * 注意：本文件必须比 sherpa 的 wasm glue 更早执行，所以单独成一个模块。
 */
const globalAny = globalThis as unknown as { process?: unknown }

if (typeof globalAny.process !== 'object' || !globalAny.process) {
  globalAny.process = {
    versions: { node: '22.23.2' },
    type: 'worker',
    env: { NODE_ENV: 'production' },
    argv: [],
    platform: 'linux',
    browser: true,
    cwd: () => '/',
    chdir: () => {},
    on: () => {},
    once: () => {},
    off: () => {},
    removeListener: () => {},
    removeAllListeners: () => {},
    nextTick: (fn: () => void) => Promise.resolve().then(fn),
    exit: () => {},
    binding: (name: string) => {
      if (name === 'constants') {
        return {
          fs: {
            O_RDONLY: 0,
            O_WRONLY: 1,
            O_RDWR: 2,
            O_CREAT: 64,
            O_EXCL: 128,
            O_NOCTTY: 256,
            O_TRUNC: 512,
            O_APPEND: 1024,
            O_DIRECTORY: 65536,
            O_NOFOLLOW: 131072,
            O_SYNC: 1052672
          }
        }
      }
      return {}
    },
    reallyExit: () => {},
    umask: () => 18,
    memoryUsage: () => ({}),
    hrtime: () => [0, 0]
  }
}

export {}
