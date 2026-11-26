<script setup lang="ts">
import { computed } from 'vue'
import {
  BUILDINGS,
  SAN_LORENZO_PROJECT,
  SAN_LORENZO_STAGE_IDS,
  isSanLorenzoBuilt,
  sanLorenzoStagesBuilt,
} from '@/game/buildings'
import { CIVILIZATION_TARGET, FAVOR_BANDS, TOTAL_TURNS } from '@/game/constants'
import { MAIN_NODES, availableMainNodes } from '@/game/events'
import { favorBand, favorTrend } from '@/game/formulas'
import { TECHS } from '@/game/techs'
import type { GameState } from '@/game/types'

const props = defineProps<{ state: GameState }>()

const turnsLeft = computed(() => Math.max(0, TOTAL_TURNS - props.state.turn + 1))
const completed = computed(() => props.state.mainChain.completed.length)
const mainComplete = computed(() => props.state.mainChain.completed.includes('firstDate'))
const availableIds = computed(() => availableMainNodes(props.state))
const sanLorenzoAvailable = computed(() => availableIds.value.includes('sanLorenzo'))
const sanLorenzoBuilt = computed(() => sanLorenzoStagesBuilt(props.state.buildings))
const sanLorenzoComplete = computed(() => isSanLorenzoBuilt(props.state.buildings))
const sanLorenzoNextStage = computed(
  () =>
    SAN_LORENZO_STAGE_IDS.map((id) => BUILDINGS[id]).find(
      (def) => (props.state.buildings[def.id] ?? 0) < 1,
    ) ?? null,
)
const availableNodes = computed(() =>
  availableIds.value
    .map((id) => MAIN_NODES.find((node) => node.id === id))
    .filter((node): node is (typeof MAIN_NODES)[number] => node !== undefined),
)
const focusNode = computed(() => availableNodes.value[0] ?? null)
const focusLabel = computed(() => {
  if (mainComplete.value) return '已完成'
  const first = focusNode.value
  if (!first) return '等待前置条件'
  return availableNodes.value.length > 1
    ? `${first.title} 等 ${availableNodes.value.length} 项`
    : first.title
})
const quality = computed(() =>
  props.state.mainChain.quality === null ? null : Math.round(props.state.mainChain.quality * 100),
)
const bandLabel = computed(() => FAVOR_BANDS[favorBand(props.state.favor)].label)
const trendLabel = computed(() => {
  const trend = favorTrend(props.state)
  return trend === 'up' ? '回升' : trend === 'down' ? '下滑' : '平稳'
})
const remainingPoints = computed(() =>
  Math.max(0, CIVILIZATION_TARGET - Math.round(props.state.civilization)),
)
const gateDeferred = computed(() => props.state.flags.mayaGateDeferred)
const gatePending = computed(() =>
  props.state.pendingEvents.some((event) => event.id === 'mayaGate'),
)
const gateOpen = computed(
  () =>
    mainComplete.value &&
    (props.state.civilization >= CIVILIZATION_TARGET || gateDeferred.value || gatePending.value),
)
const pendingCount = computed(
  () => props.state.pendingEvents.filter((event) => event.kind !== 'guidance').length,
)
const turnsLabel = computed(() =>
  gateOpen.value ? '玛雅之门已开启' : `剩余 ${turnsLeft.value} 回合`,
)
const penaltyHint = computed(() =>
  props.state.flags.laVentaPenalty
    ? '放弃大工程：若本时代发生灾害，进入玛雅时额外 -3 文明点。'
    : '',
)
const calendarHint = computed(() => {
  const firstDateOpen = availableIds.value.includes('firstDate')
  const theaterOpen = availableIds.value.includes('theater')
  if (!firstDateOpen && !theaterOpen) return ''
  if (props.state.techs.includes('calendarSeed')) return ''
  return `「刻下日期的人」还需「${TECHS.calendarSeed.name}」：${TECHS.calendarSeed.requirement}，${TECHS.calendarSeed.cost} 知识。`
})
</script>

<template>
  <section class="era-goal card">
    <div class="section-title">
      <span>时代目标</span>
      <span class="pill" :class="{ danger: turnsLeft <= 3 && !gateOpen }">
        {{ turnsLabel }}
      </span>
    </div>
    <div class="line">
      <span>主线</span>
      <strong>{{ focusLabel }} · {{ completed }} / {{ MAIN_NODES.length }}</strong>
    </div>
    <p v-for="node in availableNodes" :key="node.id" class="tiny muted node-hint">
      {{ node.title }}：{{ node.trigger }}
    </p>
    <p v-if="sanLorenzoAvailable" class="tiny muted node-hint">
      {{ SAN_LORENZO_PROJECT.name }}营建 {{ sanLorenzoBuilt }} /
      {{ SAN_LORENZO_PROJECT.stageIds.length }}
      <template v-if="!sanLorenzoComplete && sanLorenzoNextStage">
        · 下一段：{{ sanLorenzoNextStage.name }}
      </template>
      <template v-else-if="sanLorenzoComplete">· 建筑群已建成，等待节点 3 结算</template>
    </p>
    <p v-if="calendarHint" class="tiny muted node-hint">{{ calendarHint }}</p>
    <div class="line">
      <span>文明点</span>
      <strong :class="{ good: state.civilization >= CIVILIZATION_TARGET }">
        {{ Math.round(state.civilization) }} / {{ CIVILIZATION_TARGET }}
        <span v-if="remainingPoints > 0" class="tiny muted">还差 {{ remainingPoints }}</span>
      </strong>
    </div>
    <div class="line">
      <span>神恩</span>
      <strong>{{ bandLabel }} · {{ trendLabel }}</strong>
    </div>
    <div v-if="quality !== null" class="line">
      <span>圣山升起完成质量</span>
      <strong>{{ quality }}%</strong>
    </div>
    <p v-if="penaltyHint" class="tiny danger-text">{{ penaltyHint }}</p>
    <p v-if="gateDeferred" class="tiny good-text">玛雅之门已开启，可从事件记录页随时进入。</p>
    <p v-else-if="gateOpen" class="tiny good-text">玛雅之门已开启，可选择立即进入或继续经营。</p>
    <p v-else-if="mainComplete" class="tiny muted">
      主线已完成，还需 {{ remainingPoints }} 文明点；第 {{ TOTAL_TURNS }} 回合结算后仍不足将失败。
    </p>
    <p v-else class="tiny muted">
      第 {{ TOTAL_TURNS }} 回合结束时，主线未完成或文明点不足 {{ CIVILIZATION_TARGET }} 将失败。
    </p>
    <p v-if="pendingCount > 0" class="tiny pending-text">
      有 {{ pendingCount }} 个待处理事件，将按优先级依次弹出。
    </p>
  </section>
</template>

<style scoped>
.era-goal {
  padding: 12px 16px 14px;
}

.line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 3px 0;
  font-size: 11px;
}

.line strong {
  color: var(--jade-900);
}

.line strong.good,
.good-text {
  color: var(--jade-700);
}

.danger-text {
  color: var(--danger);
  margin: 8px 0 0;
}

.node-hint {
  margin: 0 0 4px;
  line-height: 1.5;
}

.pending-text {
  color: var(--clay);
  margin: 6px 0 0;
}

.card p {
  margin-top: 8px;
}
</style>
