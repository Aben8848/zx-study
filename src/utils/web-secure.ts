/**
 * 平板（局域网 IP）访问时，浏览器只在 https 下开放麦克风。
 * 这里给出同一台电脑、同一页面的 https 地址（默认端口 = 当前端口 + 1）。
 */
export function httpsHref(path?: string, port = 0): string {
  const current = location.port ? Number(location.port) + 1 : 7789
  const target = port || current
  const suffix = path || `${location.pathname}${location.search}${location.hash}`
  return `https://${location.hostname}:${target}/${suffix.replace(/^\//, '')}`
}

export function needsSecureHint(): boolean {
  if (window.isSecureContext) return false
  const host = location.hostname
  return host !== 'localhost' && host !== '127.0.0.1' && host !== '[::1]'
}
