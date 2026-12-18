/**
 * 离线包里的 electron 替身：路径全部指向浏览器内存文件系统。
 * 行为与 server/electron-stub.ts 保持一致，只是不再依赖 process。
 */
import { EventEmitter } from './events'
import { join } from './path'

export const APP_ROOT = '/app'
export const RESOURCES = join(APP_ROOT, 'resources')
export const USER_DATA = '/data'

export type RawHandler = (event: unknown, payload: unknown) => Promise<unknown>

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

const NO_WINDOW = '离线版没有桌面窗口，打印请到电脑上的网页版操作'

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
