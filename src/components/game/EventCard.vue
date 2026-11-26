<script setup lang="ts">
import { computed } from 'vue'
import { CHALLENGES, CIVILIZATION_TARGET, MONUMENTS, STRUCTURAL_UPGRADES } from '@/game/constants'
import { MAIN_NODES, eventDefinition, mainNodeStatus, mainNodeTitle } from '@/game/events'
import type { EventId, GameState, MainNodeId } from '@/game/types'
import TurnHistory from './TurnHistory.vue'

const props = defineProps<{ state: GameState }>()
defineEmits<{ enterMaya: []; reopenEvent: [id: EventId] }>()

const progress = computed(() =>
  Math.min(100, (props.state.civilization / CIVILIZATION_TARGET) * 100),
)
const availableNodes = computed(() =>
  MAIN_NODES.filter((node) => {
    const status = mainNodeStatus(props.state, node.id)
    return status === 'ready' || status === 'available'
  }),
)
const mainComplete = computed(() => props.state.mainChain.completed.includes('firstDate'))
const monument = computed(() =>
  props.state.monumentRoute ? MONUMENTS[props.state.monumentRoute] : null,
)
const remaining = computed(() => Math.max(0, CIVILIZATION_TARGET - props.state.civilization))
const gateDeferred = computed(
  () => props.state.flags.mayaGateDeferred && props.state.status === 'playing',
)
const pendingMainIds = computed(
  () =>
    new Set(
      props.state.pendingEvents
        .filter((event) => event.kind === 'main' || event.kind === 'milestone')
        .map((event) => event.id),
    ),
)
const deferredEvents = computed(() => props.state.pendingEvents.filter((event) => event.deferred))

function statusOf(id: MainNodeId) {
  return mainNodeStatus(props.state, id)
}

function prerequisiteLabel(id: MainNodeId): string {
  const node = MAIN_NODES.find((item) => item.id === id)
  if (!node || node.requires.length === 0) return ''
  return node.requires.map((required) => mainNodeTitle(required)).join('、')
}
</script>

<template>
  <section class="log card">
    <div class="section-title">
      <span>文明点</span>
      <span class="pill" :class="{ gold: mainComplete }">
        {{ Math.round(state.civilization) }} / {{ CIVILIZATION_TARGET }}
      </span>
    </div>
    <div class="progress">
      <div class="fill" :style="{ width: `${progress}%` }" />
    </div>
    <p v-if="mainComplete && remaining > 0" class="tiny note">
      主线已完成，还需 {{ remaining }} 文明点。继续推进结构升级或完成挑战目标。
    </p>
    <p v-else-if="!mainComplete" class="tiny muted note">
      当前可推进：
      {{
        availableNodes.length
          ? availableNodes.map((node) => node.title).join(' / ')
          : '等待前置条件'
      }}
    </p>

    <div v-if="gateDeferred" class="gate-cta">
      <div>
        <strong>玛雅之门已开启</strong>
        <p class="tiny">你选择了稍后进入，可继续经营奥尔梅克。</p>
      </div>
      <button class="btn btn-primary" @click="$emit('enterMaya')">进入玛雅</button>
    </div>

    <div v-if="deferredEvents.length" class="block deferred-panel">
      <h3>本回合待决</h3>
      <div class="deferred-list">
        <article v-for="event in deferredEvents" :key="event.id" class="deferred-item">
          <div>
            <strong class="tiny">{{ eventDefinition(event.id).title }}</strong>
            <p class="tiny muted">本回合结束前必须处理。</p>
          </div>
          <button class="btn btn-primary btn-small" @click="$emit('reopenEvent', event.id)">
            继续决定
          </button>
        </article>
      </div>
    </div>

    <div class="block">
      <h3>主线任务</h3>
      <div class="quest-list">
        <article
          v-for="node in MAIN_NODES"
          :key="node.id"
          class="quest"
          :class="{
            done: statusOf(node.id) === 'completed',
            current: statusOf(node.id) === 'ready' || statusOf(node.id) === 'available',
            locked: statusOf(node.id) === 'locked',
          }"
        >
          <span class="mark" aria-hidden="true">
            {{
              statusOf(node.id) === 'completed'
                ? '✓'
                : statusOf(node.id) === 'ready' || statusOf(node.id) === 'available'
                  ? '▸'
                  : '·'
            }}
          </span>
          <div class="quest-body">
            <div class="quest-head">
              <strong>{{ node.title }}</strong>
              <span class="pill">{{ node.type }}</span>
              <span class="tiny muted">{{
                node.id === 'laVenta' ? '+10 × 质量' : `+${node.civilization}`
              }}</span>
              <span
                v-if="node.id === 'laVenta' && state.mainChain.quality !== null"
                class="tiny muted"
              >
                完成质量 {{ Math.round(state.mainChain.quality * 100) }}%
              </span>
            </div>
            <span class="tiny muted">{{ node.trigger }}</span>
            <span v-if="pendingMainIds.has(node.id)" class="tiny trigger">
              已检验通过，待弹窗
            </span>
            <span v-else-if="statusOf(node.id) === 'ready'" class="tiny trigger">
              条件已满足，本回合将触发
            </span>
            <span v-else-if="statusOf(node.id) === 'completed'" class="tiny done-text">
              已完成
            </span>
            <span v-else-if="statusOf(node.id) === 'locked'" class="tiny muted">
              前置：{{ prerequisiteLabel(node.id) || '—' }}
            </span>
          </div>
        </article>
      </div>
    </div>

    <div v-if="monument" class="route-note">
      <span class="tiny muted">巨石头像路线</span>
      <strong class="tiny">{{ monument.icon }} {{ monument.name }}</strong>
    </div>

    <div class="block">
      <h3>文明点来源</h3>
      <div class="source-list">
        <div
          v-for="upgrade in STRUCTURAL_UPGRADES"
          :key="upgrade.id"
          class="source"
          :class="{ done: state.structuralUpgrades.includes(upgrade.id) }"
        >
          <span class="source-name">{{ upgrade.name }}</span>
          <span class="tiny muted">{{ upgrade.requirement }}</span>
          <strong class="tiny">+{{ upgrade.points }}</strong>
        </div>
        <div
          v-for="challenge in CHALLENGES"
          :key="challenge.id"
          class="source"
          :class="{ done: state.challenges.includes(challenge.id) }"
        >
          <span class="source-name">{{ challenge.name }}</span>
          <span class="tiny muted">{{ challenge.requirement }}</span>
          <strong class="tiny">+{{ challenge.points }}</strong>
        </div>
        <p class="tiny muted source-note">
          科技、支线、献祭与历法节点不直接给文明点。挑战目标在主线完成后结算。
        </p>
      </div>
    </div>

    <TurnHistory :state="state" />
  </section>
</template>

<style scoped>
.log {
  padding: 14px 16px 16px;
}

.progress {
  height: 8px;
  border-radius: 999px;
  background: var(--paper-deep);
  overflow: hidden;
  margin: 8px 0 6px;
}

.fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--jade-500), var(--gold));
}

.note {
  margin: 4px 0 0;
}

.gate-cta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 10px;
  padding: 10px 12px;
  border-radius: var(--radius-md);
  background: linear-gradient(135deg, #f6eccb, #fbf6e8);
  border: 1px solid rgba(201, 162, 39, 0.28);
}

.gate-cta strong {
  display: block;
  color: var(--jade-900);
  font-size: 13px;
}

.gate-cta p {
  margin: 2px 0 0;
}

.gate-cta .btn {
  flex: none;
  white-space: nowrap;
}

.deferred-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.deferred-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 10px;
  border-radius: var(--radius-md);
  background: linear-gradient(135deg, #f6eccb, #fbf6e8);
  border: 1px solid rgba(201, 162, 39, 0.28);
}

.deferred-item strong {
  display: block;
  color: var(--jade-900);
}

.deferred-item p {
  margin: 2px 0 0;
}

.deferred-item .btn {
  flex: none;
  white-space: nowrap;
}

.block {
  margin-top: 13px;
  padding-top: 10px;
  border-top: 1px dashed rgba(15, 76, 76, 0.12);
}

.block h3 {
  margin: 0 0 6px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--ink-soft);
  text-transform: uppercase;
}

.quest-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.quest {
  display: flex;
  gap: 8px;
  padding: 8px 9px;
  border-radius: var(--radius-sm);
  background: var(--paper);
  opacity: 0.78;
}

.quest.current {
  opacity: 1;
  background: var(--jade-100);
  border: 1px solid rgba(47, 146, 126, 0.18);
}

.quest.done {
  opacity: 0.58;
}

.quest.locked {
  opacity: 0.55;
}

.mark {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  flex: none;
  background: #fff;
  color: var(--jade-700);
  font-size: 10px;
  font-weight: 700;
}

.quest.done .mark {
  background: var(--jade-600);
  color: #fff;
}

.quest-body {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.quest-head {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.quest-head strong {
  font-size: 12px;
  color: var(--jade-900);
}

.trigger {
  color: var(--clay);
  font-weight: 600;
}

.done-text {
  color: var(--jade-600);
}

.window {
  color: var(--gold);
  font-weight: 700;
}

.route-note {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 10px;
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  background: var(--clay-soft);
  color: var(--clay);
}

.source-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.source {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 1px 8px;
  padding: 7px 9px;
  border-radius: var(--radius-sm);
  background: var(--paper);
  opacity: 0.72;
}

.source.done {
  opacity: 1;
  background: #e7f2e8;
}

.source-name {
  font-size: 12px;
  font-weight: 600;
  color: var(--jade-900);
}

.source strong {
  color: var(--jade-600);
  grid-row: span 2;
  align-self: center;
}

.source .tiny.muted {
  grid-column: 1;
}

.source-note {
  margin: 3px 0 0;
}
</style>
