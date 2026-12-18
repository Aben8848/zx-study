<template>
  <div class="page">
    <header class="page-head">
      <div>
        <p class="page-eyebrow">STUDY DESK</p>
        <h1 class="page-title">{{ greeting }}</h1>
        <p class="page-desc">{{ t.home.subtitle }}</p>
      </div>
      <div class="head-actions">
        <Button
          :label="t.home.quickPractice"
          icon="pi pi-pencil"
          size="small"
          @click="router.push('/practice/setup')"
        />
        <Button
          :label="t.home.quickExam"
          icon="pi pi-clock"
          size="small"
          outlined
          @click="router.push('/exam')"
        />
      </div>
    </header>

    <div class="home-cols">
      <div class="home-main">
    <section class="panda-card">
      <div class="panda-face">
        <PandaAvatar :size="42" />
        <span class="panda-bubble">嗨！</span>
      </div>
      <div class="panda-main">
        <div class="panda-line">
          <strong>
            再练 <em class="num">{{ reward.toNext }}</em> 道，熊猫就来给你鼓掌！
          </strong>
          <span class="panda-pill">⭐ {{ reward.stars }}</span>
        </div>
        <div class="panda-track">
          <span class="panda-fill" :style="{ width: `${reward.progress}%` }" />
          <span class="panda-mark" style="left: 33%">🐾</span>
          <span class="panda-mark" style="left: 66%">🐾</span>
          <span class="panda-mark" style="left: 100%">🎉</span>
        </div>
        <small class="panda-note">
          已累计完成 <b class="num">{{ reward.total }}</b> 道题 · 熊猫印章
          <b class="num">{{ reward.cleared }}</b> 枚 · 当前称号「{{ reward.currentTier.tier }}」
          <template v-if="reward.nextTier"> · 下一个称号「{{ reward.nextTier.tier }}」</template>
        </small>
      </div>
    </section>

    <section class="stat-grid">
      <div class="stat-tile">
        <div class="label">📘 {{ t.home.todayPractice }}</div>
        <div class="value">{{ overview?.practiceCount ?? 0 }}</div>
        <div class="foot">{{ t.common.units.times }}</div>
      </div>
      <div class="stat-tile">
        <div class="label">✏️ {{ t.home.todayAnswered }}</div>
        <div class="value">{{ overview?.answeredCount ?? 0 }}</div>
        <div class="foot">{{ t.home.tagPractice }} + {{ t.home.tagExam }}</div>
      </div>
      <div class="stat-tile">
        <div class="label">🎯 {{ t.home.todayAccuracy }}</div>
        <div class="value">{{ overview?.accuracy ?? 0 }}<span class="percent">%</span></div>
        <div class="foot">{{ t.common.correctCountText(overview?.correctCount ?? 0) }}</div>
      </div>
      <div class="stat-tile">
        <div class="label">⏳ {{ t.home.todayMinutes }}</div>
        <div class="value">{{ overview?.studyMinutes ?? 0 }}</div>
        <div class="foot">{{ t.common.units.minute }}</div>
      </div>
    </section>

    <IncentivePanel class="incentive-panel" />

    <section class="block">
      <div class="spread">
        <h2 class="section-title">{{ t.home.subjectTitle }}</h2>
        <span class="muted small">{{ t.home.subjectHint }}</span>
      </div>
      <div class="subject-grid">
        <button
          v-for="subject in subjects"
          :key="subject.id"
          class="subject-card"
          :style="{ '--subject-color': styleOf(subject.name).color, '--subject-soft': styleOf(subject.name).soft }"
          @click="startPractice(subject.id)"
        >
          <span class="subject-icon">{{ styleOf(subject.name).emoji }}</span>
          <span class="subject-info">
            <strong>{{ subject.name }}</strong>
            <small>
              {{
                subjectCounts[subject.id]
                  ? t.home.questionsAvailable(subjectCounts[subject.id])
                  : t.home.noQuestionData
              }}
            </small>
          </span>
          <span class="subject-go">开始 ›</span>
        </button>

        <button
          v-if="hasChinese"
          class="subject-card character-card"
          :style="{
            '--subject-color': styleOf('语文').color,
            '--subject-soft': styleOf('语文').soft
          }"
          @click="router.push('/character')"
        >
          <span class="subject-icon">🈶</span>
          <span class="subject-info">
            <strong>{{ t.character.entry }}</strong>
            <small>{{ t.character.entryHint }}</small>
          </span>
          <span class="subject-go">开始 ›</span>
        </button>

        <button
          v-if="hasEnglish"
          class="subject-card"
          :style="{
            '--subject-color': styleOf('英语').color,
            '--subject-soft': styleOf('英语').soft
          }"
          @click="router.push('/english/listening')"
        >
          <span class="subject-icon">🎧</span>
          <span class="subject-info">
            <strong>{{ t.english.entry }}</strong>
            <small>{{ t.english.entryHint }}</small>
          </span>
          <span class="subject-go">开始 ›</span>
        </button>
      </div>
    </section>

      </div>

      <aside class="home-side">
        <section class="paper-card panel">
        <div class="spread">
          <h2 class="section-title">{{ t.home.recentTitle }}</h2>
          <Button
            :label="t.home.viewAll"
            text
            size="small"
            @click="router.push('/stats')"
          />
        </div>

        <div v-if="recent.length === 0" class="empty-state compact">
          <i class="pi pi-history" />
          <div class="title">{{ t.home.recentEmpty }}</div>
          <div class="hint">{{ t.home.recentEmptyHint }}</div>
        </div>

        <ul v-else class="recent-list">
          <li v-for="item in recent" :key="`${item.type}-${item.id}`" class="recent-item">
            <span class="tag" :class="item.type">{{ item.type === 'exam' ? t.home.tagExam : t.home.tagPractice }}</span>
            <div class="recent-main">
              <strong>{{ item.title }}</strong>
              <small class="muted">
                {{ item.questionCount }} {{ t.common.units.question }} ·
                {{ t.home.accuracyTag(item.accuracy) }} ·
                {{ item.durationSec ? t.home.minutesShort(Math.max(1, Math.round(item.durationSec / 60))) : '—' }}
              </small>
            </div>
            <span class="recent-time num">{{ shortTime(item.finishedAt) }}</span>
          </li>
        </ul>
      </section>

        <section class="paper-card panel wrong-panel">
          <h2 class="section-title">{{ t.home.wrongTitle }}</h2>
          <template v-if="wrongSummary && wrongSummary.unmastered > 0">
            <p class="wrong-count">
              <span class="num">{{ wrongSummary.unmastered }}</span>
              <span>{{ t.common.units.question }}</span>
            </p>
            <p class="muted small">{{ t.home.wrongHint(wrongSummary.unmastered) }}</p>
            <Button
              :label="t.home.quickWrong"
              icon="pi pi-bookmark"
              size="small"
              severity="danger"
              outlined
              class="full"
              @click="router.push('/wrongbook')"
            />
          </template>
          <p v-else class="muted small all-clear">
            <i class="pi pi-check-circle" /> {{ t.home.wrongAllClear }}
          </p>
        </section>

        <section class="paper-card panel">
          <h2 class="section-title">{{ t.home.tipsTitle }}</h2>
          <ol class="tips">
            <li>{{ t.home.tip1 }}</li>
            <li>{{ t.home.tip2 }}</li>
            <li>{{ t.home.tip3 }}</li>
          </ol>
        </section>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import { contentApi, examApi, practiceApi, questionApi, statsApi, wrongApi } from '@/api'
import { useAuthStore } from '@/stores/auth.store'
import { t } from '@/i18n'
import { SUBJECT_STYLE } from '@shared/constants'
import IncentivePanel from '@/components/incentive/IncentivePanel.vue'
import PandaAvatar from '@/components/rewards/PandaAvatar.vue'
import { useRewardStore } from '@/stores/reward.store'
import type { HistoryItem, StatsOverview, Subject } from '@shared/types'

const router = useRouter()
const auth = useAuthStore()
const reward = useRewardStore()

const overview = ref<StatsOverview | null>(null)
const subjects = ref<Subject[]>([])
const hasChinese = computed(() => subjects.value.some((item) => item.name === '语文'))
const hasEnglish = computed(() => subjects.value.some((item) => item.name === '英语'))
const subjectCounts = ref<Record<number, number>>({})
const wrongSummary = ref<{ unmastered: number } | null>(null)
const recent = ref<HistoryItem[]>([])

const greeting = computed(() =>
  t.home.greeting(auth.currentUser?.name ?? t.common.studentFallback)
)

const SUBJECT_EMOJI: Record<string, string> = {
  语文: '📖',
  数学: '🔢',
  英语: '🔤'
}

function styleOf(name: string): { icon: string; emoji: string; color: string; soft: string } {
  const base = SUBJECT_STYLE[name] ?? { icon: 'pi pi-circle', color: '#1f6f5c', soft: '#dfeee9' }
  return { ...base, emoji: SUBJECT_EMOJI[name] ?? '📚' }
}

function shortTime(value: string | null): string {
  if (!value) return '—'
  return value.slice(5, 16)
}

function startPractice(subjectId: number): void {
  router.push({ path: '/practice/setup', query: { subject: String(subjectId) } })
}

async function load(): Promise<void> {
  if (!auth.currentUser) return
  const userId = auth.currentUser.id
  const grade = auth.currentUser.grade

  const [overviewData, subjectList, wrong, practices, exams] = await Promise.allSettled([
    statsApi.overview(userId),
    contentApi.subjects(grade),
    wrongApi.summary(userId),
    practiceApi.list(userId, 5),
    examApi.records(userId, 5)
  ])

  if (overviewData.status === 'fulfilled') overview.value = overviewData.value
  if (subjectList.status === 'fulfilled') subjects.value = subjectList.value
  if (wrong.status === 'fulfilled') wrongSummary.value = wrong.value

  const merged: HistoryItem[] = []
  if (practices.status === 'fulfilled') merged.push(...practices.value)
  if (exams.status === 'fulfilled') merged.push(...exams.value)
  recent.value = merged
    .filter((item) => item.finishedAt)
    .sort((a, b) => String(b.finishedAt).localeCompare(String(a.finishedAt)))
    .slice(0, 5)

  const counts: Record<number, number> = {}
  await Promise.all(
    subjects.value.map(async (subject) => {
      try {
        const stats = await questionApi.typeStats({ subjectId: subject.id, grade })
        counts[subject.id] = stats.reduce((sum, item) => sum + item.count, 0)
      } catch {
        counts[subject.id] = 0
      }
    })
  )
  subjectCounts.value = counts
}

onMounted(load)
</script>

<style scoped>
.head-actions {
  display: flex;
  gap: 10px;
}

.percent {
  font-size: 15px;
  margin-left: 2px;
  color: var(--ink-faint);
}

.small {
  font-size: 12px;
}

.block {
  margin-top: 0;
}

.incentive-panel {
  margin-top: 0;
  padding: 10px 14px;
}

.incentive-panel :deep(.growth-value) {
  font-size: 24px;
}

.incentive-panel :deep(.metrics) {
  padding-top: 6px;
}

.incentive-panel :deep(.metric dd) {
  font-size: 16px;
}

.incentive-panel :deep(.panel) {
  gap: 7px;
}

.subject-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-top: 8px;
}

.subject-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
  border-radius: var(--radius);
  border: 1px solid transparent;
  background: var(--bg-raised);
  cursor: pointer;
  text-align: left;
  transition: background 0.1s ease, border-color 0.1s ease;
  position: relative;
  overflow: hidden;
}

.subject-card::after {
  content: '';
  position: absolute;
  right: -24px;
  top: -24px;
  width: 96px;
  height: 96px;
  border-radius: 50%;
  background: var(--subject-color);
  opacity: 0.06;
}

.subject-card:hover {
  background: var(--accent-soft);
  border-color: var(--line);
}

.subject-icon {
  width: 34px;
  height: 34px;
  border-radius: var(--radius);
  background: var(--subject-color);
  color: #ffffff;
  display: grid;
  place-items: center;
  font-size: var(--icon-size);
  flex-shrink: 0;
}

.subject-info {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.subject-info strong {
  font-family: var(--font-display);
  font-size: 19px;
  letter-spacing: 0.06em;
}

.subject-info small {
  font-size: 12px;
  color: var(--ink-faint);
}

.subject-arrow {
  margin-left: auto;
  font-size: 12px;
  color: var(--ink-faint);
}

.lower-grid {
  display: grid;
  grid-template-columns: 1.55fr 1fr;
  gap: 16px;
  margin-top: 18px;
}

.panel {
  padding: 16px 22px;
}

.panel .spread {
  margin-bottom: 10px;
}

.recent-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}

.recent-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 2px;
}

.recent-item + .recent-item {
  border-top: 1px solid var(--line);
}

.tag {
  font-size: 10.5px;
  letter-spacing: 0.08em;
  padding: 3px 7px;
  border-radius: var(--radius-sm);
  flex-shrink: 0;
}

.tag.practice {
  background: var(--accent-soft);
  color: var(--accent);
}

.tag.exam {
  background: var(--accent-soft);
  color: var(--accent);
}

.recent-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.recent-main strong {
  font-size: 13px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.recent-time {
  margin-left: auto;
  font-size: 11.5px;
  color: var(--ink-faint);
  flex-shrink: 0;
}

.side-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.wrong-panel .wrong-count {
  margin: 6px 0 2px;
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.wrong-count .num {
  font-size: 40px;
  line-height: 1;
  color: var(--accent);
}

.wrong-count span {
  font-size: 12px;
  color: var(--ink-faint);
}

.full {
  width: 100%;
  margin-top: 12px;
}

.all-clear {
  margin: 8px 0 0;
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--success);
}

.tips {
  margin: 10px 0 0 18px;
  padding: 0;
  font-size: 12.5px;
  color: var(--ink-soft);
  line-height: 1.85;
}

.tips li {
  margin-bottom: 4px;
}

.empty-state.compact {
  padding: 28px 12px;
}

/* ---------- 童趣：熊猫进度卡 ---------- */
.panda-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 14px 6px 8px;
  border-radius: 20px;
  background: linear-gradient(120deg, #fff6e3 0%, #ffeedd 58%, #ffe7f0 100%);
  border: 2px solid #ffd9b0;
  box-shadow: 0 3px 0 #f7dcbe, 0 18px 30px -26px rgba(150, 92, 30, 0.7);
  position: relative;
  overflow: hidden;
}

.panda-card::after {
  content: '';
  position: absolute;
  right: -34px;
  top: -50px;
  width: 140px;
  height: 140px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 201, 60, 0.4), transparent 68%);
  pointer-events: none;
}

.panda-face {
  position: relative;
  flex-shrink: 0;
}

.panda-bubble {
  position: absolute;
  top: -8px;
  right: -14px;
  padding: 1px 6px;
  font-size: 10px;
  color: #c4691f;
  background: #ffffff;
  border: 1.5px solid #ffd9b0;
  border-radius: 10px;
  white-space: nowrap;
}

.panda-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.panda-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.panda-line strong {
  font-size: 14.5px;
  font-weight: 600;
  color: #7a4a1a;
}

.panda-line em {
  font-style: normal;
  font-size: 18px;
  font-weight: 700;
  color: #f26419;
}

.panda-pill {
  flex-shrink: 0;
  padding: 2px 10px;
  font-size: 12px;
  font-weight: 600;
  color: #c4691f;
  background: #ffffff;
  border: 1.5px solid #ffd9b0;
  border-radius: 999px;
}

.panda-track {
  position: relative;
  height: 10px;
  border-radius: 999px;
  background: #ffeedd;
  border: 1.5px solid #ffd9b0;
}

.panda-fill {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  border-radius: 999px;
  background: linear-gradient(90deg, #ffd166, #ff8a3d);
  transition: width 0.45s cubic-bezier(0.3, 1.4, 0.5, 1);
}

.panda-mark {
  position: absolute;
  top: 50%;
  transform: translate(-50%, -50%);
  font-size: 11px;
  opacity: 0.75;
  line-height: 1;
}

.panda-note {
  font-size: 11.5px;
  color: #a97b4a;
}

.panda-note b {
  color: #d2571d;
  font-weight: 600;
}

/* ---------- 童趣：学科卡 ---------- */
.subject-card {
  padding: 7px 12px;
  border-radius: 18px;
  background: linear-gradient(135deg, var(--subject-soft) 0%, #ffffff 72%);
  border: 2px solid color-mix(in srgb, var(--subject-color) 18%, #ffffff);
  box-shadow: 0 3px 0 rgba(180, 140, 100, 0.12);
  transition: transform 0.14s ease, box-shadow 0.14s ease;
}

.subject-card:hover {
  transform: translateY(-2px);
  background: linear-gradient(135deg, var(--subject-soft) 0%, #ffffff 72%);
  border-color: color-mix(in srgb, var(--subject-color) 34%, #ffffff);
  box-shadow: 0 6px 0 rgba(180, 140, 100, 0.14);
}

.subject-card:active {
  transform: translateY(1px);
  box-shadow: 0 1px 0 rgba(180, 140, 100, 0.14);
}

.subject-icon {
  width: 36px;
  height: 36px;
  border-radius: 14px;
  background: #ffffff;
  border: 2px solid color-mix(in srgb, var(--subject-color) 30%, #ffffff);
  color: var(--subject-color);
  font-size: 18px;
  box-shadow: 0 2px 0 rgba(180, 140, 100, 0.16);
}

.subject-info strong {
  font-size: 16.5px;
  color: #4a3a2e;
}

.subject-info small {
  font-size: 11px;
}

.subject-go {
  margin-left: auto;
  padding: 3px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  color: var(--subject-color);
  background: #ffffff;
  border: 1.5px solid color-mix(in srgb, var(--subject-color) 26%, #ffffff);
  white-space: nowrap;
}

.subject-card::after {
  opacity: 0.1;
}

@media (max-width: 1180px) {
  .subject-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .lower-grid {
    grid-template-columns: 1fr;
  }
}

.home-cols {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 330px;
  gap: 12px;
  align-items: start;
}

.home-main,
.home-side {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.home-side .panel {
  padding: 12px 14px;
  gap: 8px;
}

.home-side .tips {
  font-size: 12px;
  line-height: 1.55;
  gap: 4px;
  padding-left: 16px;
}

.home-side .recent-item {
  padding: 6px 0;
}

@media (max-width: 1100px) {
  .home-cols {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
