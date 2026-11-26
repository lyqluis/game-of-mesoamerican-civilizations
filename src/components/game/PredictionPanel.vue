<script setup lang="ts">
import { computed } from 'vue'
import type { TurnPreview } from '@/game/types'

const props = defineProps<{
  preview: TurnPreview
}>()

function eLabel(value: number): string {
  if (value >= 1.2) return '高'
  if (value >= 1) return '普通'
  return '低'
}

const stateTurn = computed(() => props.preview.ritualForecast[0]?.turn ?? 1)
const statuses = computed(() => [
  { label: '食物', ok: !props.preview.foodShortage, badText: '不足' },
  { label: '住房', ok: !props.preview.housingPressure, badText: '紧张' },
  { label: '工具', ok: !props.preview.toolShortage, badText: '短缺' },
])
</script>

<template>
  <section class="prediction card">
    <div class="section-title">
      <span>经营检查</span>
      <span class="pill" :class="{ danger: !preview.laborValid }">
        {{ preview.laborValid ? '分配有效' : '超出劳动力' }}
      </span>
    </div>

    <div class="forecast">
      <span class="tiny muted">历法效率</span>
      <span
        v-for="entry in preview.ritualForecast"
        :key="entry.turn"
        class="e-chip tiny"
        :class="{ current: entry.turn === stateTurn }"
      >
        {{ entry.turn === stateTurn ? '本回合' : `+${entry.turn - stateTurn} 回合` }}
        · {{ eLabel(entry.efficiency) }}
      </span>
      <span v-if="!preview.ritualForecast.length" class="tiny muted">未知</span>
    </div>

    <div class="statuses">
      <span
        v-for="status in statuses"
        :key="status.label"
        class="status tiny"
        :class="{ bad: !status.ok }"
      >
        {{ status.ok ? `${status.label}充足` : `${status.label}${status.badText}` }}
      </span>
      <span class="status tiny" :class="{ bad: preview.toolShortage }">
        工具效率 {{ preview.production.toolEfficiencyActive ? '生效' : '未生效' }}
      </span>
    </div>

    <p v-if="!preview.laborValid" class="warn tiny">劳动力超编，请先调整分配。</p>
  </section>
</template>

<style scoped>
.prediction {
  padding: 14px 16px 16px;
}

.forecast {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
  padding: 6px 0;
  border-top: 1px dashed rgba(15, 76, 76, 0.1);
}

.e-chip {
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--jade-100);
  color: var(--jade-700);
  font-weight: 600;
}

.e-chip.current {
  background: var(--jade-700);
  color: #fff;
}

.statuses {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 5px;
}

.status {
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--jade-100);
  color: var(--jade-700);
  font-weight: 600;
}

.status.bad {
  background: #f6dedb;
  color: var(--danger);
}

.warn {
  margin: 7px 0 0;
  color: var(--danger);
}
</style>
