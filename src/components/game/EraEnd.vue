<script setup lang="ts">
import { computed } from 'vue'
import { CHALLENGES, CIVILIZATION_TARGET, MONUMENTS } from '@/game/constants'
import type { GameState } from '@/game/types'

const props = defineProps<{ state: GameState }>()
defineEmits<{ reset: [] }>()

const title = computed(() => (props.state.eraSuccess ? '玛雅时代开启' : '时代未推进'))
const monument = computed(() =>
  props.state.monumentRoute ? MONUMENTS[props.state.monumentRoute] : null,
)
const challengeNames = computed(() =>
  CHALLENGES.filter((challenge) => props.state.challenges.includes(challenge.id)).map(
    (challenge) => challenge.name,
  ),
)
const mainComplete = computed(() => props.state.mainChain.completed.includes('firstDate'))
const year = computed(() => 1500 - (props.state.turn - 1) * 20)
const quality = computed(() =>
  props.state.mainChain.quality === null ? null : Math.round(props.state.mainChain.quality * 100),
)
</script>

<template>
  <div class="era-end" :class="{ success: state.eraSuccess }">
    <div class="panel">
      <span class="eyebrow">{{
        state.eraSuccess ? `公元前 ${year} 年 · 时代门槛` : '奥尔梅克时代终结'
      }}</span>
      <h1>{{ title }}</h1>
      <p class="summary">
        {{
          state.eraSuccess
            ? '你带领奥尔梅克走过了第一段成形的历史，萨满们开始记录新的历法。玛雅时代正式展开。'
            : (state.eraFailureReason ??
              `文明点只有 ${Math.round(state.civilization)}，未能达到 ${CIVILIZATION_TARGET} 点。`)
        }}
      </p>

      <div class="stats">
        <div class="stat">
          <span class="tiny muted">最终文明点</span>
          <strong>{{ Math.round(state.civilization) }}</strong>
        </div>
        <div class="stat">
          <span class="tiny muted">人口</span>
          <strong>{{ state.population }}</strong>
        </div>
        <div class="stat">
          <span class="tiny muted">神恩</span>
          <strong>{{ Math.round(state.favor) }}</strong>
        </div>
        <div class="stat">
          <span class="tiny muted">累计知识</span>
          <strong>{{ Math.round(state.knowledgeEarned) }}</strong>
        </div>
      </div>

      <div class="line">
        <span class="tiny muted">主线</span>
        <strong>{{ mainComplete ? '主线已完成' : '主线未完成' }}</strong>
      </div>
      <div v-if="monument" class="line">
        <span class="tiny muted">巨石头像路线</span>
        <strong>{{ monument.icon }} {{ monument.name }}</strong>
      </div>
      <div v-if="quality !== null" class="line">
        <span class="tiny muted">圣山升起完成质量</span>
        <strong>{{ quality }}%</strong>
      </div>
      <div class="line">
        <span class="tiny muted">吉兆 / 灾害</span>
        <strong>{{ state.omenCount }} / {{ state.disastersFaced }}</strong>
      </div>
      <div v-if="challengeNames.length" class="line">
        <span class="tiny muted">挑战目标</span>
        <strong class="tiny">{{ challengeNames.join('、') }}</strong>
      </div>

      <button class="btn btn-primary restart" @click="$emit('reset')">重新开始奥尔梅克时代</button>
      <p class="tiny muted footnote">玛雅时代的内容将在后续版本开放。</p>
    </div>
  </div>
</template>

<style scoped>
.era-end {
  position: fixed;
  inset: 0;
  z-index: 70;
  display: grid;
  place-items: center;
  padding: 18px;
  background:
    radial-gradient(circle at 50% 20%, rgba(201, 162, 39, 0.18), transparent 55%), #0b3b3b;
  color: #f2ecdc;
  overflow-y: auto;
}

.panel {
  width: min(440px, 100%);
  text-align: center;
  padding: 24px 20px;
  border-radius: 24px;
  background: rgba(246, 241, 231, 0.06);
  border: 1px solid rgba(246, 241, 231, 0.14);
}

.eyebrow {
  display: inline-block;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(201, 162, 39, 0.9);
  color: #3b2d06;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
}

h1 {
  margin: 12px 0 6px;
  font-size: 30px;
  letter-spacing: 0.06em;
}

.summary {
  font-size: 13px;
  line-height: 1.7;
  color: rgba(242, 236, 220, 0.82);
  margin: 0 0 16px;
}

.stats {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
  margin-bottom: 14px;
}

.stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px;
  border-radius: var(--radius-md);
  background: rgba(246, 241, 231, 0.08);
}

.stat strong {
  font-size: 20px;
  color: var(--gold-soft);
}

.stat .muted {
  color: rgba(242, 236, 220, 0.6);
}

.line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 4px;
  border-top: 1px solid rgba(246, 241, 231, 0.12);
  text-align: left;
}

.line strong {
  color: var(--gold-soft);
}

.restart {
  width: 100%;
  margin-top: 18px;
  background: var(--gold);
  color: #3b2d06;
}

.footnote {
  margin: 10px 0 0;
  color: rgba(242, 236, 220, 0.5);
}
</style>
