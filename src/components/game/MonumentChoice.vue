<script setup lang="ts">
import { MONUMENTS } from '@/game/constants'
import type { MonumentRoute } from '@/game/types'

defineEmits<{ choose: [route: MonumentRoute] }>()

const routes = Object.values(MONUMENTS)
</script>

<template>
  <div class="overlay" role="dialog" aria-modal="true" aria-label="巨石头像路线选择">
    <div class="panel">
      <span class="eyebrow">路线锚定</span>
      <h2>第一尊巨石头像</h2>
      <p class="tiny muted intro">
        选择一尊头像，永久改变产出与对应资源的献祭转化。此选择不可撤销。
      </p>

      <div class="options">
        <button
          v-for="route in routes"
          :key="route.id"
          class="option"
          @click="$emit('choose', route.id)"
        >
          <span class="icon" aria-hidden="true">{{ route.icon }}</span>
          <div class="body">
            <strong>{{ route.name }}</strong>
            <span class="tiny muted">{{ route.description }}</span>
            <div class="effects">
              <span
                v-for="(value, key) in route.production"
                :key="key"
                class="chip tiny"
                :class="{ muted: value <= 0 }"
              >
                {{ key === 'build' ? '建造' : key === 'corn' ? '玉米' : '建材' }}
                +{{ Math.round(value * 100) }}%
              </span>
              <span class="chip tiny clay">
                {{
                  route.conversion === 'corn'
                    ? '玉米'
                    : route.conversion === 'materials'
                      ? '建材'
                      : '工具'
                }}献祭 ×1.3
              </span>
            </div>
          </div>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(10, 35, 33, 0.55);
  display: grid;
  place-items: center;
  padding: 16px;
}

.panel {
  width: min(460px, 100%);
  max-height: 90vh;
  overflow-y: auto;
  background: var(--paper-soft);
  border-radius: 22px;
  padding: 20px;
}

.eyebrow {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--jade-800);
  color: #f3ecd9;
  font-size: 10px;
  letter-spacing: 0.14em;
}

.panel h2 {
  margin: 8px 0 4px;
  font-size: 20px;
  color: var(--jade-900);
}

.intro {
  margin: 0 0 14px;
}

.options {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.option {
  display: flex;
  gap: 10px;
  padding: 12px;
  border-radius: var(--radius-md);
  background: var(--paper);
  border: 1px solid rgba(15, 76, 76, 0.1);
  text-align: left;
  transition: border-color 0.15s ease;
}

.option:active {
  border-color: var(--jade-500);
}

.icon {
  font-size: 28px;
  line-height: 1;
}

.body {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.body strong {
  font-size: 14px;
  color: var(--jade-900);
}

.effects {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 4px;
}

.chip {
  padding: 1px 7px;
  border-radius: 999px;
  background: #fff;
  border: 1px solid rgba(15, 76, 76, 0.12);
  color: var(--jade-800);
}

.chip.muted {
  opacity: 0.5;
}

.chip.clay {
  background: var(--clay-soft);
  color: var(--clay);
  border-color: transparent;
}
</style>
