<script setup lang="ts">
import { computed } from 'vue'
import { FAVOR_BANDS } from '@/game/constants'
import type { FavorBand, FavorTrend } from '@/game/types'

const props = defineProps<{
  band: FavorBand
  trend: FavorTrend
  forecast: { turn: number; efficiency: number }[]
}>()

const bandLabel = computed(() => FAVOR_BANDS[props.band].label)
const trendLabel = computed(() =>
  props.trend === 'up' ? '回升' : props.trend === 'down' ? '下滑' : '平稳',
)
const currentTurn = computed(() => props.forecast[0]?.turn ?? 1)

function eLabel(value: number): string {
  if (value >= 1.2) return '高'
  if (value >= 1) return '普通'
  return '低'
}
</script>

<template>
  <div class="status-strip" :class="band">
    <span class="item">
      <span aria-hidden="true">🗿</span>
      神恩
      <strong>{{ bandLabel }} · {{ trendLabel }}</strong>
    </span>
    <span class="divider" aria-hidden="true" />
    <span class="item calendar">
      <span aria-hidden="true">📅</span>
      历法
      <span
        v-for="entry in forecast"
        :key="entry.turn"
        class="e-chip"
        :class="{ current: entry.turn === currentTurn }"
      >
        {{ entry.turn === currentTurn ? '当前' : `+${entry.turn - currentTurn}` }}
        · {{ eLabel(entry.efficiency) }}
      </span>
    </span>
  </div>
</template>

<style scoped>
.status-strip {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 10px;
  padding: 8px 16px;
  background: #fffdf8;
  border-bottom: 1px solid rgba(15, 76, 76, 0.08);
  font-size: 11px;
  color: var(--ink-soft);
}

.status-strip.warn {
  background: #fdf6df;
}

.status-strip.danger {
  background: #fbebe7;
}

.item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.calendar {
  flex-wrap: wrap;
}

.item strong {
  color: var(--jade-800);
}

.e-chip {
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--jade-100);
  color: var(--jade-700);
  font-size: 9px;
  font-weight: 600;
  white-space: nowrap;
}

.e-chip.current {
  background: var(--jade-700);
  color: #fff;
}

.status-strip.danger .item strong {
  color: var(--danger);
}

.divider {
  width: 1px;
  height: 12px;
  background: rgba(15, 76, 76, 0.14);
}
</style>
