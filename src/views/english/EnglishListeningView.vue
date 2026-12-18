<template>
  <div class="page english-page">
    <div class="page-bar">
      <h1 class="page-bar-title">{{ t.english.title }}</h1>
      <span class="muted small">{{ t.english.desc }}</span>
      <div class="head-actions">
        <Select
          :model-value="provider"
          :options="voiceOptions"
          option-label="label"
          option-value="value"
          size="small"
          @update:model-value="onProviderChange"
        />
        <Select
          :model-value="grade"
          :options="gradeOptions"
          option-label="label"
          option-value="value"
          size="small"
          @update:model-value="onGradeChange"
        />
      </div>
    </div>

    <div class="listen-grid">
      <section class="paper-card word-panel">
        <div class="spread word-head">
          <h2 class="section-title">{{ t.english.wordList }}</h2>
          <span class="muted small">{{ t.english.wordCount(words.length) }}</span>
        </div>

        <div v-if="loadingWords" class="empty-state compact">
          <i class="pi pi-spin pi-spinner" />
        </div>
        <div v-else-if="words.length === 0" class="empty-state compact">
          <i class="pi pi-volume-off" />
          <div class="title">{{ t.english.empty }}</div>
        </div>
        <div v-else class="word-list">
          <button
            v-for="item in pageWords"
            :key="item.id"
            type="button"
            class="word-row"
            :class="{ active: current?.word.id === item.id }"
            @click="playWord(item)"
          >
            <span class="word-main">
              <strong>{{ item.word }}</strong>
              <small v-if="item.phonetic && item.phonetic !== '-'">{{ item.phonetic }}</small>
            </span>
            <span class="word-meaning">{{ item.meaning }}</span>
            <i class="pi pi-volume-up" />
          </button>
        </div>

        <div v-if="pageCount > 1" class="word-pager">
          <button type="button" class="pager-btn" :disabled="page === 0" @click="gotoPage(0)">首页</button>
          <button type="button" class="pager-btn" :disabled="page === 0" @click="gotoPage(page - 1)">上一页</button>
          <span class="pager-info">{{ page + 1 }} / {{ pageCount }}</span>
          <button
            type="button"
            class="pager-btn"
            :disabled="page >= pageCount - 1"
            @click="gotoPage(page + 1)"
          >
            下一页
          </button>
          <button
            type="button"
            class="pager-btn"
            :disabled="page >= pageCount - 1"
            @click="gotoPage(pageCount - 1)"
          >
            尾页
          </button>
        </div>
      </section>

      <section class="paper-card quiz-panel">
        <div class="quiz-head">
          <SelectButton
            :model-value="mode"
            :options="modeOptions"
            option-label="label"
            option-value="value"
            :allow-empty="false"
            size="small"
            @update:model-value="onModeChange"
          />
        </div>

        <template v-if="!finished && current">
          <div class="quiz-meta">
            <span class="quiz-step num">{{ t.english.progress(index + 1, quiz.length) }}</span>
            <span class="quiz-left">{{ t.english.remaining(pool.length) }}</span>
            <span class="quiz-score">{{ t.english.score(score, quiz.length) }}</span>
          </div>

          <button type="button" class="play-btn" :class="{ playing: speaking || loading }" @click="playCurrent">
            <i v-if="loading" class="pi pi-spin pi-spinner" />
            <i v-else class="pi pi-volume-up" />
            <span>{{ loading ? t.english.synthesizing : t.english.listen }}</span>
          </button>

          <p class="engine-tag" :class="{ warn: lastError }">
            {{ engineLabel }}
          </p>
          <p v-if="voicesLoaded && provider === 'system' && !systemHasEnglish" class="engine-tag warn">
            {{ t.english.systemNoEnglish }}
          </p>

          <p class="quiz-prompt">{{ promptText }}</p>

          <div v-if="isChoiceMode" class="option-grid">
            <button
              v-for="(option, optionIndex) in current.options"
              :key="option.label"
              type="button"
              class="listen-option"
              :class="[optionClass(optionIndex), { 'is-long': mode === 'sentence' }]"
              :disabled="picked !== null"
              @click="selectOption(optionIndex)"
            >
              <span class="option-letter">{{ LETTERS[optionIndex] }}</span>
              <span class="option-label">{{ option.label }}</span>
              <i v-if="picked !== null && option.correct" class="pi pi-check" />
              <i v-else-if="picked === optionIndex" class="pi pi-times" />
            </button>
          </div>

          <div v-else-if="mode === 'dictation'" class="dictation">
            <div v-if="!dictationChecked" class="dictation-input-row">
              <input
                ref="dictationInput"
                v-model="dictation"
                type="text"
                class="dictation-input"
                :placeholder="t.english.dictationPlaceholder"
                @keydown.enter="onDictationEnter"
              />
              <Button
                size="small"
                :label="t.english.submit"
                @click="checkDictation"
              />
            </div>
            <div v-else class="dictation-result" :class="dictationCorrect ? 'ok' : 'bad'">
              <span>{{ dictationCorrect ? t.english.correct : `${t.english.wrong} · ${t.english.answer} ${current.word.word}` }}</span>
              <Button size="small" :label="isLast ? t.english.finish : t.english.next" @click="next" />
            </div>
          </div>

          <div v-else class="speaking">
            <p class="speaking-target">{{ speakTarget }}</p>
            <div class="speaking-actions">
              <Button
                icon="pi pi-volume-up"
                size="small"
                outlined
                :label="t.english.listenOriginal"
                @click="playCurrent"
              />
              <Button
                v-if="recordState !== 'recording'"
                icon="pi pi-microphone"
                size="small"
                :disabled="starting || asrBusy || !asrChecked"
                :label="starting ? t.english.starting : recordState === 'ready' ? t.english.retryRecord : t.english.startRecord"
                @click="startRecording"
              />
              <Button
                v-else
                icon="pi pi-stop-circle"
                size="small"
                severity="danger"
                :label="t.english.stopRecord"
                @click="stopRecording"
              />
              <Button
                :icon="playingRecord ? 'pi pi-pause' : 'pi pi-play'"
                size="small"
                outlined
                :disabled="!recordUrl || recordState === 'recording'"
                :label="playingRecord ? t.english.pauseRecord : t.english.playRecord"
                @click="togglePlayRecording"
              />
            </div>

            <div class="speaking-note-slot">
              <div v-if="recordState === 'ready' && recordUrl" class="speaking-note hint">
                {{ t.english.recordHint }}
              </div>
              <div v-else-if="recordState === 'idle' && !recordUrl" class="speaking-note hint">
                {{ t.english.recordIdleHint }}
              </div>
              <div v-if="recordState === 'recording'" class="speaking-note">{{ t.english.recordingWithTime(recordSeconds) }}</div>
              <div v-else-if="asrBusy" class="speaking-note">{{ t.english.asrAnalyzing }}</div>
              <div v-else-if="recordError" class="speaking-note bad">{{ recordError }}</div>
              <div v-else-if="transcript" class="speaking-note">
                {{ t.english.recognized(transcript) }}
              </div>
              <div v-else-if="recognitionNote" class="speaking-note">{{ recognitionNote }}</div>
            </div>

            <div class="speaking-score-slot">
              <div v-if="similarityScore !== null" class="speaking-score" :class="similarityScore >= 70 ? 'ok' : 'bad'">
                {{ t.english.similarity(similarityScore) }}
              </div>
            </div>

            <Button
              v-if="recordState !== 'recording'"
              size="small"
              :disabled="asrBusy"
              :label="isLast ? t.english.finish : t.english.next"
              @click="next"
            />
          </div>

          <div v-if="mode !== 'dictation' && mode !== 'speaking'" class="feedback-slot">
            <div v-if="picked !== null" class="feedback" :class="isCorrect ? 'ok' : 'bad'">
              <span class="feedback-text">
                {{ isCorrect ? t.english.correct : `${t.english.wrong} · ${t.english.answer} ${correctLabel}` }}
              </span>
              <Button size="small" :label="isLast ? t.english.finish : t.english.next" @click="next" />
            </div>
          </div>

          <p class="quiz-hint">{{ t.english.hint }}</p>
        </template>

        <div v-else-if="finished && quiz.length > 0" class="quiz-done">
          <i class="pi pi-check-circle" />
          <strong>{{ t.english.roundDone(score, quiz.length) }}</strong>
          <p v-if="pool.length > 0" class="muted small">
            {{ t.english.remaining(pool.length) }}
          </p>
          <template v-else>
            <p class="muted small">{{ t.english.allDone }}</p>
          </template>
          <Button
            v-if="pool.length > 0"
            size="small"
            :label="t.english.nextRound"
            @click="startRound"
          />
          <Button v-else size="small" :label="t.english.restartAll" @click="restartAll" />
        </div>

        <div v-else-if="!loadingWords" class="empty-state compact">
          <i class="pi pi-volume-off" />
          <div class="title">{{ t.english.empty }}</div>
        </div>

        <div v-else class="empty-state compact">
          <i class="pi pi-spin pi-spinner" />
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import Button from 'primevue/button'
import Select from 'primevue/select'
import SelectButton from 'primevue/selectbutton'
import { englishApi, asrApi } from '@/api'
import { useAuthStore } from '@/stores/auth.store'
import { useSpeech, type SpeechProvider } from '@/speech/useSpeech'
import { t } from '@/i18n'
import { readEnglishGrade, writeEnglishGrade } from '@/utils/app-settings'
import { httpsHref } from '@/utils/web-secure'
import { GRADE_LABEL } from '@shared/constants'
import type { EnglishWord } from '@shared/types'

type QuizMode = 'word' | 'meaning' | 'dictation' | 'sentence' | 'speaking'
type RecordState = 'idle' | 'recording' | 'ready'
interface QuizOption {
  label: string
  correct: boolean
}
interface RoundItem {
  word: EnglishWord
  options: QuizOption[]
}
interface SpeechRecognitionResultLike {
  0: { transcript: string }
  length: number
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>
}
interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike

const LETTERS = ['A', 'B', 'C', 'D']
const ROUND_SIZE = 10

const auth = useAuthStore()
const { provider, speaking, loading, lastEngine, lastError, systemVoices, voicesLoaded, setProvider, speak, stop } =
  useSpeech()

const grade = ref(readEnglishGrade(auth.currentUser?.grade ?? 1))
const words = ref<EnglishWord[]>([])
/** 单词表按页显示，避免一条长条拉到底 */
const WORD_PAGE_SIZE = 11
const page = ref(0)
const pageCount = computed(() => Math.max(1, Math.ceil(words.value.length / WORD_PAGE_SIZE)))
const pageWords = computed(() => words.value.slice(page.value * WORD_PAGE_SIZE, (page.value + 1) * WORD_PAGE_SIZE))

function gotoPage(target: number): void {
  page.value = Math.max(0, Math.min(pageCount.value - 1, target))
}
const loadingWords = ref(true)
const mode = ref<QuizMode>('word')
const quiz = ref<RoundItem[]>([])
const pool = ref<EnglishWord[]>([])
const index = ref(0)
const picked = ref<number | null>(null)
const score = ref(0)
const finished = ref(false)

const dictation = ref('')
const dictationChecked = ref(false)
const dictationCorrect = ref(false)
const dictationInput = ref<HTMLInputElement | null>(null)

const recordState = ref<RecordState>('idle')
const playingRecord = ref(false)
const starting = ref(false)
const recordUrl = ref('')
const recordError = ref('')
const recognitionNote = ref('')
const transcript = ref('')
const similarityScore = ref<number | null>(null)
const speakingScored = ref(false)
const asrAvailable = ref(false)
const asrChecked = ref(false)
const asrBusy = ref(false)
const recordSeconds = ref(0)

let mediaStream: MediaStream | null = null
let recognition: SpeechRecognitionLike | null = null
let recordPlayer: HTMLAudioElement | null = null
/** 用 WebAudio 直接抓 16k PCM：安卓 WebView 的 MediaRecorder 经常录不到数据 */
let captureContext: AudioContext | null = null
let captureSource: MediaStreamAudioSourceNode | null = null
let captureProcessor: ScriptProcessorNode | null = null
let captureGain: GainNode | null = null
let captureChunks: Int16Array[] = []
let captureRate = 48000
let disposed = false
let loadRequest = 0
let recordingToken = 0
let recordTimer: number | null = null

const MAX_RECORD_SECONDS = 30

const gradeOptions = [1, 2, 3, 4, 5, 6].map((value) => ({
  label: GRADE_LABEL(value),
  value
}))

const voiceOptions = [
  { label: t.common.speech.system, value: 'system' },
  { label: t.common.speech.edge, value: 'edge' }
]

const hasSentences = computed(() => words.value.some((word) => word.sentence && word.sentenceZh))
const systemHasEnglish = computed(() =>
  systemVoices.value.some((voice) => voice.lang.replace('_', '-').startsWith('en'))
)
const modeOptions = computed(() => {
  const options = [
    { label: t.english.modeWord, value: 'word' },
    { label: t.english.modeMeaning, value: 'meaning' },
    { label: t.english.modeDictation, value: 'dictation' }
  ]
  if (hasSentences.value) options.push({ label: t.english.modeSentence, value: 'sentence' })
  options.push({ label: t.english.modeSpeaking, value: 'speaking' })
  return options
})

const current = computed<RoundItem | null>(() => quiz.value[index.value] ?? null)
const isLast = computed<boolean>(() => index.value >= quiz.value.length - 1)
const isChoiceMode = computed<boolean>(
  () => mode.value === 'word' || mode.value === 'meaning' || mode.value === 'sentence'
)
const isCorrect = computed<boolean>(() => {
  if (picked.value === null || !current.value) return false
  return current.value.options[picked.value]?.correct === true
})
const correctLabel = computed<string>(() => {
  if (!current.value) return ''
  return current.value.options.find((option) => option.correct)?.label ?? ''
})

const promptText = computed<string>(() => {
  const map: Record<QuizMode, string> = {
    word: t.english.promptWord,
    meaning: t.english.promptMeaning,
    dictation: t.english.promptDictation,
    sentence: t.english.promptSentence,
    speaking: t.english.promptSpeaking
  }
  return map[mode.value]
})

const speakTarget = computed<string>(() => {
  if (!current.value) return ''
  return current.value.word.sentence || current.value.word.word
})

const engineLabel = computed<string>(() => {
  if (lastError.value) return t.english.engineFallback
  if (loading.value) return t.english.synthesizing
  if (lastEngine.value === 'edge') return t.english.engineEdge
  if (lastEngine.value === 'bundled') return t.english.engineBuiltin
  if (lastEngine.value === 'system') return t.english.engineSystem
  return provider.value === 'edge' ? t.english.engineEdge : t.english.engineSystem
})

function shuffle<T>(input: T[]): T[] {
  const list = [...input]
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    const temp = list[i]
    list[i] = list[j]
    list[j] = temp
  }
  return list
}

function optionLabel(word: EnglishWord, target: QuizMode): string {
  if (target === 'sentence') return word.sentenceZh ?? ''
  return target === 'word' ? word.word : word.meaning
}

function buildOptions(word: EnglishWord, source: EnglishWord[], target: QuizMode): QuizOption[] {
  const correct = optionLabel(word, target)
  const seen = new Set<string>([correct])
  const options: QuizOption[] = [{ label: correct, correct: true }]
  for (const candidate of shuffle(source)) {
    if (options.length >= 4) break
    const label = optionLabel(candidate, target)
    if (!label || seen.has(label)) continue
    seen.add(label)
    options.push({ label, correct: false })
  }
  return shuffle(options)
}

function eligibleWords(): EnglishWord[] {
  if (mode.value === 'sentence') {
    return words.value.filter((word) => Boolean(word.sentence && word.sentenceZh))
  }
  return words.value
}

function buildRound(): void {
  const source = eligibleWords()
  quiz.value = pool.value.splice(0, ROUND_SIZE).map((word) => ({
    word,
    options: isChoiceMode.value ? buildOptions(word, source, mode.value) : []
  }))
  index.value = 0
  picked.value = null
  score.value = 0
  finished.value = quiz.value.length === 0
  resetAnswerState()
}

function resetAnswerState(): void {
  dictation.value = ''
  dictationChecked.value = false
  dictationCorrect.value = false
  speakingScored.value = false
  cleanupRecording()
  if (mode.value === 'dictation') {
    void nextTick(() => dictationInput.value?.focus())
  }
}

function resetQueue(): void {
  pool.value = shuffle(eligibleWords())
  buildRound()
}

function startRound(): void {
  buildRound()
}

function restartAll(): void {
  resetQueue()
}

async function loadWords(): Promise<void> {
  const requestId = ++loadRequest
  loadingWords.value = true
  quiz.value = []
  pool.value = []
  index.value = 0
  picked.value = null
  score.value = 0
  finished.value = false
  try {
    const result = await englishApi.words(grade.value)
    if (requestId !== loadRequest) return
    words.value = result
  } catch {
    if (requestId !== loadRequest) return
    words.value = []
  }
  if (requestId !== loadRequest) return
  loadingWords.value = false
  if (mode.value === 'sentence' && !hasSentences.value) mode.value = 'word'
  resetQueue()
}

function onGradeChange(value: number): void {
  if (value === grade.value) return
  grade.value = value
  writeEnglishGrade(value)
  page.value = 0
  void loadWords()
}

function onProviderChange(value: SpeechProvider): void {
  setProvider(value)
}

function onModeChange(value: QuizMode): void {
  if (value === mode.value) return
  stop()
  mode.value = value
  resetQueue()
  // 切到某个练习方式后直接朗读这一题，省掉一次点击
  void nextTick(() => {
    window.setTimeout(() => playCurrent(), 220)
  })
}

function playWord(word: EnglishWord): void {
  void speak(word.word, 'en-US')
}

function playCurrent(): void {
  if (!current.value) return
  if (mode.value === 'sentence' || mode.value === 'speaking') {
    if (speakTarget.value) void speak(speakTarget.value, 'en-US')
    return
  }
  void speak(current.value.word.word, 'en-US')
}

function selectOption(optionIndex: number): void {
  if (picked.value !== null) return
  picked.value = optionIndex
  if (current.value?.options[optionIndex]?.correct) score.value += 1
}

function checkDictation(): void {
  if (!current.value || dictationChecked.value) return
  const input = normalize(dictation.value)
  if (!input) return
  dictationChecked.value = true
  dictationCorrect.value = input === normalize(current.value.word.word)
  if (dictationCorrect.value) score.value += 1
}

function onDictationEnter(): void {
  if (dictationChecked.value) next()
  else checkDictation()
}

function next(): void {
  if (isLast.value) {
    finished.value = true
    cleanupRecording()
    return
  }
  stop()
  if (recordState.value === 'recording') stopRecording()
  index.value += 1
  picked.value = null
  resetAnswerState()
  // 平板习惯：切换到下一题后自动播放该题发音，不用再点“听原音”
  void nextTick(() => {
    window.setTimeout(() => playCurrent(), 150)
  })
}

function optionClass(optionIndex: number): Record<string, boolean> {
  const option = current.value?.options[optionIndex]
  return {
    correct: picked.value !== null && option?.correct === true,
    wrong: picked.value === optionIndex && option?.correct !== true
  }
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9'\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function similarity(target: string, heard: string): number {
  const a = normalize(target)
  const b = normalize(heard)
  if (!a) return 0
  if (!b) return 0
  const rows = a.length + 1
  const cols = b.length + 1
  const matrix: number[][] = Array.from({ length: rows }, () => new Array<number>(cols).fill(0))
  for (let i = 0; i < rows; i += 1) matrix[i][0] = i
  for (let j = 0; j < cols; j += 1) matrix[0][j] = j
  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      )
    }
  }
  const distance = matrix[a.length][b.length]
  return Math.round(Math.max(0, 1 - distance / Math.max(a.length, b.length)) * 100)
}

function recognitionCtor(): SpeechRecognitionCtor | null {
  const scope = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null
}

function startRecognition(): void {
  const Ctor = recognitionCtor()
  if (!Ctor) {
    recognitionNote.value = t.english.noRecognition
    return
  }
  try {
    const instance = new Ctor()
    recognition = instance
    instance.lang = 'en-US'
    instance.continuous = true
    instance.interimResults = false
    instance.onresult = (event) => {
      if (recognition !== instance) return
      if (!current.value) return
      let text = ''
      for (let i = 0; i < event.results.length; i += 1) {
        text += event.results[i][0]?.transcript ?? ''
      }
      transcript.value = text.trim()
      if (!transcript.value) return
      applyTranscript(transcript.value)
    }
    instance.onerror = () => {
      if (recognition !== instance) return
      recognitionNote.value = t.english.recognizeFailed
    }
    instance.onend = () => {
      if (recognition === instance) recognition = null
    }
    instance.start()
  } catch {
    recognitionNote.value = t.english.recognizeFailed
    recognition = null
  }
}

function applyTranscript(text: string): void {
  const content = text.trim()
  if (!content) {
    recognitionNote.value = t.english.asrEmpty
    return
  }
  transcript.value = content
  recognitionNote.value = ''
  const result = similarity(speakTarget.value, content)
  similarityScore.value = result
  if (result >= 70 && !speakingScored.value) {
    speakingScored.value = true
    score.value += 1
  }
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

/** PCM16 → base64，交给离线识别通道 */
function pcmToBase64(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength)
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

/** 设备采样率（常见 44.1k/48k）→ 16k 单声道 int16 */
function downsampleTo16k(input: Float32Array, rate: number): Int16Array {
  const target = 16000
  const size = rate === target ? input.length : Math.max(1, Math.floor((input.length * target) / rate))
  const out = new Int16Array(size)
  const ratio = rate / target
  let pos = 0
  for (let i = 0; i < size; i += 1) {
    const next = rate === target ? i + 1 : Math.min(input.length, Math.round((i + 1) * ratio))
    let sum = 0
    let count = 0
    for (let j = pos; j < next; j += 1) {
      sum += input[j]
      count += 1
    }
    const value = count > 0 ? Math.max(-1, Math.min(1, sum / count)) : 0
    out[i] = value < 0 ? value * 0x8000 : value * 0x7fff
    pos = next
  }
  return out
}

function mergeChunks(chunks: Int16Array[]): Int16Array {
  let total = 0
  for (const chunk of chunks) total += chunk.length
  const merged = new Int16Array(total)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.length
  }
  return merged
}

/** 峰值太小基本等于没声音，早点告诉用户，别等识别结果 */
function peakLevel(pcm: Int16Array): number {
  let peak = 0
  for (let i = 0; i < pcm.length; i += 1) {
    const value = Math.abs(pcm[i])
    if (value > peak) peak = value
  }
  return peak / 0x8000
}

async function scoreRecording(pcm: Int16Array, token: number): Promise<void> {
  if (!asrAvailable.value) return
  asrBusy.value = true
  recognitionNote.value = ''
  try {
    const result = await asrApi.transcribe(pcmToBase64(pcm), 16000)
    if (token !== recordingToken || disposed) return
    applyTranscript(result.text)
  } catch (error) {
    if (token !== recordingToken || disposed) return
    const message = error instanceof Error ? error.message : ''
    recognitionNote.value = message.includes('录音') ? message : t.english.asrFailed
  } finally {
    if (token === recordingToken) asrBusy.value = false
  }
}

function startRecordTimer(): void {
  clearRecordTimer()
  recordSeconds.value = 0
  recordTimer = window.setInterval(() => {
    recordSeconds.value += 1
    if (recordSeconds.value >= MAX_RECORD_SECONDS) stopRecording()
  }, 1000)
}

function clearRecordTimer(): void {
  if (recordTimer !== null) {
    window.clearInterval(recordTimer)
    recordTimer = null
  }
}

async function startRecording(): Promise<void> {
  if (recordState.value === 'recording' || starting.value) return
  stop()
  cleanupRecording()
  recordError.value = ''
  // 浏览器只在 https 或 localhost 下开放麦克风：用局域网 IP 访问时会拿不到 mediaDevices
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    recordError.value = `当前是 http 地址，浏览器不给麦克风权限。请改用加密地址访问本页：${httpsHref(location.hash)}（首次点“继续前往”）`
    recordState.value = 'idle'
    return
  }
  starting.value = true
  const token = ++recordingToken
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 }
    })
    if (disposed || token !== recordingToken) {
      stream.getTracks().forEach((track) => track.stop())
      return
    }
    // MediaRecorder 在部分安卓 WebView 里录不到数据，这里直接用 WebAudio 抓 PCM
    const context = new AudioContext()
    captureContext = context
    if (context.state === 'suspended') await context.resume()
    captureRate = context.sampleRate
    captureChunks = []
    const sourceNode = context.createMediaStreamSource(stream)
    const processor = context.createScriptProcessor(4096, 1, 1)
    const gain = context.createGain()
    gain.gain.value = 0
    processor.onaudioprocess = (event) => {
      captureChunks.push(downsampleTo16k(event.inputBuffer.getChannelData(0), captureRate))
    }
    sourceNode.connect(processor)
    processor.connect(gain)
    gain.connect(context.destination)
    captureSource = sourceNode
    captureProcessor = processor
    captureGain = gain
    mediaStream = stream
    recordState.value = 'recording'
    startRecordTimer()
    if (!asrAvailable.value) startRecognition()
  } catch {
    cleanupCapture()
    mediaStream?.getTracks().forEach((track) => track.stop())
    mediaStream = null
    clearRecordTimer()
    recordError.value = t.english.micDenied
    recordState.value = 'idle'
  } finally {
    starting.value = false
  }
}

function cleanupCapture(): void {
  if (captureProcessor) {
    captureProcessor.onaudioprocess = null
    captureProcessor.disconnect()
  }
  captureSource?.disconnect()
  captureGain?.disconnect()
  captureProcessor = null
  captureSource = null
  captureGain = null
  if (captureContext) {
    void captureContext.close().catch(() => undefined)
    captureContext = null
  }
}

function stopRecording(): void {
  if (recordState.value !== 'recording') return
  clearRecordTimer()
  recognition?.stop()
  finishCapture(recordingToken)
}

function finishCapture(token: number): void {
  cleanupCapture()
  mediaStream?.getTracks().forEach((track) => track.stop())
  mediaStream = null
  const chunks = captureChunks
  captureChunks = []
  recordState.value = 'ready'
  if (token !== recordingToken || disposed) return
  const pcm = mergeChunks(chunks)
  if (pcm.length === 0) {
    recordError.value = t.english.emptyRecording
    return
  }
  if (peakLevel(pcm) < 0.01) {
    recordError.value = t.english.silentRecording
    return
  }
  if (recordUrl.value) URL.revokeObjectURL(recordUrl.value)
  recordUrl.value = URL.createObjectURL(pcmToWavBlob(pcm, 16000))
  void scoreRecording(pcm, token)
}

/** 16k 单声道 PCM → WAV：各端都能直接播放，安卓 WebView 也不例外 */
function pcmToWavBlob(pcm: Int16Array, rate = 16000): Blob {
  const buffer = new ArrayBuffer(44 + pcm.length * 2)
  const view = new DataView(buffer)
  const write = (offset: number, text: string): void => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i))
  }
  write(0, 'RIFF')
  view.setUint32(4, 36 + pcm.length * 2, true)
  write(8, 'WAVE')
  write(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  write(36, 'data')
  view.setUint32(40, pcm.length * 2, true)
  new Int16Array(buffer, 44).set(pcm)
  return new Blob([buffer], { type: 'audio/wav' })
}

function ensurePlayer(): HTMLAudioElement {
  if (!recordPlayer) {
    const player = new Audio()
    player.preload = 'auto'
    player.addEventListener('ended', () => {
      playingRecord.value = false
    })
    player.addEventListener('pause', () => {
      playingRecord.value = false
    })
    recordPlayer = player
  }
  return recordPlayer
}

async function playRecording(): Promise<void> {
  if (!recordUrl.value) return
  stop()
  const player = ensurePlayer()
  const source = recordUrl.value
  const sameSource = player.src === source
  // 暂停后再点就是接着放，别每次从头开始
  const resumable =
    sameSource &&
    player.currentTime > 0.05 &&
    (!Number.isFinite(player.duration) || player.currentTime < player.duration - 0.05)
  if (!resumable) {
    if (!sameSource) player.src = source
    player.currentTime = 0
  }
  try {
    await player.play()
    playingRecord.value = true
  } catch {
    recordError.value = t.english.playbackFailed
  }
}

function togglePlayRecording(): void {
  if (recordPlayer && !recordPlayer.paused) {
    recordPlayer.pause()
    playingRecord.value = false
    return
  }
  void playRecording()
}

function recordingNoteReset(): void {
  transcript.value = ''
  similarityScore.value = null
  recognitionNote.value = ''
}

function cleanupRecording(): void {
  recordingToken += 1
  asrBusy.value = false
  clearRecordTimer()
  recordSeconds.value = 0
  cleanupCapture()
  captureChunks = []
  recognition?.abort()
  recognition = null
  mediaStream?.getTracks().forEach((track) => track.stop())
  mediaStream = null
  recordPlayer?.pause()
  recordPlayer = null
  playingRecord.value = false
  if (recordUrl.value) URL.revokeObjectURL(recordUrl.value)
  recordUrl.value = ''
  recordState.value = 'idle'
  recordError.value = ''
  starting.value = false
  recordingNoteReset()
}

async function checkAsr(): Promise<void> {
  try {
    const result = await asrApi.status()
    asrAvailable.value = result.available
  } catch {
    asrAvailable.value = false
  } finally {
    asrChecked.value = true
  }
}

onMounted(() => {
  void checkAsr()
  void loadWords()
})
onBeforeUnmount(() => {
  disposed = true
  stop()
  cleanupRecording()
})
</script>

<style scoped>
.english-page {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.head-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.word-pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding-top: 8px;
  margin-top: 4px;
  border-top: 1px solid var(--line);
}

.pager-btn {
  padding: 4px 8px;
  border: none;
  border-radius: var(--radius-sm);
  background: var(--bg-sunken);
  color: var(--ink-soft);
  font-size: 11.5px;
  cursor: pointer;
}

.pager-btn:hover:not(:disabled) {
  background: var(--accent-soft);
  color: var(--accent);
}

.pager-btn:disabled {
  opacity: 0.4;
  cursor: default;
}

.pager-info {
  min-width: 46px;
  text-align: center;
  font-family: var(--font-num);
  font-size: 11.5px;
  color: var(--ink-faint);
}

.listen-grid {
  display: grid;
  flex: 1;
  min-height: 0;
  align-items: stretch;
  grid-template-columns: 340px minmax(0, 1fr);
  gap: 16px;
  flex: 1;
  min-height: 0;
}

.word-panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding: 16px 14px;
  overflow: hidden;
}

.word-head {
  margin-bottom: 10px;
  padding: 0 2px;
}

.word-list {
  flex: 1;
  min-height: 0;
  overflow: auto;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding-right: 4px;
}

.word-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 6px 9px;
  border: none;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--ink);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.1s ease;
}

.word-row:hover,
.word-row.active {
  background: var(--accent-soft);
}

.word-main {
  display: flex;
  flex-direction: column;
  min-width: 88px;
  line-height: 1.35;
}

.word-main strong {
  font-size: 13.5px;
  font-weight: 500;
}

.word-main small {
  color: var(--ink-faint);
  font-size: 11px;
}

.word-meaning {
  flex: 1;
  min-width: 0;
  color: var(--ink-soft);
  font-size: 12.5px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.word-row i {
  color: var(--ink-soft);
  font-size: 13px;
}

.word-panel .empty-state i,
.quiz-panel .empty-state i {
  color: var(--ink-faint);
}

.quiz-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 0;
  padding: 18px 28px 22px;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.quiz-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  width: 100%;
}

.quiz-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  margin-top: 18px;
  font-size: 12px;
  color: var(--ink-faint);
}

.quiz-score {
  margin-left: auto;
}

.quiz-left {
  letter-spacing: 0.04em;
}

.play-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: 12px;
  width: 132px;
  height: 132px;
  flex: none;
  border: 3px solid #ffffff;
  border-radius: 50%;
  background: radial-gradient(circle at 34% 26%, #ffd88f 0%, #ffa45c 46%, #ff7a3d 100%);
  box-shadow: 0 6px 0 #e0672a, 0 18px 30px -20px rgba(224, 103, 42, 0.75);
  color: #ffffff;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.12s ease, box-shadow 0.12s ease;
}

.play-btn i {
  font-size: 34px;
  line-height: 1;
}

.play-btn:hover {
  color: #ffffff;
  transform: translateY(-1px);
}

.play-btn:active {
  transform: translateY(3px);
  box-shadow: 0 2px 0 #e0672a;
}

.play-btn.playing {
  color: #ffffff;
  animation: orb-pulse 1.1s ease-in-out infinite;
}

@keyframes orb-pulse {
  0%,
  100% {
    box-shadow: 0 6px 0 #e0672a, 0 0 0 0 rgba(255, 122, 61, 0.45);
  }
  55% {
    box-shadow: 0 6px 0 #e0672a, 0 0 0 16px rgba(255, 122, 61, 0);
  }
}

.engine-tag {
  margin: 8px 0 0;
  color: var(--ink-faint);
  font-size: 11px;
  letter-spacing: 0.04em;
}

.engine-tag.warn {
  color: var(--warn);
}

.quiz-prompt {
  margin: 14px 0 14px;
  color: var(--ink-soft);
  font-size: 13px;
}

.option-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  width: 100%;
  max-width: 680px;
}

.listen-option {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 14px;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  background: var(--bg-raised);
  color: var(--ink);
  font-family: inherit;
  font-size: 13.5px;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.1s ease, background 0.1s ease;
}

.listen-option:hover:not(:disabled) {
  border-color: var(--accent);
}

.listen-option:disabled {
  cursor: default;
}

.listen-option.correct {
  border-color: var(--success);
  background: var(--success-soft);
  color: var(--success);
}

.listen-option.wrong {
  border-color: var(--danger);
  background: var(--danger-soft);
  color: var(--danger);
}

.option-letter {
  flex: none;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--bg-sunken);
  color: var(--ink-faint);
  font-family: var(--font-num);
  font-size: 11.5px;
  line-height: 22px;
  text-align: center;
}

.listen-option.correct .option-letter {
  background: var(--success-soft);
  color: var(--success);
}

.listen-option.wrong .option-letter {
  background: var(--danger-soft);
  color: var(--danger);
}

.option-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.listen-option.is-long .option-label {
  white-space: normal;
  line-height: 1.5;
}

.feedback-slot {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  max-width: 680px;
  min-height: 48px;
  margin-top: 10px;
}

.feedback {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 8px 14px;
  border-radius: var(--radius-sm);
  font-size: 13px;
}

.feedback.ok {
  background: var(--success-soft);
  color: var(--success);
}

.feedback.bad {
  background: var(--danger-soft);
  color: var(--danger);
}

.feedback-text {
  flex: 1;
}

.quiz-hint {
  margin: 16px 0 0;
  color: var(--ink-faint);
  font-size: 11.5px;
}

.dictation {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  max-width: 560px;
  min-height: 46px;
}

.dictation-input-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.dictation-input {
  flex: 1;
  min-width: 0;
  padding: 10px 12px;
  box-sizing: border-box;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  background: var(--bg-raised);
  color: var(--ink);
  font-family: var(--font-body);
  font-size: 15px;
  text-align: center;
  outline: none;
}

.dictation-input:focus {
  border-color: var(--accent);
}

.dictation-result {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 42px;
  padding: 6px 12px;
  border-radius: var(--radius-sm);
  font-size: 13px;
}

.dictation-result.ok {
  background: var(--success-soft);
  color: var(--success);
}

.dictation-result.bad {
  background: var(--danger-soft);
  color: var(--danger);
}

.dictation-result span {
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
}

.speaking {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  width: 100%;
  max-width: 520px;
}

.speaking-target {
  margin: 0;
  padding: 10px 16px;
  border-radius: var(--radius-sm);
  background: var(--bg-sunken);
  color: var(--ink);
  font-size: 15px;
  line-height: 1.6;
  text-align: center;
}

.speaking-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}

.speaking-note-slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  max-width: 680px;
  min-height: 20px;
}

.speaking-score-slot {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 28px;
}

.speaking-note {
  color: var(--ink-soft);
  font-size: 12px;
  text-align: center;
}

.speaking-note.bad {
  color: var(--danger);
}

.speaking-note.hint {
  color: var(--ink-soft);
  opacity: 0.85;
}

.speaking-score {
  padding: 4px 12px;
  border-radius: 999px;
  font-size: 12.5px;
}

.speaking-score.ok {
  background: var(--success-soft);
  color: var(--success);
}

.speaking-score.bad {
  background: var(--danger-soft);
  color: var(--danger);
}

.quiz-done {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  margin: auto 0;
  color: var(--ink-soft);
}

.quiz-done i {
  font-size: 34px;
  color: var(--success);
}

.quiz-done strong {
  font-size: 15px;
  font-weight: 500;
}

.quiz-done p {
  margin: 0;
}

@media (max-width: 1200px) {
  .english-page {
    height: auto;
  }

  .listen-grid {
    grid-template-columns: 1fr;
  }

  .word-panel {
    max-height: 320px;
  }
}
</style>
