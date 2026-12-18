/** node:os 的最小替身：离线包用不到系统信息，返回保守值 */
export function cpus() {
  return [{ model: 'browser' }]
}
export function totalmem() {
  return 4 * 1024 * 1024 * 1024
}
export function freemem() {
  return 2 * 1024 * 1024 * 1024
}
export function platform() {
  return 'android'
}
export function arch() {
  return 'arm64'
}
export const tmpdir = () => '/data/tmp'
export const EOL = '\n'
export default { cpus, totalmem, freemem, platform, arch, tmpdir, EOL }
