/**
 * esbuild inject：补两个浏览器里没有的全局量。
 * - Buffer：部分后端代码用 Buffer.from 解 base64
 * - process：优先复用 index.html 里注入的 process（sherpa 的 wasm 需要 Node 分支），
 *   注入成本地标识符，不额外挂到 globalThis。
 */
export { Buffer } from 'buffer'

const globalAny = globalThis as unknown as { process?: Record<string, unknown> }
const shim = globalAny.process

export const process =
  shim && (shim.versions as { node?: string } | undefined)?.node
    ? shim
    : {
        env: { NODE_ENV: 'production' },
        platform: 'android',
        browser: true,
        versions: {},
        argv: [] as string[],
        cwd: () => '/',
        binding: (name: string) =>
          name === 'constants'
            ? { fs: { O_RDONLY: 0, O_WRONLY: 1, O_RDWR: 2, O_CREAT: 64, O_TRUNC: 512, O_APPEND: 1024 } }
            : {},
        on: () => {},
        nextTick: () => {}
      }
