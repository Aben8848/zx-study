<template>
  <aside class="rail">
    <div class="brand">
      <div class="seal">
        <PandaAvatar :size="36" />
      </div>
      <div class="brand-text">
        <strong>{{ t.common.appName }}</strong>
        <small>{{ t.common.appSubtitle }}</small>
      </div>
    </div>

    <nav class="nav">
      <template v-for="group in groups" :key="group.key">
        <div class="group-label">{{ group.label }}</div>
        <RouterLink
          v-for="item in group.items"
          :key="item.key"
          :to="item.to"
          class="nav-item"
          :class="{ active: isActive(item.to) }"
          :title="item.label"
        >
          <span class="nav-icon" :style="{ background: item.tint }">{{ item.emoji }}</span>
          <span>{{ item.label }}</span>
          <em v-if="item.key === 'wrongbook' && wrongCount > 0" class="count">{{ wrongCount }}</em>
        </RouterLink>
      </template>
    </nav>

    <div class="rail-foot">
      <div class="user-card">
        <div class="avatar" :class="{ 'is-emoji': auth.currentUser?.avatar }">
          {{ auth.currentUser?.avatar || initial }}
        </div>
        <div class="user-meta">
          <strong>{{ auth.currentUser?.name ?? '—' }}</strong>
          <small>{{ gradeLabel }}</small>
        </div>
        <button class="switch" :title="t.auth.switchUser" @click="emit('switch-user')">
          <i class="pi pi-sign-out" />
        </button>
      </div>
      <p class="shortcut">{{ t.nav.hint }}</p>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { RouterLink } from 'vue-router'
import { wrongApi } from '@/api'
import { useAuthStore } from '@/stores/auth.store'
import { t } from '@/i18n'
import PandaAvatar from '@/components/rewards/PandaAvatar.vue'

const emit = defineEmits<{ (event: 'switch-user'): void }>()

const route = useRoute()
const auth = useAuthStore()
const wrongCount = ref(0)

const groups = computed(() => [
  {
    key: 'study',
    label: t.nav.groupStudy,
    items: [
      { key: 'home', label: t.nav.home, emoji: '🏠', tint: '#ffe4c8', to: '/home' },
      { key: 'offline', label: t.nav.offline, emoji: '📄', tint: '#e2f2ff', to: '/offline' },
      { key: 'practice', label: t.nav.practice, emoji: '✏️', tint: '#ffe8d4', to: '/practice/setup' },
      { key: 'exam', label: t.nav.exam, emoji: '⏰', tint: '#ffe1ea', to: '/exam' },
      { key: 'wrongbook', label: t.nav.wrongbook, emoji: '📚', tint: '#ece4ff', to: '/wrongbook' },
      { key: 'stats', label: t.nav.stats, emoji: '📊', tint: '#dff6e8', to: '/stats' },
      { key: 'play', label: t.nav.play, emoji: '🎮', tint: '#fff4c8', to: '/play' }
    ]
  },
  {
    key: 'manage',
    label: t.nav.groupManage,
    items: [
      { key: 'admin', label: t.nav.admin, emoji: '🗂️', tint: '#e6edff', to: '/admin/questions' },
      { key: 'settings', label: t.nav.settings, emoji: '⚙️', tint: '#f0ebe4', to: '/settings' }
    ]
  }
])

const initial = computed(() => auth.currentUser?.name?.slice(0, 1) ?? t.common.brandMark)
const gradeLabel = computed(() =>
  auth.currentUser ? t.common.gradeText(auth.currentUser.grade) : ''
)

function isActive(to: string): boolean {
  if (to === '/home') return route.path === '/home'
  return route.path.startsWith(to.split('/').slice(0, 2).join('/'))
}

async function refreshWrongCount(): Promise<void> {
  if (!auth.currentUser) return
  try {
    const summary = await wrongApi.summary(auth.currentUser.id)
    wrongCount.value = summary.unmastered
  } catch {
    wrongCount.value = 0
  }
}

onMounted(refreshWrongCount)
</script>

<style scoped>
.rail {
  width: var(--rail-width);
  flex-shrink: 0;
  background: var(--bg-sunken);
  color: var(--ink);
  display: flex;
  flex-direction: column;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 16px 12px;
}

.seal {
  width: 38px;
  height: 38px;
  border-radius: 14px;
  overflow: hidden;
  display: grid;
  place-items: center;
  background: linear-gradient(180deg, #ffffff, #fff3e2);
  border: 1.5px solid #ffe0bd;
  box-shadow: 0 2px 0 #f4d7b6;
}

.seal img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}

.brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.3;
}

.brand-text strong {
  font-family: var(--font-display);
  font-size: 15px;
  letter-spacing: 0.04em;
  color: #4a3a2e;
}

.brand-text small {
  color: var(--ink-faint);
  font-size: 11px;
}

.nav {
  flex: 1;
  padding: 4px 8px;
  overflow-y: auto;
}

.group-label {
  margin: 10px 8px 4px;
  font-size: 11px;
  letter-spacing: 0.16em;
  color: var(--ink-faint);
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 6px;
  padding: 7px 10px;
  border-radius: var(--radius-sm);
  color: var(--ink-soft);
  text-decoration: none;
  font-size: 13px;
  transition: background 0.1s ease, color 0.1s ease;
}

.nav-icon {
  width: 24px;
  height: 24px;
  border-radius: 9px;
  display: grid;
  place-items: center;
  font-size: 13px;
  flex-shrink: 0;
  line-height: 1;
}

.nav-item:hover {
  background: var(--accent-soft);
  color: var(--ink);
}

.nav-item.active {
  background: var(--accent-soft);
  color: var(--accent);
}

.nav-item.active i {
  opacity: 1;
}

.count {
  margin-left: auto;
  background: var(--danger);
  color: #ffffff;
  font-style: normal;
  font-size: 11px;
  min-width: 18px;
  height: 16px;
  padding: 0 5px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  font-family: var(--font-num);
}

.rail-foot {
  padding: 10px 12px 12px;
}

.user-card {
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--bg-raised);
  border-radius: var(--radius-sm);
  padding: 8px;
}

.avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--accent);
  color: var(--accent-contrast);
  font-size: 13px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.avatar.is-emoji {
  font-size: 17px;
}

.user-meta {
  display: flex;
  flex-direction: column;
  line-height: 1.25;
  min-width: 0;
}

.user-meta strong {
  font-size: 12.5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.user-meta small {
  font-size: 11px;
  color: var(--ink-faint);
}

.switch {
  margin-left: auto;
  width: 26px;
  height: 26px;
  border-radius: var(--radius-sm);
  border: none;
  background: transparent;
  color: var(--ink-soft);
  cursor: pointer;
  display: grid;
  place-items: center;
  transition: background 0.1s ease;
}

.switch i {
  font-size: var(--icon-size);
}

.switch:hover {
  background: var(--accent-soft);
  color: var(--ink);
}

.shortcut {
  margin: 8px 4px 0;
  font-size: 10.5px;
  line-height: 1.6;
  color: var(--ink-faint);
}

/* 平板/窄屏：先收窄侧栏，再在小屏退化为图标栏 */
@media (max-width: 1024px) {
  .rail {
    width: 168px;
  }

  .brand {
    padding: 12px 10px 10px;
  }

  .nav-item {
    padding: 8px 8px;
    font-size: 12.5px;
  }
}

@media (max-width: 760px) {
  .rail {
    width: 64px;
  }

  .brand {
    justify-content: center;
    padding: 12px 0;
  }

  .brand-text,
  .group-label,
  .user-meta,
  .shortcut {
    display: none;
  }

  .nav {
    padding: 4px 6px;
  }

  .nav-item {
    justify-content: center;
    gap: 0;
    padding: 10px 0;
  }

  .nav-item span {
    display: none;
  }

  .count {
    position: absolute;
    margin: -14px 0 0 20px;
  }

  .rail-foot {
    padding: 8px 6px 10px;
  }

  .user-card {
    flex-direction: column;
    gap: 6px;
    padding: 8px 4px;
  }

  .switch {
    margin-left: 0;
  }
}
</style>
