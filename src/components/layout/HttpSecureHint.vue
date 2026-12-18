<template>
  <div v-if="visible" class="https-hint">
    <i class="pi pi-lock" aria-hidden="true" />
    <span class="text">
      当前是 http 打开，「跟读评分」用不了麦克风。换加密地址访问即可，首次会提示“连接不是私密连接”，点
      <b>继续前往</b> 就行。
    </span>
    <a class="go" :href="href">用 https 打开</a>
    <button class="close" type="button" aria-label="关闭提示" @click="dismiss">×</button>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { httpsHref, needsSecureHint } from '@/utils/web-secure'

const visible = ref(false)
const href = ref(httpsHref())

const KEY = 'zx-study:https-hint-dismissed'

function dismiss(): void {
  visible.value = false
  try {
    sessionStorage.setItem(KEY, '1')
  } catch {
    /* 隐私模式下忽略 */
  }
}

onMounted(() => {
  // 离线 App 里没有 HTTP 服务，也不需要 https 提示
  if ((window as unknown as { __zxOffline?: unknown }).__zxOffline) return
  if (!needsSecureHint()) return
  if (sessionStorage.getItem(KEY) === '1') return
  visible.value = true
  // 服务端可能改过 https 端口，能问到就以服务端配置为准
  void fetch('/api/web-config')
    .then((r) => (r.ok ? r.json() : null))
    .then((cfg: { httpsAvailable?: boolean; httpsPort?: number | null } | null) => {
      if (!cfg) return
      if (cfg.httpsAvailable === false) {
        visible.value = false
        return
      }
      if (cfg.httpsPort) href.value = httpsHref('', cfg.httpsPort)
    })
    .catch(() => {
      /* 拿不到就沿用默认端口 */
    })
})
</script>

<style scoped>
.https-hint {
  position: fixed;
  left: 50%;
  top: 12px;
  transform: translateX(-50%);
  z-index: 1200;
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: min(720px, 94vw);
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff7e6;
  border: 1px solid #ffd591;
  color: #874d00;
  box-shadow: 0 6px 20px rgb(0 0 0 / 12%);
  font-size: 13px;
  line-height: 1.5;
}

.text {
  flex: 1;
}

.go {
  flex: none;
  padding: 4px 10px;
  border-radius: 6px;
  background: #fa8c16;
  color: #fff;
  text-decoration: none;
  font-weight: 600;
}

.close {
  flex: none;
  border: 0;
  background: transparent;
  color: #874d00;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
}
</style>
