/** 极简音效：不引入任何音频文件，用 WebAudio 现场合成，离线也能响 */
let ctx: AudioContext | null = null

function context(): AudioContext | null {
  try {
    if (!ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return null
      ctx = new Ctor()
    }
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

function tone(freq: number, start: number, duration: number, gain = 0.12, type: OscillatorType = 'sine'): void {
  const audio = context()
  if (!audio) return
  const osc = audio.createOscillator()
  const vol = audio.createGain()
  osc.type = type
  osc.frequency.value = freq
  const t0 = audio.currentTime + start
  vol.gain.setValueAtTime(0.0001, t0)
  vol.gain.exponentialRampToValueAtTime(gain, t0 + 0.02)
  vol.gain.exponentialRampToValueAtTime(0.0001, t0 + duration)
  osc.connect(vol)
  vol.connect(audio.destination)
  osc.start(t0)
  osc.stop(t0 + duration + 0.05)
}

/** 庆祝用的上行小号角：do mi sol do' */
export function playFanfare(): void {
  tone(523.25, 0, 0.28, 0.13, 'triangle')
  tone(659.25, 0.1, 0.28, 0.12, 'triangle')
  tone(783.99, 0.2, 0.3, 0.12, 'triangle')
  tone(1046.5, 0.32, 0.55, 0.14, 'triangle')
  tone(1318.5, 0.46, 0.5, 0.06, 'sine')
}

/** 答对的小提示音 */
export function playDing(): void {
  tone(880, 0, 0.16, 0.08)
  tone(1320, 0.08, 0.2, 0.06)
}
