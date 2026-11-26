<script setup lang="ts">
import { computed } from 'vue'
import { LABOR_HINTS, LABOR_ICONS, LABOR_LABELS } from '@/game/constants'
import type { GameState, LaborKey, LaborOutputPreview } from '@/game/types'

const props = defineProps<{
  labor: GameState['labor']
  outputs: Record<LaborKey, LaborOutputPreview>
  cap: number
  used: number
  disabled: boolean
}>()

const emit = defineEmits<{
  change: [key: LaborKey, value: number]
  reset: []
  auto: []
}>()

const keys: LaborKey[] = ['farm', 'gather', 'workshop', 'build', 'priest']
const idle = computed(() => Math.max(0, props.cap - props.used))
const over = computed(() => props.used > props.cap)

const colors: Record<LaborKey, string> = {
  farm: '#3f9d72',
  gather: '#6a8f4f',
  workshop: '#3f86b8',
  build: '#c47b46',
  priest: '#8e6bb5',
}

function update(key: LaborKey, raw: string | number) {
  const value = typeof raw === 'string' ? Number(raw) : raw
  emit('change', key, Number.isFinite(value) ? value : 0)
}

function step(key: LaborKey, delta: number) {
  emit('change', key, props.labor[key] + delta)
}

function pct(value: number): number {
  return props.cap > 0 ? (value / props.cap) * 100 : 0
}

function formatAmount(value: number): string {
  const rounded = Math.round(value * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}
</script>

<template>
  <section class="labor card">
    <div class="section-title">
      <span>劳动力分配</span>
      <span class="pill" :class="{ danger: over }">可用 {{ cap }} · 已用 {{ used }}</span>
    </div>
    <p class="hint tiny muted">
      剩余 {{ idle }} 人闲置。{{
        over ? '已超编，请减少分配。' : '食物或住房不足只会停止人口增长。'
      }}
    </p>

    <div class="rows">
      <div v-for="key in keys" :key="key" class="row">
        <div class="row-head">
          <span class="icon" :style="{ background: colors[key] }" aria-hidden="true">
            {{ LABOR_ICONS[key] }}
          </span>
          <div class="name">
            <strong>{{ LABOR_LABELS[key] }}</strong>
            <small>{{ LABOR_HINTS[key] }}</small>
          </div>
          <div class="stepper">
            <button
              class="step"
              :disabled="disabled || labor[key] <= 0"
              :aria-label="`减少${LABOR_LABELS[key]}劳动力`"
              @click="step(key, -1)"
            >
              −
            </button>
            <span class="count">{{ labor[key] }}</span>
            <button
              class="step"
              :disabled="disabled || idle <= 0"
              :aria-label="`增加${LABOR_LABELS[key]}劳动力`"
              @click="step(key, 1)"
            >
              +
            </button>
          </div>
        </div>
        <div class="output">
          <span class="output-value">
            {{ outputs[key].label }} <strong>+{{ formatAmount(outputs[key].amount) }}</strong>
            <span class="tiny muted">/回合</span>
          </span>
          <span v-if="outputs[key].detail" class="output-detail tiny muted">
            {{ outputs[key].detail }}
          </span>
        </div>
        <input
          type="range"
          min="0"
          :max="cap"
          step="1"
          :value="labor[key]"
          :disabled="disabled"
          :aria-label="LABOR_LABELS[key]"
          :style="{
            '--thumb': colors[key],
            '--track': `linear-gradient(90deg, ${colors[key]} ${pct(labor[key])}%, #e2ddd1 ${pct(labor[key])}%)`,
          }"
          @input="update(key, ($event.target as HTMLInputElement).value)"
        />
      </div>
    </div>

    <div class="actions">
      <button class="btn btn-ghost btn-small auto" :disabled="disabled" @click="emit('auto')">
        自动分配
      </button>
      <button class="btn btn-ghost btn-small reset" :disabled="disabled" @click="emit('reset')">
        清空
      </button>
    </div>
  </section>
</template>

<style scoped>
.labor {
  padding: 14px 16px 16px;
}

.hint {
  margin: 5px 0 10px;
}

.rows {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.row-head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.icon {
  width: 24px;
  height: 24px;
  border-radius: 7px;
  display: grid;
  place-items: center;
  font-size: 13px;
  flex: none;
}

.name {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.name strong {
  font-size: 12px;
  color: var(--jade-900);
}

.name small {
  font-size: 10px;
  color: var(--ink-soft);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.output {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 4px 0 3px 32px;
  padding: 3px 7px;
  border-radius: 6px;
  background: var(--paper);
}

.output-value {
  flex: none;
  font-size: 10px;
  color: var(--ink-soft);
  white-space: nowrap;
}

.output-value strong {
  font-size: 12px;
  color: var(--jade-800);
}

.output-detail {
  min-width: 0;
  overflow: hidden;
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.stepper {
  display: flex;
  align-items: center;
  gap: 5px;
}

.step {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--jade-100);
  color: var(--jade-800);
  font-size: 15px;
  font-weight: 700;
  line-height: 1;
}

.step:disabled {
  opacity: 0.35;
}

.count {
  min-width: 18px;
  text-align: center;
  font-size: 13px;
  font-weight: 700;
  color: var(--jade-900);
}

.actions {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}

.actions .btn {
  flex: 1;
}
</style>
