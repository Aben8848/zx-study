/**
 * 网页版构建：一次性完成
 *   1. 用 esbuild 打包 Node 服务端（把 electron 模块 alias 到替身实现）
 *   2. 用 vite 构建前端到 dist-web
 *
 * 用法：node scripts/build-web.mjs
 */
import { build } from 'esbuild'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')

console.log('[build-web] 1/2 打包服务端…')
await build({
  entryPoints: [resolve(root, 'server/index.ts')],
  outfile: resolve(root, 'out-web/server.cjs'),
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  sourcemap: true,
  logLevel: 'info',
  alias: { electron: resolve(root, 'server/electron-stub.ts') },
  external: ['better-sqlite3', 'sherpa-onnx-node']
})

console.log('[build-web] 2/2 构建前端…')
const viteBin = resolve(
  root,
  process.platform === 'win32' ? 'node_modules/.bin/vite.cmd' : 'node_modules/.bin/vite'
)
const vite = spawnSync(viteBin, ['build', '--config', 'vite.config.web.ts'], {
  cwd: root,
  stdio: 'inherit',
  shell: process.platform === 'win32'
})
if (vite.status !== 0) process.exit(vite.status ?? 1)

console.log('[build-web] 完成：out-web/server.cjs + dist-web/')
