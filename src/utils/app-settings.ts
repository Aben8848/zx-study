/** 本地偏好：练习默认参数、英语跟读默认年级等，存在 localStorage，安卓 App 里同样有效 */
export interface PracticeDefaults {
  subjectName: string
  grade: number
  count: number
  difficulty: number
  /** 用户是否在设置页显式保存过；没保存过就别覆盖账号年级 */
  saved: boolean
}

const PRACTICE_KEY = 'study.practiceDefaults'
const ENGLISH_GRADE_KEY = 'study.englishGrade'

const DEFAULT_PRACTICE: PracticeDefaults = {
  subjectName: '语文',
  grade: 3,
  count: 10,
  difficulty: 0,
  saved: false
}

export function readPracticeDefaults(): PracticeDefaults {
  try {
    const raw = localStorage.getItem(PRACTICE_KEY)
    if (!raw) return { ...DEFAULT_PRACTICE }
    const parsed = JSON.parse(raw) as Partial<PracticeDefaults>
    return {
      subjectName: typeof parsed.subjectName === 'string' ? parsed.subjectName : DEFAULT_PRACTICE.subjectName,
      grade: typeof parsed.grade === 'number' ? parsed.grade : DEFAULT_PRACTICE.grade,
      count: typeof parsed.count === 'number' ? parsed.count : DEFAULT_PRACTICE.count,
      difficulty: typeof parsed.difficulty === 'number' ? parsed.difficulty : DEFAULT_PRACTICE.difficulty,
      saved: parsed.saved === true
    }
  } catch {
    return { ...DEFAULT_PRACTICE }
  }
}

export function writePracticeDefaults(value: Omit<PracticeDefaults, 'saved'>): void {
  try {
    localStorage.setItem(PRACTICE_KEY, JSON.stringify({ ...value, saved: true }))
  } catch {
    /* 隐私模式下写不进去也不影响使用 */
  }
}

export function readEnglishGrade(fallback: number): number {
  try {
    const raw = Number(localStorage.getItem(ENGLISH_GRADE_KEY))
    return Number.isFinite(raw) && raw >= 1 && raw <= 6 ? raw : fallback
  } catch {
    return fallback
  }
}

export function writeEnglishGrade(grade: number): void {
  try {
    localStorage.setItem(ENGLISH_GRADE_KEY, String(grade))
  } catch {
    /* 忽略 */
  }
}
