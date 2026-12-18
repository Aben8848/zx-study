/**
 * 生成本机自签名证书（供网页版 HTTPS 使用）。
 *
 * 平板用局域网 IP 访问时，浏览器只有在 https / localhost 下才开放麦克风，
 * 「跟读评分」因此需要 https。这里给证书带上本机所有 IPv4，避免换网络后失效。
 *
 * 用法：node scripts/make-cert.mjs [--force]
 * 产物：certs/cert.pem  certs/key.pem
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const certDir = join(root, 'certs')
const certFile = join(certDir, 'cert.pem')
const keyFile = join(certDir, 'key.pem')
const force = process.argv.includes('--force')

function lanIps() {
  const ips = []
  for (const group of Object.values(networkInterfaces())) {
    for (const item of group ?? []) {
      if (item.family === 'IPv4' && !item.internal) ips.push(item.address)
    }
  }
  return [...new Set(ips)]
}

const ips = lanIps()
const san = ['DNS:localhost', 'IP:127.0.0.1', ...ips.map((ip) => `IP:${ip}`)].join(',')

function currentSan() {
  if (!existsSync(certFile)) return ''
  try {
    const text = execFileSync('openssl', ['x509', '-in', certFile, '-noout', '-text'], {
      encoding: 'utf8'
    })
    return text.match(/X509v3 Subject Alternative Name:[\s\S]*?\n\s*([^\n]+)/)?.[1]?.trim() ?? ''
  } catch {
    return ''
  }
}

const existing = currentSan()
const covered = ips.every((ip) => existing.includes(`IP Address:${ip}`))
if (!force && existing && covered) {
  console.log(`[cert] 已有可用证书：${certFile}`)
  console.log(`[cert] 覆盖地址：localhost / 127.0.0.1 / ${ips.join(' / ')}`)
  process.exit(0)
}

mkdirSync(certDir, { recursive: true })

const confFile = join(certDir, 'openssl.cnf')
writeFileSync(
  confFile,
  `[req]
distinguished_name = dn
x509_extensions = v3
prompt = no
[dn]
CN = zx-study.local
[v3]
basicConstraints = critical,CA:FALSE
keyUsage = critical,digitalSignature,keyEncipherment
extendedKeyUsage = serverAuth
subjectAltName = ${san}
`
)

try {
  execFileSync(
    'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-days',
      '825',
      '-keyout',
      keyFile,
      '-out',
      certFile,
      '-config',
      confFile
    ],
    { stdio: 'inherit' }
  )
  console.log(`\n[cert] 已生成证书，覆盖地址：localhost / 127.0.0.1 / ${ips.join(' / ')}`)
} finally {
  rmSync(confFile, { force: true })
}

if (!existsSync(certFile) || !existsSync(keyFile)) {
  console.error('[cert] 证书生成失败')
  process.exit(1)
}
console.log(`[cert] ${certFile}\n[cert] ${keyFile}\n`)
void readFileSync
