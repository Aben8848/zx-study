/**
 * 网页版运行时：用一份最小实现顶替 electron 模块。
 *
 * 构建时通过 esbuild 的 alias 把 `electron` 指向本文件，这样 electron/ 下
 * 的题库、仓储、组卷等业务代码可以原样跑在纯 Node 进程里，不需要改动。
 */
import { EventEmitter } from 'node:events'
import { join } from 'node:path'

const APP_ROOT = process.env.STUDY_APP_ROOT ?? process.cwd()
const RESOURCES = process.env.STUDY_RESOURCES ?? join(APP_ROOT, 'resources')
const USER_DATA = process.env.STUDY_USER_DATA ?? join(APP_ROOT, 'data')

// 让 connection.ts / asr.ts / audio-library.ts 走「已打包」分支，
// 直接从 resources/ 读题库、识别模型和发音库。
;(process as unknown as { resourcesPath: string }).resourcesPath = RESOURCES

export type RawHandler = (event: unknown, payload: unknown) => Promise<unknown>

/** ipcMain.handle 注册表，HTTP 层按 channel 派发 */
export const handlers = new Map<string, RawHandler>()

class StubApp extends EventEmitter {
  readonly isPackaged = true
  readonly commandLine = { appendSwitch: (): void => {} }

  getAppPath(): string {
    return APP_ROOT
  }

  getPath(name: string): string {
    if (name === 'userData') return USER_DATA
    if (name === 'downloads') return join(USER_DATA, 'downloads')
    return join(USER_DATA, name)
  }

  whenReady(): Promise<void> {
    return Promise.resolve()
  }

  setAppUserModelId(): void {}

  quit(): void {}
}

export const app = new StubApp()

export const ipcMain = {
  handle(channel: string, listener: RawHandler): void {
    handlers.set(channel, listener)
  },
  on(): void {},
  removeHandler(channel: string): void {
    handlers.delete(channel)
  }
}

const NO_WINDOW = '网页版没有桌面窗口，该操作请改用浏览器打印'

export class BrowserWindow {
  constructor() {
    throw new Error(NO_WINDOW)
  }

  static fromWebContents(): null {
    return null
  }

  static getAllWindows(): [] {
    return []
  }
}

export const dialog = {
  async showOpenDialog(): Promise<{ canceled: boolean; filePaths: string[] }> {
    return { canceled: true, filePaths: [] }
  },
  async showSaveDialog(): Promise<{ canceled: boolean; filePath: string }> {
    return { canceled: true, filePath: '' }
  }
}

export const shell = {
  openExternal: (): Promise<void> => Promise.resolve()
}

export const session = {
  defaultSession: {
    setPermissionRequestHandler(): void {},
    setPermissionCheckHandler(): boolean {
      return true
    }
  }
}

export const contextBridge = {
  exposeInMainWorld(): void {}
}

export const ipcRenderer = {
  invoke: async (): Promise<unknown> => ({}),
  send(): void {},
  on(): void {},
  removeListener(): void {}
}

export default {
  app,
  ipcMain,
  BrowserWindow,
  dialog,
  shell,
  session,
  contextBridge,
  ipcRenderer
}
