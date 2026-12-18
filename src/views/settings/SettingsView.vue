<template>
  <div class="page settings-page">
    <div class="page-bar">
      <h1 class="page-bar-title">{{ t.nav.settings }}</h1>
      <span class="muted small">{{ t.nav.settingsDesc }}</span>
    </div>

    <div class="settings-grid">
      <section class="paper-card">
        <h2 class="section-title">{{ t.settings.voiceTitle }}</h2>
        <label class="row-field">
          <span>{{ t.settings.engine }}</span>
          <Select
            :model-value="provider"
            :options="voiceOptions"
            option-label="label"
            option-value="value"
            size="small"
            @update:model-value="onProviderChange"
          />
        </label>
        <label class="row-field">
          <span>{{ t.settings.englishGrade }}</span>
          <Select
            :model-value="englishGrade"
            :options="gradeOptions"
            option-label="label"
            option-value="value"
            size="small"
            @update:model-value="onEnglishGradeChange"
          />
        </label>
        <p class="hint">{{ t.settings.voiceHint }}</p>
      </section>

      <section class="paper-card">
        <h2 class="section-title">{{ t.settings.practiceTitle }}</h2>
        <label class="row-field">
          <span>{{ t.practice.subject }}</span>
          <Select v-model="defaults.subjectName" :options="subjectOptions" size="small" />
        </label>
        <label class="row-field">
          <span>{{ t.practice.grade }}</span>
          <Select
            v-model="defaults.grade"
            :options="gradeOptions"
            option-label="label"
            option-value="value"
            size="small"
          />
        </label>
        <label class="row-field">
          <span>{{ t.practice.count }}</span>
          <SelectButton v-model="defaults.count" :options="countOptions" :allow-empty="false" />
        </label>
        <label class="row-field">
          <span>{{ t.practice.difficulties }}</span>
          <SelectButton
            v-model="defaults.difficulty"
            :options="difficultyOptions"
            option-label="label"
            option-value="value"
            :allow-empty="false"
          />
        </label>
        <div class="row-actions">
          <Button size="small" :label="t.settings.savePractice" @click="savePractice" />
          <Button size="small" text :label="t.settings.startPractice" @click="startPractice" />
        </div>
      </section>

      <section class="paper-card">
        <h2 class="section-title">{{ t.settings.bankTitle }}</h2>
        <div class="bank-grid">
          <div class="bank-tile">
            <span class="label">{{ t.settings.bankTotal }}</span>
            <strong>{{ totalQuestions }}</strong>
          </div>
          <div v-for="item in typeStats" :key="item.type" class="bank-tile slim">
            <span class="label">{{ t.common.questionTypes[item.type] }}</span>
            <strong>{{ item.count }}</strong>
          </div>
        </div>
        <p class="hint">{{ t.settings.bankHint }}</p>
      </section>

      <section class="paper-card">
        <h2 class="section-title">外观与奖励</h2>
        <label class="row-field">
          <span>护眼底色</span>
          <SelectButton
            :model-value="reward.paper"
            :options="paperOptions"
            option-label="label"
            option-value="value"
            :allow-empty="false"
            @update:model-value="onPaperChange"
          />
        </label>
        <label class="row-field">
          <span>熊猫庆祝动画</span>
          <ToggleSwitch :model-value="reward.anim" @update:model-value="onAnimChange" />
        </label>
        <label class="row-field">
          <span>庆祝音效</span>
          <ToggleSwitch :model-value="reward.sound" @update:model-value="onSoundChange" />
        </label>
        <div class="reward-strip">
          <span class="reward-face">🐼</span>
          <div class="reward-money">
            <strong class="num">{{ reward.total }}</strong> 道题 · ⭐ {{ reward.stars }} · {{ reward.currentTier.tier }}
          </div>
          <Button size="small" text label="重新开始" @click="resetReward" />
        </div>
        <p class="hint">
          每做满 30 道题，熊猫会出来鼓掌一次，并送你一枚印章和新称号；30 / 150 / 300 题是大关卡，星星更多。
        </p>
      </section>

      <section class="paper-card">
        <h2 class="section-title">导出与打印</h2>
        <div class="about-rows">
          <div class="about-row"><span>PDF / 打印</span><strong>打印对话框里选「另存为 PDF」或无线打印机</strong></div>
          <div class="about-row"><span>Word 文件位置</span><strong>下载/正贤学习</strong></div>
          <div class="about-row"><span>分享到微信</span><strong>导出后点「分享/转发」</strong></div>
        </div>
        <p class="hint">
          线下学习、练习结果里的「打印」都会先打开打印预览页，那里有「打印 / 导出 PDF」和「导出 Word」两个按钮。
          导出的 Word 是标准 docx，可以用 WPS、Word 或腾讯文档打开继续编辑。
        </p>
      </section>

      <section class="paper-card">
        <h2 class="section-title">{{ t.settings.aboutTitle }}</h2>
        <div class="about-rows">
          <div class="about-row"><span>{{ t.settings.version }}</span><strong>{{ version }}</strong></div>
          <div class="about-row"><span>{{ t.settings.mode }}</span><strong>{{ runtime }}</strong></div>
          <div class="about-row"><span>{{ t.settings.user }}</span><strong>{{ auth.currentUser?.name ?? '—' }}</strong></div>
        </div>
        <div class="row-actions">
          <Button size="small" outlined icon="pi pi-refresh" :label="t.settings.reload" @click="reload" />
          <Button size="small" outlined icon="pi pi-microphone" :label="t.settings.probe" @click="openProbe" />
        </div>
        <p class="hint">{{ t.settings.aboutHint }}</p>
      </section>
    </div>

    <Toast position="bottom-right" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import Select from 'primevue/select'
import SelectButton from 'primevue/selectbutton'
import Button from 'primevue/button'
import Toast from 'primevue/toast'
import ToggleSwitch from 'primevue/toggleswitch'
import { useToast } from 'primevue/usetoast'
import { questionApi } from '@/api'
import { useAuthStore } from '@/stores/auth.store'
import { useRewardStore, type PaperTone } from '@/stores/reward.store'
import { useSpeech, type SpeechProvider } from '@/speech/useSpeech'
import { readEnglishGrade, readPracticeDefaults, writeEnglishGrade, writePracticeDefaults } from '@/utils/app-settings'
import { t } from '@/i18n'
import { DIFFICULTY_LABELS, STAGE_CONFIG } from '@shared/constants'
import type { QuestionType } from '@shared/types'

const router = useRouter()
const toast = useToast()
const auth = useAuthStore()
const reward = useRewardStore()
const { provider, setProvider } = useSpeech()

const stored = readPracticeDefaults()
const defaults = reactive({
  subjectName: stored.subjectName,
  grade: stored.grade,
  count: stored.count,
  difficulty: stored.difficulty
})
const englishGrade = ref(readEnglishGrade(stored.saved ? stored.grade : (auth.currentUser?.grade ?? 1)))

const gradeOptions = STAGE_CONFIG.primary.grades.map((item) => ({ label: t.common.gradeText(item), value: item }))
const subjectOptions = ['语文', '数学', '英语']
const countOptions = [10, 20, 30, 50]
const difficultyOptions = [
  { label: t.practice.unlimited, value: 0 },
  ...Object.entries(DIFFICULTY_LABELS).map(([value, label]) => ({ label, value: Number(value) }))
]
const paperOptions: { label: string; value: PaperTone }[] = [
  { label: '暖米黄', value: 'cream' },
  { label: '浅豆绿', value: 'mint' },
  { label: '纯白', value: 'white' }
]
const voiceOptions = [
  { label: t.common.speech.system, value: 'system' },
  { label: t.common.speech.edge, value: 'edge' }
]

const typeStats = ref<{ type: QuestionType; count: number }[]>([])
const totalQuestions = computed(() => typeStats.value.reduce((sum, item) => sum + item.count, 0))
const version = '0.1.2 · 离线版'
const runtime = (window as unknown as { __zxOffline?: unknown }).__zxOffline ? '离线 App（不联网）' : '网页版'

function onPaperChange(value: PaperTone): void {
  reward.setPaper(value)
}

function onAnimChange(value: boolean): void {
  reward.setAnim(value)
}

function onSoundChange(value: boolean): void {
  reward.setSound(value)
}

function resetReward(): void {
  reward.reset()
  toast.add({ severity: 'success', summary: '熊猫印章已清零，重新开始收集', life: 2000 })
}

function onProviderChange(value: SpeechProvider): void {
  setProvider(value)
}

function onEnglishGradeChange(value: number): void {
  englishGrade.value = value
  writeEnglishGrade(value)
}

function savePractice(): void {
  writePracticeDefaults({ ...defaults })
  toast.add({ severity: 'success', summary: t.settings.saved, life: 1800 })
}

function startPractice(): void {
  savePractice()
  void router.push('/practice/setup')
}

function reload(): void {
  location.reload()
}

function openProbe(): void {
  location.hash = ''
  window.location.href = '/probe.html?asr=1'
}

onMounted(async () => {
  try {
    typeStats.value = await questionApi.typeStats({})
  } catch {
    typeStats.value = []
  }
})
</script>

<style scoped>
.settings-page {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.settings-grid {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  align-content: start;
}

@media (max-width: 1150px) {
  .settings-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.paper-card {
  padding: 11px 13px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.row-field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12.5px;
  color: var(--ink-soft);
}

.row-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.hint {
  margin: 0;
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--ink-faint);
}

.bank-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}

.bank-tile {
  background: var(--bg-sunken);
  border-radius: var(--radius-sm);
  padding: 6px 9px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.bank-tile .label {
  font-size: 11px;
  color: var(--ink-faint);
}

.bank-tile strong {
  font-family: var(--font-num);
  font-size: 16px;
  color: var(--ink);
}

.bank-tile.slim strong {
  font-size: 15px;
}

.reward-strip {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border-radius: 14px;
  background: linear-gradient(120deg, #fff6e5, #ffeede);
  border: 1.5px solid #ffdcb8;
  font-size: 12.5px;
  color: #8a5a24;
}

.reward-face {
  font-size: 20px;
}

.reward-money {
  flex: 1;
  min-width: 0;
}

.reward-money strong {
  color: #d2571d;
  font-size: 15px;
}

.about-rows {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12.5px;
  color: var(--ink-soft);
}

.about-row {
  display: flex;
  justify-content: space-between;
}

.about-row strong {
  color: var(--ink);
  font-weight: 500;
}
</style>
