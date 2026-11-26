<script setup lang="ts">
import { computed } from 'vue'
import { FAVOR_BANDS } from '@/game/constants'
import type { FavorBand, FavorTrend } from '@/game/types'

const props = defineProps<{
  ratio: number
  disabled: boolean
  risk: FavorBand
  trend: FavorTrend
  ritualLabel: string
  ritualHigh: boolean
  ritualChallengePending: boolean
}>()

const emit = defineEmits<{
  change: [value: number]
}>()

const sacrificePct = computed(() => Math.round(props.ratio * 100))
const retentionPct = computed(() => 100 - sacrificePct.value)
const developmentLevel = computed(() =>
  retentionPct.value >= 80 ? '高' : retentionPct.value >= 60 ? '中' : '低',
)
const riskLabel = computed(() => FAVOR_BANDS[props.risk].label)
const trendLabel = computed(() =>
  props.trend === 'up' ? '回升' : props.trend === 'down' ? '下滑' : '平稳',
)

function updateFromRetention(event: Event) {
  const retention = Number((event.target as HTMLInputElement).value)
  emit('change', (100 - retention) / 100)
}
</script>

<template>
  <section class="sacrifice card">
    <div class="section-title">
      <span>献祭分流</span>
      <span class="pill" :class="risk === 'danger' ? 'danger' : risk === 'warn' ? 'gold' : ''">
        风险 {{ riskLabel }} · 趋势 {{ trendLabel }}
      </span>
    </div>
    <p class="tiny muted hint">
      分流本期净产出的玉米、建材与工具，不消耗知识；献祭提升神恩，不直接产生文明点。
    </p>
    <p v-if="ritualHigh" class="tiny ritual-hint">
      本回合是祭期<b>吉期</b>，献祭换到的神恩更多。
      <template v-if="ritualChallengePending">完成一次献祭即可推进挑战目标「吉期之祭」。</template>
    </p>
    <p v-else-if="ritualChallengePending" class="tiny muted ritual-hint">
      本回合祭期为{{ ritualLabel }}，吉期再献祭更划算。
    </p>

    <div class="split-labels">
      <span>发展投入 {{ developmentLevel }}</span>
      <span>献祭供奉 {{ sacrificePct }}%</span>
    </div>
    <input
      type="range"
      min="0"
      max="100"
      step="5"
      :value="retentionPct"
      :disabled="disabled"
      aria-label="献祭与发展投入分流"
      :aria-valuetext="`发展投入 ${retentionPct}%，献祭 ${sacrificePct}%`"
      :style="{
        '--thumb': 'var(--clay)',
        '--track': `linear-gradient(90deg, #e2ddd1 ${retentionPct}%, var(--clay) ${retentionPct}%)`,
      }"
      @input="updateFromRetention"
    />
  </section>
</template>

<style scoped>
.sacrifice {
  padding: 14px 16px 16px;
}

.hint {
  margin: 5px 0 10px;
}

.ritual-hint {
  margin: 0 0 10px;
  color: var(--clay);
}

.split-labels {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 10px;
  font-weight: 600;
  color: var(--ink-soft);
  margin-bottom: 2px;
}

.split-labels span:last-child {
  color: var(--clay);
}
</style>
