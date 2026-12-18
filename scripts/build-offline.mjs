/**
 * 离线包构建：把前端 + 后端（浏览器内跑）+ 题库/音频/识别模型
 * 全部塞进 dist-offline/，供 Android App 以 assets 方式加载。
 *
 * 用法：node scripts/build-offline.mjs [--skip-web]
 */
import { build } from 'esbuild'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'

const root = resolve(import.meta.dirname, '..')
const out = join(root, 'dist-offline')
const skipWeb = process.argv.includes('--skip-web')

const alias = {
  electron: join(root, 'offline/electron.ts'),
  'better-sqlite3': join(root, 'offline/sqlite.ts'),
  'sherpa-onnx-node': join(root, 'offline/sherpa-node.ts'),
  'msedge-tts': join(root, 'offline/tts.ts'),
  'node:fs': join(root, 'offline/fs.ts'),
  fs: join(root, 'offline/fs.ts'),
  'node:path': join(root, 'offline/path.ts'),
  path: join(root, 'offline/path.ts'),
  'node:crypto': join(root, 'offline/crypto.ts'),
  crypto: join(root, 'offline/crypto.ts'),
  'node:events': join(root, 'offline/events.ts'),
  events: join(root, 'offline/events.ts'),
  'node:os': join(root, 'offline/os.ts'),
  os: join(root, 'offline/os.ts'),
  http: join(root, 'offline/http-stub.ts'),
  https: join(root, 'offline/http-stub.ts'),
  'node:http': join(root, 'offline/http-stub.ts'),
  'node:https': join(root, 'offline/http-stub.ts')
}

function log(step, message) {
  console.log(`[offline] ${step} ${message}`)
}

/** 把 electron/ 下几个依赖原生能力的模块换成离线实现（相对路径 esbuild alias 管不到） */
const redirects = {
  [join(root, 'electron/asr.ts')]: join(root, 'offline/asr.ts'),
  [join(root, 'electron/tts.ts')]: join(root, 'offline/tts.ts'),
  [join(root, 'electron/audio-library.ts')]: join(root, 'offline/audio-library.ts'),
  [join(root, 'electron/db/connection.ts')]: join(root, 'offline/connection.ts')
}

const redirectPlugin = {
  name: 'redirect-native-modules',
  setup(build) {
    build.onResolve({ filter: /^\.{1,2}\// }, (args) => {
      const base = resolve(args.resolveDir, args.path)
      for (const candidate of [base, `${base}.ts`, `${base}/index.ts`]) {
        if (redirects[candidate]) return { path: redirects[candidate] }
      }
      return undefined
    })
  }
}

mkdirSync(out, { recursive: true })

// 1) 前端（离线模式下由 client.ts 直接调内存后端）
if (!skipWeb) {
  log('1/4', '构建前端 dist-web…')
  const result = spawnSync(process.execPath, [join(root, 'scripts/build-web.mjs')], {
    cwd: root,
    stdio: 'inherit'
  })
  if (result.status !== 0) process.exit(result.status ?? 1)
}

// 2) 浏览器内后端
log('2/4', '打包浏览器内后端…')
await build({
  entryPoints: [join(root, 'offline/entry.ts')],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2020'],
  outfile: join(out, 'offline-backend.js'),
  alias,
  plugins: [redirectPlugin],
  define: {
    'process.env.NODE_ENV': '"production"',
    global: 'globalThis',
    __dirname: '"/"',
    __filename: '"/offline-backend.js"'
  },
  inject: [join(root, 'offline/buffer-shim.ts')],
  loader: { '.wasm': 'file' },
  logLevel: 'warning'
})

// Worker 必须先有 process 再加载 sherpa 的脚本（它会在导入时判断是否 Node 环境）
const workerBanner = `(function(){
  if (typeof globalThis.process !== 'object' || !globalThis.process) {
    globalThis.process = {
      versions: { node: '22.23.2' },
      type: 'worker',
      env: { NODE_ENV: 'production' },
      argv: [],
      platform: 'linux',
      browser: true,
      cwd: function () { return '/' },
      chdir: function () {},
      on: function () {},
      once: function () {},
      off: function () {},
      removeListener: function () {},
      removeAllListeners: function () {},
      nextTick: function (fn) { Promise.resolve().then(fn) },
      exit: function () {},
      reallyExit: function () {},
      umask: function () { return 18 },
      memoryUsage: function () { return {} },
      hrtime: function () { return [0, 0] },
      binding: function (name) {
        if (name === 'constants') {
          return { fs: { O_RDONLY: 0, O_WRONLY: 1, O_RDWR: 2, O_CREAT: 64, O_EXCL: 128, O_NOCTTY: 256, O_TRUNC: 512, O_APPEND: 1024, O_DIRECTORY: 65536, O_NOFOLLOW: 131072, O_SYNC: 1052672 } }
        }
        return {}
      }
    }
  }
})();`

// 2.5) 语音识别 Worker（16MB wasm 只能在这里同步编译）
log('2/4', '打包语音识别 Worker…')
await build({
  entryPoints: [join(root, 'offline/asr-worker.ts')],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2020'],
  outfile: join(out, 'assets/asr-worker.js'),
  banner: { js: workerBanner },
  alias,
  plugins: [redirectPlugin],
  define: {
    'process.env.NODE_ENV': '"production"',
    global: 'globalThis',
    __dirname: '"/"',
    __filename: '"/asr-worker.js"'
  },
  inject: [join(root, 'offline/buffer-shim.ts')],
  logLevel: 'warning'
})

// 3) 静态资源
log('3/4', '复制前端、题库、发音、识别模型…')
cpSync(join(root, 'dist-web'), out, { recursive: true })

const assets = join(out, 'assets')
mkdirSync(join(assets, 'audio'), { recursive: true })
mkdirSync(join(assets, 'asr'), { recursive: true })
mkdirSync(join(assets, 'sherpa'), { recursive: true })

cpSync(join(root, 'resources/bank.db'), join(assets, 'bank.db'))
cpSync(join(root, 'resources/audio/en'), join(assets, 'audio/en'), { recursive: true })
cpSync(
  join(root, 'resources/asr/sherpa-onnx-nemo-ctc-en-conformer-small/model.int8.onnx'),
  join(assets, 'asr/model.int8.onnx')
)
cpSync(
  join(root, 'resources/asr/sherpa-onnx-nemo-ctc-en-conformer-small/tokens.txt'),
  join(assets, 'asr/tokens.txt')
)
cpSync(
  join(root, 'node_modules/sherpa-onnx/sherpa-onnx-wasm-nodejs.wasm'),
  join(assets, 'sherpa/sherpa-onnx-wasm-nodejs.wasm')
)
cpSync(join(root, 'node_modules/sql.js/dist/sql-wasm.wasm'), join(assets, 'sql-wasm.wasm'))

// 4) index.html 里插入后端脚本（放在前端入口之前，保证启动顺序）
log('4/4', '改写 index.html…')
const indexPath = join(out, 'index.html')
cpSync(join(root, 'offline/process-shim.js'), join(out, 'process-shim.js'))
let html = readFileSync(indexPath, 'utf8')
if (!html.includes('offline-backend.js')) {
  html = html.replace(
    '<head>',
    '<head>\n    <script src="/process-shim.js"></script>\n    <script src="/offline-backend.js"></script>'
  )
  // 离线包允许 eval：部分是库的运行时行为，App 只加载本地文件
  html = html.replace(
    "script-src 'self' 'wasm-unsafe-eval'",
    "script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval'"
  )
  writeFileSync(indexPath, html)
} else {
  html = html.replace(
    "script-src 'self' 'wasm-unsafe-eval'",
    "script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval'"
  )
  writeFileSync(indexPath, html)
}

const size = (p) => (statSync(p).size / 1024 / 1024).toFixed(1)
console.log(`\n[offline] 完成：dist-offline/`)
console.log(`  后端 offline-backend.js  ${size(join(out, 'offline-backend.js'))} MB`)
console.log(`  题库 assets/bank.db      ${size(join(assets, 'bank.db'))} MB`)
console.log(`  发音 assets/audio        ${size(join(assets, 'audio/en'))} MB(目录)`)
console.log(`  识别 assets/asr          ${size(join(assets, 'asr/model.int8.onnx'))} MB`)
if (!existsSync(join(out, 'offline-backend.js'))) {
  console.error('[offline] 构建产物缺失')
  process.exit(1)
}
