/**
 * cnchar-explain 会在需要时 require('https') 去取在线解析数据；
 * 离线包里这部分能力直接关掉（汉字释义/笔顺本地数据仍走 cnchar 本体）。
 */
function unavailable(): never {
  throw new Error('离线版不联网取字词释义')
}
export const request = unavailable
export const get = unavailable
export default { request, get }
