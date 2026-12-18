import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'

/** 每做满这么多题，熊猫出来鼓掌一次 */
export const REWARD_STEP = 30

export type PaperTone = 'cream' | 'mint' | 'white'

export interface Celebration {
  count: number
  tier: string
  emoji: string
  title: string
  message: string
  stars: number
  /** 是否是“升级”这类更大的庆祝 */
  epic: boolean
}

interface Tier {
  at: number
  tier: string
  emoji: string
  message: string
  epic?: boolean
}

/** 阶梯设计：30 题起步，越往后称号越响亮，个别节点给更大排面 */
const TIERS: Tier[] = [
  { at: 30, tier: '熊猫小跟班', emoji: '🐼', message: '第 30 道题到手！熊猫认你做小跟班啦～' },
  { at: 60, tier: '认真小达人', emoji: '🍎', message: '60 道题！这颗苹果是奖励你坐得住的。' },
  { at: 90, tier: '答题小能手', emoji: '🎋', message: '90 道题！竹子长高了，本事也长高了。' },
  { at: 120, tier: '勤奋小学霸', emoji: '🎈', message: '120 道题！气球替你飞上天。' },
  { at: 150, tier: '知识小博士', emoji: '🏅', message: '150 道题！博士帽先不给你，金牌先戴上。', epic: true },
  { at: 180, tier: '闪电小快手', emoji: '⚡', message: '180 道题！手速和脑速都在线。' },
  { at: 210, tier: '细心小侦探', emoji: '🔍', message: '210 道题！错题都逃不过你的眼睛。' },
  { at: 240, tier: '坚持小超人', emoji: '🚀', message: '240 道题！火箭加满油，继续冲。' },
  { at: 270, tier: '学习小明星', emoji: '🌟', message: '270 道题！星星都跑到你身上了。' },
  { at: 300, tier: '传说小学神', emoji: '👑', message: '300 道题！你已经是传说里的人物了。', epic: true }
]

function tierFor(count: number): Tier {
  let found = TIERS[0]
  for (const item of TIERS) {
    if (count >= item.at) found = item
  }
  return found
}

interface Saved {
  total: number
  seen: number[]
  stars: number
  anim: boolean
  sound: boolean
  paper: PaperTone
}

const KEY = 'zx-study:rewards'

function read(): Saved {
  const fallback: Saved = { total: 0, seen: [], stars: 0, anim: true, sound: true, paper: 'cream' }
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<Saved>
    return {
      total: Number(parsed.total) || 0,
      seen: Array.isArray(parsed.seen) ? parsed.seen.map(Number).filter((n) => n > 0) : [],
      stars: Number(parsed.stars) || 0,
      anim: parsed.anim !== false,
      sound: parsed.sound !== false,
      paper: parsed.paper === 'mint' || parsed.paper === 'white' ? parsed.paper : 'cream'
    }
  } catch {
    return fallback
  }
}

export const useRewardStore = defineStore('reward', () => {
  const initial = read()
  const total = ref(initial.total)
  const seen = ref<number[]>(initial.seen)
  const stars = ref(initial.stars)
  const anim = ref(initial.anim)
  const sound = ref(initial.sound)
  const paper = ref<PaperTone>(initial.paper)
  const pending = ref<Celebration | null>(null)

  /** 距离下一次庆祝还差几题 */
  const toNext = computed(() => REWARD_STEP - (total.value % REWARD_STEP))
  /** 本轮已完成的“三十题关卡”数 */
  const cleared = computed(() => Math.floor(total.value / REWARD_STEP))
  const progress = computed(() => ((total.value % REWARD_STEP) / REWARD_STEP) * 100)
  const currentTier = computed(() => tierFor(Math.max(REWARD_STEP, Math.floor(total.value / REWARD_STEP) * REWARD_STEP) || REWARD_STEP))
  const nextTier = computed(() => TIERS.find((item) => item.at > total.value) ?? null)

  function persist(): void {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        total: total.value,
        seen: seen.value,
        stars: stars.value,
        anim: anim.value,
        sound: sound.value,
        paper: paper.value
      })
    )
  }

  function applyPaper(): void {
    document.documentElement.dataset.paper = paper.value
  }

  /** 记录做过的题数；跨过 30 的整数倍就排队一次庆祝 */
  function record(count = 1): void {
    if (count <= 0) return
    const before = total.value
    total.value = before + count
    const beforeLevel = Math.floor(before / REWARD_STEP)
    const afterLevel = Math.floor(total.value / REWARD_STEP)
    if (afterLevel > beforeLevel) {
      const milestone = afterLevel * REWARD_STEP
      const tier = tierFor(milestone)
      const addStars = tier.epic ? 10 : 3
      stars.value += addStars
      if (!seen.value.includes(milestone)) seen.value = [...seen.value, milestone]
      pending.value = {
        count: milestone,
        tier: tier.tier,
        emoji: tier.emoji,
        title: `恭喜完成 ${milestone} 道题！`,
        message: tier.message,
        stars: addStars,
        epic: Boolean(tier.epic)
      }
    }
    persist()
  }

  function close(): void {
    pending.value = null
  }

  function setAnim(value: boolean): void {
    anim.value = value
    persist()
  }

  function setSound(value: boolean): void {
    sound.value = value
    persist()
  }

  function setPaper(value: PaperTone): void {
    paper.value = value
    persist()
    applyPaper()
  }

  function reset(): void {
    total.value = 0
    seen.value = []
    stars.value = 0
    pending.value = null
    persist()
  }

  watch(paper, applyPaper, { immediate: true })

  return {
    total,
    seen,
    stars,
    anim,
    sound,
    paper,
    pending,
    toNext,
    cleared,
    progress,
    currentTier,
    nextTier,
    record,
    close,
    setAnim,
    setSound,
    setPaper,
    reset
  }
})
