<template>
  <svg
    class="panda"
    :class="[`panda--${mood}`, { 'panda--blink': blink }]"
    :width="size"
    :height="size"
    viewBox="0 0 120 120"
    role="img"
    aria-label="熊猫"
  >
    <g class="panda-ears">
      <circle cx="33" cy="31" r="16" fill="#3a3a46" />
      <circle cx="87" cy="31" r="16" fill="#3a3a46" />
      <circle cx="33" cy="31" r="8" fill="#55555f" />
      <circle cx="87" cy="31" r="8" fill="#55555f" />
    </g>

    <circle class="panda-head" cx="60" cy="64" r="42" fill="#ffffff" stroke="#e8eef6" stroke-width="2" />

    <g class="panda-patches">
      <ellipse cx="44" cy="60" rx="12" ry="14" transform="rotate(-12 44 60)" fill="#3a3a46" />
      <ellipse cx="76" cy="60" rx="12" ry="14" transform="rotate(12 76 60)" fill="#3a3a46" />
    </g>

    <g class="panda-eyes">
      <circle cx="45" cy="58.5" r="4.6" fill="#ffffff" />
      <circle cx="75" cy="58.5" r="4.6" fill="#ffffff" />
      <circle class="panda-pupil" cx="45.8" cy="59.2" r="2.7" fill="#20202a" />
      <circle class="panda-pupil" cx="75.8" cy="59.2" r="2.7" fill="#20202a" />
    </g>

    <ellipse cx="30" cy="79" rx="8" ry="5" fill="#ffb5c8" opacity="0.7" />
    <ellipse cx="90" cy="79" rx="8" ry="5" fill="#ffb5c8" opacity="0.7" />

    <path
      d="M55 71.5 Q60 68 65 71.5 Q64.5 76.5 60 77 Q55.5 76.5 55 71.5 Z"
      fill="#3a3a46"
    />
    <path
      class="panda-mouth"
      d="M52.5 81 Q60 88 67.5 81"
      fill="none"
      stroke="#3a3a46"
      stroke-width="2.4"
      stroke-linecap="round"
    />
  </svg>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    size?: number
    mood?: 'happy' | 'cheer'
    blink?: boolean
  }>(),
  { size: 64, mood: 'happy', blink: true }
)
</script>

<style scoped>
.panda {
  display: block;
  overflow: visible;
}

.panda-head {
  transform-origin: 60px 64px;
}

.panda-ears {
  transform-origin: 60px 31px;
  animation: ear-wiggle 3.4s ease-in-out infinite;
}

.panda--cheer .panda-ears {
  animation-duration: 1.1s;
}

.panda-eyes {
  transform-origin: 60px 59px;
}

.panda--blink .panda-eyes {
  animation: blink 4.6s ease-in-out infinite;
}

.panda--cheer {
  animation: panda-bob 1.15s ease-in-out infinite;
}

@keyframes ear-wiggle {
  0%,
  100% {
    transform: rotate(0deg);
  }
  45% {
    transform: rotate(-4deg);
  }
  70% {
    transform: rotate(3deg);
  }
}

@keyframes blink {
  0%,
  92%,
  100% {
    transform: scaleY(1);
  }
  95% {
    transform: scaleY(0.1);
  }
}

@keyframes panda-bob {
  0%,
  100% {
    transform: translateY(0) rotate(-2.5deg);
  }
  50% {
    transform: translateY(-6px) rotate(2.5deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .panda,
  .panda-ears,
  .panda-eyes {
    animation: none;
  }
}
</style>
