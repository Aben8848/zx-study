/**
 * 网页版服务端：把 Electron 主进程的 IPC 换成 HTTP，静态托管前端构建产物。
 *
 * 启动：node out-web/server.cjs            （默认 7788 端口）
 * 环境变量：PORT / STUDY_USER_DATA / STUDY_RESOURCES
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { createServer as createSecureServer } from 'node:https'
import { existsSync, readFileSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { readFile, stat } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { initDb, closeDb } from '../electron/db/connection'
import { registerIpcHandlers } from '../electron/ipc'
import { IPC_CHANNELS } from '../shared/ipc'
import { handlers } from './electron-stub'

const PORT = Number(process.env.PORT ?? 7788)
const WEB_ROOT = resolve(process.env.STUDY_WEB_ROOT ?? join(process.cwd(), 'dist-web'))

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.map': 'application/json; charset=utf-8'
}

const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.svg', '.map'])
const gzipCache = new Map<string, { key: string; body: Buffer }>()

/** 打印相关通道依赖 BrowserWindow，网页版由浏览器自己完成 */
function overridePrintChannels(): void {
  const message = '网页版请在打印预览页使用浏览器的「另存为 PDF」'
  for (const channel of [
    'print:save',
    'print:preview',
    'print:preview-pdf',
    'print:save-job',
    'print:print',
    'print:batch'
  ]) {
    handlers.set(channel, async () => ({ code: 500, message }))
  }
}

async function readBody(req: IncomingMessage, limit = 32 * 1024 * 1024): Promise<string> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    const buf = chunk as Buffer
    size += buf.length
    if (size > limit) throw new Error('请求体过大')
    chunks.push(buf)
  }
  return Buffer.concat(chunks).toString('utf8')
}

async function serveApi(req: IncomingMessage, res: ServerResponse): Promise<void> {
  let payload: { channel?: string; payload?: unknown }
  try {
    payload = JSON.parse(await readBody(req)) as { channel?: string; payload?: unknown }
  } catch {
    res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ code: 400, message: '请求格式不合法' }))
    return
  }

  const channel = String(payload.channel ?? '')
  if (!IPC_CHANNELS.includes(channel)) {
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ code: 403, message: '非法的调用通道' }))
    return
  }

  const handler = handlers.get(channel)
  if (!handler) {
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ code: 404, message: `通道 ${channel} 未注册` }))
    return
  }

  try {
    const result = await handler({}, payload.payload ?? {})
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify(result))
  } catch (error) {
    const message = error instanceof Error ? error.message : '操作失败'
    console.error(`[api] ${channel} 失败：`, error)
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ code: 500, message }))
  }
}

async function serveStatic(req: IncomingMessage, res: ServerResponse, urlPath: string): Promise<void> {
  const decoded = decodeURIComponent(urlPath.split('?')[0] ?? '/')
  const relative = normalize(decoded).replace(/^([/\\])+/, '')
  let file = join(WEB_ROOT, relative)
  if (file !== WEB_ROOT && !file.startsWith(WEB_ROOT + sep)) {
    res.writeHead(403)
    res.end('forbidden')
    return
  }

  let info = await stat(file).catch(() => null)
  // SPA：非静态资源路径一律回落到 index.html（前端用 hash 路由）
  if (!info || info.isDirectory()) {
    if (extname(decoded)) {
      res.writeHead(404)
      res.end('not found')
      return
    }
    file = join(WEB_ROOT, 'index.html')
    info = await stat(file).catch(() => null)
    if (!info) {
      res.writeHead(404)
      res.end('前端尚未构建')
      return
    }
  }

  const ext = extname(file).toLowerCase()
  const type = MIME[ext] ?? 'application/octet-stream'
  const acceptsGzip = String(req.headers['accept-encoding'] ?? '').includes('gzip')
  const headers: Record<string, string> = {
    'content-type': type,
    'cache-control': ext === '.html' ? 'no-cache' : 'public, max-age=3600'
  }

  if (acceptsGzip && COMPRESSIBLE.has(ext)) {
    // 用 mtime + size 做缓存键：只比大小会在同名等长文件被覆盖后返回旧内容
    const key = `${info.size}:${info.mtimeMs}`
    const cached = gzipCache.get(file)
    const body = cached && cached.key === key ? cached.body : gzipSync(await readFile(file))
    if (!cached || cached.key !== key) gzipCache.set(file, { key, body })
    headers['content-encoding'] = 'gzip'
    headers['content-length'] = String(body.length)
    res.writeHead(200, headers)
    res.end(body)
    return
  }

  headers['content-length'] = String(info.size)
  res.writeHead(200, headers)
  res.end(await readFile(file))
}

function lanAddresses(): string[] {
  const list: string[] = []
  for (const group of Object.values(networkInterfaces())) {
    for (const item of group ?? []) {
      if (item.family === 'IPv4' && !item.internal) list.push(item.address)
    }
  }
  return list
}

async function main(): Promise<void> {
  initDb()
  registerIpcHandlers()
  overridePrintChannels()

  // 浏览器只在 https / localhost 下开放麦克风，平板做「跟读评分」需要 https。
  // certs/ 下有证书就同时开一个 https 端口（默认 PORT+1）。
  const httpsPort = Number(process.env.STUDY_HTTPS_PORT ?? PORT + 1)
  const certFile = resolve(process.env.STUDY_TLS_CERT ?? join(process.cwd(), 'certs', 'cert.pem'))
  const keyFile = resolve(process.env.STUDY_TLS_KEY ?? join(process.cwd(), 'certs', 'key.pem'))
  const tlsReady = existsSync(certFile) && existsSync(keyFile)

  const handler = (req: IncomingMessage, res: ServerResponse): void => {
    const url = req.url ?? '/'
    const path = url.split('?')[0] ?? '/'

    if (req.method === 'POST' && path === '/api/invoke') {
      void serveApi(req, res)
      return
    }
    if (path === '/api/health') {
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify({ ok: true, channels: handlers.size }))
      return
    }
    if (path === '/api/web-config') {
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' })
      res.end(
        JSON.stringify({
          httpsAvailable: tlsReady,
          httpsPort: tlsReady ? httpsPort : null,
          httpPort: PORT
        })
      )
      return
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405)
      res.end('method not allowed')
      return
    }
    void serveStatic(req, res, url).catch((error) => {
      console.error('[static] 读取失败：', error)
      res.writeHead(500)
      res.end('internal error')
    })
  }

  const server = createServer(handler)
  const secure = tlsReady
    ? createSecureServer({ cert: readFileSync(certFile), key: readFileSync(keyFile) }, handler)
    : null

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`\n正贤学习平台 · 网页版已启动`)
    console.log(`  本机访问：http://localhost:${PORT}`)
    for (const address of lanAddresses()) console.log(`  平板访问：http://${address}:${PORT}`)
    if (secure) {
      secure.listen(httpsPort, '0.0.0.0', () => {
        for (const address of lanAddresses()) {
          console.log(`  平板跟读（https）：https://${address}:${httpsPort}`)
        }
        console.log(`  已注册 ${handlers.size} 个接口通道（首次访问 https 会提示证书不受信任）\n`)
      })
    } else {
      console.log(`  已注册 ${handlers.size} 个接口通道`)
      console.log(`  提示：没有找到 certs/cert.pem，平板无法使用麦克风（跟读评分）\n`)
    }
  })

  const shutdown = (): void => {
    server.close()
    secure?.close()
    closeDb()
    process.exit(0)
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}

void main()
