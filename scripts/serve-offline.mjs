/**
 * 本地静态服务，用来在电脑上预览 dist-offline/（离线包的运行环境）。
 * MIME 必须正确：.wasm → application/wasm，否则 sql.js / sherpa 的编译会失败。
 */
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'

const root = resolve(process.argv[2] ?? 'dist-offline')
const port = Number(process.env.PORT ?? 7800)
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.onnx': 'application/octet-stream',
  '.db': 'application/octet-stream'
}

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost')
  let file = join(root, normalize(decodeURIComponent(url.pathname)))
  try {
    const info = await stat(file).catch(() => null)
    if (!info && !extname(url.pathname)) file = join(root, 'index.html')
    else if (info?.isDirectory()) file = join(root, 'index.html')
    const body = await readFile(file)
    res.writeHead(200, {
      'content-type': types[extname(file)] ?? 'application/octet-stream',
      'cache-control': 'no-cache'
    })
    res.end(body)
  } catch (error) {
    res.writeHead(404, { 'content-type': 'text/plain' })
    res.end('not found')
  }
}).listen(port, () => console.log(`offline preview: http://localhost:${port}/`))
