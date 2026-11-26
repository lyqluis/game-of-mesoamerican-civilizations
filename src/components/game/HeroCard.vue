<script setup lang="ts">
defineProps<{ turn: number; mainTitle: string }>()
</script>

<template>
  <section class="hero">
    <svg
      class="scene"
      viewBox="0 0 480 220"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#8fc7bb" />
          <stop offset="55%" stop-color="#d9e8dc" />
          <stop offset="100%" stop-color="#f2ead8" />
        </linearGradient>
        <linearGradient id="temple" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#d8c8a8" />
          <stop offset="100%" stop-color="#a99472" />
        </linearGradient>
        <linearGradient id="hill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#4f8b74" />
          <stop offset="100%" stop-color="#2c6355" />
        </linearGradient>
      </defs>
      <rect width="480" height="220" fill="url(#sky)" />
      <circle cx="386" cy="48" r="26" fill="#f4e2a4" opacity="0.85" />
      <path
        d="M0 132 90 92l70 30 78-46 84 42 78-28 80 26v104H0Z"
        fill="url(#hill)"
        opacity="0.55"
      />
      <path d="M0 158 80 128l86 24 92-34 92 38 74-22 56 18v68H0Z" fill="url(#hill)" />
      <g transform="translate(150 96)">
        <path d="M90 6 118 24v92H62V24Z" fill="#bfae8c" />
        <path d="M72 40h36v10H72zm0 20h36v10H72zm0 20h36v10H72z" fill="#8f7f61" opacity="0.65" />
        <path d="M60 118h60l14 16H46Z" fill="url(#temple)" />
        <path d="M46 134h88l14 16H32Z" fill="url(#temple)" />
        <path d="M32 150h116l16 18H16Z" fill="url(#temple)" />
        <path d="M16 168h132v52H16Z" fill="#9c8867" />
        <path d="M62 168h40v52H62Z" fill="#6f6047" opacity="0.7" />
        <path d="M90 6v-8" stroke="#8f7f61" stroke-width="3" />
      </g>
      <g fill="#1f4d43" opacity="0.75">
        <path d="M34 196c6-22 14-30 22-34-4 12-2 22 4 34Z" />
        <path d="M62 200c4-18 10-26 18-30-3 10-1 20 4 30Z" />
        <path d="M410 194c6-20 13-28 21-32-4 11-2 21 3 32Z" />
        <path d="M382 198c4-16 10-24 17-28-3 10-1 19 3 28Z" />
      </g>
      <rect y="196" width="480" height="24" fill="#d9cdb4" />
    </svg>
    <div class="overlay">
      <span class="eyebrow">第一时代</span>
      <h2>奥尔梅克</h2>
      <p>{{ mainTitle }} · 第 {{ turn }} 回合</p>
    </div>
  </section>
</template>

<style scoped>
.hero {
  position: relative;
  height: 190px;
  overflow: hidden;
  background: #cfe0d6;
}

.scene {
  width: 100%;
  height: 100%;
  display: block;
}

.overlay {
  position: absolute;
  left: 18px;
  bottom: 14px;
  right: 18px;
  color: #173d36;
}

.eyebrow {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(15, 76, 76, 0.78);
  color: #f3ecd9;
  font-size: 10px;
  letter-spacing: 0.14em;
  font-weight: 600;
}

.overlay h2 {
  margin: 6px 0 2px;
  font-size: 26px;
  line-height: 1.1;
  letter-spacing: 0.04em;
  color: #103f39;
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.5);
}

.overlay p {
  margin: 0;
  font-size: 11px;
  color: #2f5c52;
}
</style>
