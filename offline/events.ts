/** 浏览器里没有 node:events，这里给 electron 替身一个够用的 EventEmitter */
export class EventEmitter {
  private listeners = new Map<string, Array<(...args: unknown[]) => void>>()

  on(event: string, fn: (...args: unknown[]) => void): this {
    const list = this.listeners.get(event) ?? []
    list.push(fn)
    this.listeners.set(event, list)
    return this
  }

  once(event: string, fn: (...args: unknown[]) => void): this {
    const wrap = (...args: unknown[]): void => {
      this.off(event, wrap)
      fn(...args)
    }
    return this.on(event, wrap)
  }

  off(event: string, fn: (...args: unknown[]) => void): this {
    const list = this.listeners.get(event)
    if (list) this.listeners.set(event, list.filter((item) => item !== fn))
    return this
  }

  emit(event: string, ...args: unknown[]): boolean {
    const list = this.listeners.get(event)
    if (!list || list.length === 0) return false
    for (const fn of [...list]) fn(...args)
    return true
  }

  removeAllListeners(event?: string): this {
    if (event) this.listeners.delete(event)
    else this.listeners.clear()
    return this
  }

  setMaxListeners(): this {
    return this
  }
}

export default EventEmitter
