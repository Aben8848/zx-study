import type { IpcResponse } from '@shared/types'
import { IPC } from '@shared/ipc'
import type { PrintDocument } from '@shared/print'

/**
 * 双运行环境：
 * - 桌面版走 preload 暴露的 window.studyAPI（Electron IPC）
 * - 网页版走 HTTP（/api/invoke），业务逻辑仍在服务端，前端不接触数据库
 *
 * 打印是唯一有平台差异的流程：桌面版由主进程开隐藏窗口 printToPDF，
 * 网页版改为在浏览器里打开打印页，由用户用「另存为 PDF」保存。
 */
const bridge = typeof window === 'undefined' ? undefined : window.studyAPI
export const isDesktopRuntime = Boolean(bridge)

/** 安卓离线 App 暴露的原生能力（导出 PDF / Word、系统打印） */
export interface NativeExport {
  exportPdf: (token: string, title: string) => void
  printPaper: (token: string, title: string) => void
  saveWord: (base64: string, fileName: string) => void
  printDocumentReady: () => void
  toast: (text: string) => void
}

export function nativeExport(): NativeExport | null {
  if (typeof window === 'undefined') return null
  const native = (window as unknown as { __zxNative?: NativeExport }).__zxNative
  return native && typeof native.exportPdf === 'function' ? native : null
}

const PRINT_JOB_PREFIX = 'zx-study:print:'
const PRINT_JOB_LIMIT = 6

/**
 * 打印文档放在 localStorage 而不是 sessionStorage：
 * window.open 打开的新标签页只会复制一份当时的 sessionStorage 快照，
 * 之后写入的内容它看不到；localStorage 才是跨标签页共享的。
 */
export function savePrintJob(token: string, doc: PrintDocument): void {
  try {
    localStorage.setItem(PRINT_JOB_PREFIX + token, JSON.stringify(doc))
    const keys = Object.keys(localStorage)
      .filter((key) => key.startsWith(PRINT_JOB_PREFIX))
      .sort()
    while (keys.length > PRINT_JOB_LIMIT) {
      const stale = keys.shift()
      if (stale) localStorage.removeItem(stale)
    }
  } catch {
    // 存储写满时降级为直接渲染，不影响主流程
  }
}

export function readPrintJob(token: string): PrintDocument | null {
  const raw = localStorage.getItem(PRINT_JOB_PREFIX + token)
  return raw ? (JSON.parse(raw) as PrintDocument) : null
}

function newToken(): string {
  const random = Math.random().toString(36).slice(2, 10)
  return `${Date.now().toString(36)}${random}`
}

async function request<T>(channel: string, payload?: unknown): Promise<T> {
  // 离线 App：后端（题库、识别、评卷）就在页面里，直接走内存派发，不发网络请求
  const offline = (window as unknown as {
    __zxOffline?: { invoke: (c: string, p: unknown) => Promise<IpcResponse<T>>; ready: boolean; error?: string }
  }).__zxOffline
  if (offline) {
    const body = await offline.invoke(channel, payload)
    if (!body || body.code !== 200) throw new Error(body?.message || '操作失败，请稍后重试')
    return body.data as T
  }

  const response = await fetch('/api/invoke', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ channel, payload })
  })
  if (!response.ok) {
    throw new Error(`服务未响应（HTTP ${response.status}），请确认电脑端的服务仍在运行`)
  }
  const body = (await response.json()) as IpcResponse<T>
  if (!body || body.code !== 200) {
    throw new Error(body?.message || '操作失败，请稍后重试')
  }
  return body.data as T
}

/** 网页版打印：先同步开窗避免被拦截，构建好文档后再跳转打印页 */
async function webPrint<T>(
  channel: string,
  payload: unknown,
  printWindow: Window | null
): Promise<T> {
  const document_ = await request<PrintDocument>(IPC.printBuild, payload)
  const token = newToken()
  savePrintJob(token, document_)
  const auto = channel === IPC.printPrint ? '&auto=1' : ''
  const url = `${location.pathname}#/print?token=${token}&local=1&preview=1${auto}`
  if (printWindow && !printWindow.closed) printWindow.location.href = url
  else window.open(url, '_blank')

  if (channel === IPC.printSave) {
    return {
      canceled: false,
      path: '已打开打印页，请在浏览器打印对话框中选择「另存为 PDF」'
    } as T
  }
  if (channel === IPC.printPrint) return { ok: true } as T
  return { token } as T
}

export async function invoke<T>(channel: string, payload?: unknown): Promise<T> {
  // contextBridge 只接受可结构化克隆的数据，Vue 的响应式代理需要先转为普通对象
  const plain = payload === undefined ? undefined : (JSON.parse(JSON.stringify(payload)) as unknown)

  if (bridge) {
    const response = (await bridge.invoke(channel, plain)) as IpcResponse<T>
    if (!response || response.code !== 200) {
      throw new Error(response?.message || '操作失败，请稍后重试')
    }
    return response.data as T
  }

  // 安卓离线 App：打印统一走「站内预览页 + 原生导出」，能存到平板、打印、分享到微信
  const offline = (window as unknown as {
    __zxOffline?: { invoke: (c: string, p: unknown) => Promise<IpcResponse<PrintDocument>> }
  }).__zxOffline
  const native = nativeExport()
  if (
    offline &&
    native &&
    (channel === IPC.printSave || channel === IPC.printPreview || channel === IPC.printPrint)
  ) {
    const document_ = (await offline.invoke(IPC.printBuild, plain)) as IpcResponse<PrintDocument>
    if (!document_ || document_.code !== 200) throw new Error(document_?.message || '生成打印页面失败')
    const token = newToken()
    savePrintJob(token, document_.data)
    window.location.hash = `#/print?token=${token}&local=1&preview=1`
    if (channel === IPC.printSave) {
      return { canceled: false, path: '已打开打印预览，可导出 PDF 或 Word' } as T
    }
    if (channel === IPC.printPrint) return { ok: true } as T
    return { token } as T
  }

  if (channel === IPC.printSave || channel === IPC.printPreview || channel === IPC.printPrint) {
    const printWindow = window.open('', '_blank')
    return webPrint<T>(channel, plain, printWindow)
  }
  if (channel === IPC.printBatch) {
    throw new Error('网页版暂不支持批量导出多套试卷，请在电脑端使用')
  }

  return request<T>(channel, plain)
}
