<template>
  <Teleport to="body">
    <transition name="celebrate">
      <div v-if="visible && data" class="celebrate" :class="{ 'no-fx': !reward.anim }" @click.self="close">
        <div class="burst" aria-hidden="true">
          <span v-for="i in 12" :key="`ray-${i}`" class="ray" :style="rayStyle(i)" />
        </div>

        <span
          v-for="piece in confetti"
          :key="piece.id"
          class="confetti"
          :style="piece.style"
          aria-hidden="true"
        />

        <div class="card" :class="{ epic: data.epic }">
          <div class="halo" aria-hidden="true" />

          <div class="panda-stage">
            <span class="side-emoji left">🎉</span>
            <PandaAvatar :size="160" mood="cheer" />
            <span class="side-emoji right">🎊</span>
          </div>

          <p class="kicker">PANDA REWARD</p>
          <h2 class="title">{{ data.title }}</h2>
          <p class="message">{{ data.message }}</p>

          <div class="tier-chip">
            <span class="tier-emoji">{{ data.emoji }}</span>
            <span>{{ data.tier }}</span>
          </div>

          <div class="star-row">
            <span class="star-label">获得</span>
            <span class="stars">
              <i v-for="n in Math.min(data.stars, 5)" :key="`s-${n}`" class="star">⭐</i>
            </span>
            <span class="star-count num">+{{ data.stars }}</span>
          </div>

          <div class="footer">
            <span class="tip">继续答题，熊猫还会来哦</span>
            <button type="button" class="go" @click="close">继续加油</button>
          </div>
        </div>
      </div>
    </transition>
  </Teleport>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import PandaAvatar from './PandaAvatar.vue'
import { useRewardStore, type Celebration } from '@/stores/reward.store'
import { playFanfare } from '@/utils/sfx'

const props = defineProps<{ visible: boolean; data: Celebration | null }>()
const emit = defineEmits<{ (event: 'close'): void }>()
const reward = useRewardStore()

const COLORS = ['#ff8a3d', '#ffd43b', '#4cc3f2', '#4ecb8a', '#ff8fb1', '#9b8cf6']

interface Piece {
  id: string
  style: Record<string, string>
}

const confetti = ref<Piece[]>([])
let seed = 0

function build(): void {
  const items: Piece[] = []
  for (let index = 0; index < 46; index += 1) {
    seed += 1
    const left = Math.random() * 100
    const size = 7 + Math.random() * 9
    const duration = 2.4 + Math.random() * 1.9
    const delay = Math.random() * 1.1
    const color = COLORS[index % COLORS.length]
    const round = index % 3 === 0
    items.push({
      id: `c-${seed}`,
      style: {
        left: `${left}%`,
        width: `${size}px`,
        height: `${round ? size : size * 0.45}px`,
        background: color,
        borderRadius: round ? '50%' : '3px',
        animationDuration: `${duration}s`,
        animationDelay: `${delay}s`,
        '--spin': `${Math.random() > 0.5 ? 1 : -1}`
      }
    })
  }
  confetti.value = items
}

function rayStyle(index: number): Record<string, string> {
  const angle = (360 / 12) * index
  const colors = ['#ffe9c9', '#fff3d6', '#ffe1f0']
  return {
    transform: `rotate(${angle}deg)`,
    background: colors[index % colors.length]
  }
}

function close(): void {
  emit('close')
}

function onKey(event: KeyboardEvent): void {
  if (event.key === 'Escape' || event.key === 'Enter') close()
}

watch(
  () => props.visible,
  (value) => {
    if (!value) {
      window.removeEventListener('keydown', onKey)
      return
    }
    build()
    window.addEventListener('keydown', onKey)
    if (reward.sound) window.setTimeout(playFanfare, 160)
  }
)

onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<style scoped>
.celebrate {
  position: fixed;
  inset: 0;
  z-index: 3200;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at 50% 40%, rgba(255, 214, 153, 0.5), rgba(28, 20, 12, 0.62));
  overflow: hidden;
}

.burst {
  position: absolute;
  width: 120vmax;
  height: 120vmax;
  display: grid;
  place-items: center;
  animation: burst-in 0.7s cubic-bezier(0.2, 0.9, 0.3, 1) both;
  opacity: 0.4;
}

.ray {
  position: absolute;
  width: 30vmax;
  height: 7.5vmax;
  transform-origin: 50% 100%;
  margin-bottom: 54vmax;
  clip-path: polygon(50% 0%, 100% 100%, 0% 100%);
  filter: blur(1px);
}

.confetti {
  position: absolute;
  top: -6vh;
  animation-name: fall;
  animation-timing-function: linear;
  animation-iteration-count: 1;
  opacity: 0.95;
}

.no-fx .confetti,
.no-fx .burst {
  display: none;
}

.no-fx .card {
  animation: none;
}

.card {
  position: relative;
  width: min(560px, 86vw);
  padding: 26px 34px 22px;
  border-radius: 34px;
  background: linear-gradient(180deg, #fffdf7 0%, #fff6e3 100%);
  border: 4px solid #ffd9a8;
  box-shadow: 0 30px 60px -22px rgba(96, 54, 8, 0.55), inset 0 0 0 8px rgba(255, 255, 255, 0.7);
  text-align: center;
  animation: card-pop 0.62s cubic-bezier(0.34, 1.56, 0.64, 1) both;
}

.card.epic {
  border-color: #ffc45c;
  box-shadow: 0 30px 70px -18px rgba(168, 96, 0, 0.6), inset 0 0 0 8px rgba(255, 255, 255, 0.75);
}

.halo {
  position: absolute;
  inset: -26px;
  border-radius: 46px;
  background: radial-gradient(circle, rgba(255, 196, 92, 0.35), transparent 68%);
  z-index: -1;
}

.panda-stage {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin-top: 6px;
}

.side-emoji {
  font-size: 34px;
  animation: float-emoji 1.8s ease-in-out infinite;
}

.side-emoji.right {
  animation-delay: 0.4s;
}

.kicker {
  margin: 6px 0 2px;
  font-size: 11px;
  letter-spacing: 0.34em;
  color: #cf9a4e;
}

.title {
  margin: 0;
  font-size: 27px;
  letter-spacing: 0.02em;
  color: #6b3f11;
}

.message {
  margin: 10px auto 0;
  max-width: 420px;
  font-size: 14.5px;
  line-height: 1.75;
  color: #8a5a24;
}

.tier-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-top: 14px;
  padding: 7px 18px;
  border-radius: 999px;
  background: linear-gradient(180deg, #ffe7bd, #ffd79a);
  color: #7a4410;
  font-size: 15px;
  font-weight: 600;
  box-shadow: 0 3px 0 #f0bd77;
}

.tier-emoji {
  font-size: 18px;
}

.star-row {
  margin-top: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 13px;
  color: #a07440;
}

.stars {
  display: inline-flex;
  gap: 2px;
}

.star {
  font-size: 17px;
  font-style: normal;
  animation: star-pop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) both;
}

.star:nth-child(2) {
  animation-delay: 0.08s;
}
.star:nth-child(3) {
  animation-delay: 0.16s;
}
.star:nth-child(4) {
  animation-delay: 0.24s;
}
.star:nth-child(5) {
  animation-delay: 0.32s;
}

.star-count {
  color: #ff7a3d;
  font-weight: 600;
}

.footer {
  margin-top: 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.tip {
  font-size: 12px;
  color: #b58a54;
}

.go {
  padding: 10px 30px;
  border: none;
  border-radius: 999px;
  font-size: 15px;
  font-weight: 600;
  color: #ffffff;
  background: linear-gradient(180deg, #ffa35c, #ff7a3d);
  box-shadow: 0 4px 0 #e0672a;
  cursor: pointer;
  transition: transform 0.12s ease, box-shadow 0.12s ease;
}

.go:active {
  transform: translateY(3px);
  box-shadow: 0 1px 0 #e0672a;
}

/* 进出场 */
.celebrate-enter-active {
  transition: opacity 0.22s ease;
}
.celebrate-leave-active {
  transition: opacity 0.18s ease;
}
.celebrate-enter-from,
.celebrate-leave-to {
  opacity: 0;
}

@keyframes card-pop {
  from {
    opacity: 0;
    transform: scale(0.72) translateY(24px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

@keyframes burst-in {
  from {
    opacity: 0;
    transform: scale(0.4) rotate(-12deg);
  }
  to {
    opacity: 0.55;
    transform: scale(1) rotate(0deg);
  }
}

@keyframes fall {
  0% {
    transform: translateY(-10vh) rotate(0deg);
    opacity: 0;
  }
  8% {
    opacity: 1;
  }
  100% {
    transform: translateY(112vh) rotate(calc(540deg * var(--spin)));
    opacity: 0.9;
  }
}

@keyframes float-emoji {
  0%,
  100% {
    transform: translateY(0) rotate(-6deg);
  }
  50% {
    transform: translateY(-10px) rotate(6deg);
  }
}

@keyframes star-pop {
  from {
    transform: scale(0);
    opacity: 0;
  }
  to {
    transform: scale(1);
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .card,
  .burst,
  .confetti,
  .side-emoji,
  .star {
    animation: none;
  }
}
</style>
