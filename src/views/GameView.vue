<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
import { useGameStore } from '@/stores/game'
import { BUILDINGS } from '@/game/buildings'
import { CIVILIZATION_TARGET, RESOURCE_ICONS, RESOURCE_LABELS, TOTAL_TURNS } from '@/game/constants'
import {
  MAIN_NODES,
  availableMainNodes,
  monumentMaterialsDiscount,
  monumentToolsDiscount,
} from '@/game/events'
import { favorBand, ritualBand, ritualBandLabel, ritualEfficiency } from '@/game/formulas'
import type { BuildId, LaborKey, MonumentRoute, TechId } from '@/game/types'
import AppHeader from '@/components/layout/AppHeader.vue'
import ResourceBar from '@/components/layout/ResourceBar.vue'
import StatusStrip from '@/components/layout/StatusStrip.vue'
import BottomNav from '@/components/layout/BottomNav.vue'
import HeroCard from '@/components/game/HeroCard.vue'
import LaborAllocator from '@/components/game/LaborAllocator.vue'
import SacrificeControl from '@/components/game/SacrificeControl.vue'
import PredictionPanel from '@/components/game/PredictionPanel.vue'
import BuildQueue from '@/components/game/BuildQueue.vue'
import BuildCatalog from '@/components/game/BuildCatalog.vue'
import TechTrack from '@/components/game/TechTrack.vue'
import EventCard from '@/components/game/EventCard.vue'
import EraGoalPanel from '@/components/game/EraGoalPanel.vue'
import FavorEventBar from '@/components/game/FavorEventBar.vue'
import EventModal from '@/components/game/EventModal.vue'
import TurnReport from '@/components/game/TurnReport.vue'
import MonumentChoice from '@/components/game/MonumentChoice.vue'
import EraEnd from '@/components/game/EraEnd.vue'
import GameMenu from '@/components/game/GameMenu.vue'

const store = useGameStore()
const isDev = import.meta.env.DEV
const DevPanel = isDev ? defineAsyncComponent(() => import('@/components/dev/DevPanel.vue')) : null
const showResetConfirm = ref(false)
const devOpen = ref(false)

function onDevKeydown(event: KeyboardEvent) {
  if (!isDev) return
  if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'd') {
    event.preventDefault()
    devOpen.value = !devOpen.value
  }
}

onMounted(() => {
  store.load()
  if (isDev) window.addEventListener('keydown', onDevKeydown)
})

onBeforeUnmount(() => {
  if (isDev) window.removeEventListener('keydown', onDevKeydown)
})

const state = computed(() => store.state)
const preview = computed(() => store.preview)
const planning = computed(() => state.value.status === 'playing')
const availableIds = computed(() => availableMainNodes(state.value))
const availableNodes = computed(() =>
  availableIds.value
    .map((id) => MAIN_NODES.find((node) => node.id === id))
    .filter((node): node is (typeof MAIN_NODES)[number] => node !== undefined),
)
const mainTitle = computed(() => {
  const nodes = availableNodes.value
  if (nodes.length === 0) {
    return state.value.mainChain.completed.includes('firstDate') ? '主线已完成' : '主线 · 等待前置'
  }
  const first = nodes[0]
  if (!first) return '主线'
  return nodes.length === 1 ? first.title : `${first.title} 等 ${nodes.length} 项`
})
const turnsLeft = computed(() => Math.max(0, TOTAL_TURNS - state.value.turn + 1))
const mainComplete = computed(() => state.value.mainChain.completed.includes('firstDate'))
const monumentDiscount = computed(() => monumentMaterialsDiscount(state.value))
const monumentToolDiscount = computed(() => monumentToolsDiscount(state.value))
const gateQueued = computed(() =>
  state.value.pendingEvents.some((event) => event.id === 'mayaGate'),
)
const headerStatus = computed(() => {
  if (state.value.flags.mayaGateDeferred) return '玛雅之门已开启 · 可随时进入'
  if (mainComplete.value) {
    if (gateQueued.value) return '玛雅之门已开启 · 待选择'
    return state.value.civilization >= CIVILIZATION_TARGET
      ? '玛雅之门已开启'
      : `文明点 ${Math.round(state.value.civilization)} / ${CIVILIZATION_TARGET}`
  }
  return `剩余 ${turnsLeft.value} 回合`
})
const eventAlert = computed(
  () =>
    planning.value &&
    ((state.value.currentEvent !== null && state.value.currentEvent.kind !== 'guidance') ||
      state.value.pendingEvents.some((event) => event.kind !== 'guidance') ||
      state.value.flags.mayaGateDeferred),
)
const currentBand = computed(() => favorBand(state.value.favor))
const ritualLabel = computed(() => ritualBandLabel(state.value, state.value.turn))
const ritualHigh = computed(
  () => ritualBand(ritualEfficiency(state.value, state.value.turn)) === 'high',
)
const ritualChallengePending = computed(() => !state.value.challenges.includes('highSacrifice'))
const pendingEventCount = computed(
  () => state.value.pendingEvents.filter((event) => event.kind !== 'guidance').length,
)
const deferredCount = computed(
  () => state.value.pendingEvents.filter((event) => event.deferred).length,
)
const queuePreview = computed(() => state.value.queue[0] ?? null)
const queueDef = computed(() => (queuePreview.value ? BUILDINGS[queuePreview.value.id] : null))
const queuePct = computed(() =>
  queuePreview.value && queueDef.value
    ? Math.min(100, (queuePreview.value.progress / queueDef.value.progress) * 100)
    : 0,
)

const canEndTurn = computed(
  () =>
    planning.value &&
    !state.value.currentEvent &&
    !state.value.pendingMonument &&
    deferredCount.value === 0 &&
    preview.value.laborValid,
)

const endTurnHint = computed(() => {
  if (state.value.status !== 'playing') return '时代已结束'
  if (state.value.pendingMonument) return '请先选择巨石头像路线'
  if (state.value.currentEvent) {
    return state.value.currentEvent.kind === 'guidance' ? '请先关闭引导提示' : '请先处理当前事件'
  }
  if (deferredCount.value > 0) return `请先处理 ${deferredCount.value} 个待决事件`
  if (!preview.value.laborValid) return '劳动力超出上限'
  return ''
})

function onLaborChange(key: LaborKey, value: number) {
  store.setLaborValue(key, value)
}

function onReset() {
  showResetConfirm.value = false
  store.reset()
}

function onEndTurn() {
  if (!canEndTurn.value) return
  store.endTurn()
}

function closeMenu() {
  store.menuOpen = false
}
</script>

<template>
  <div class="game-shell">
    <AppHeader
      :turn="state.turn"
      era="奥尔梅克"
      :main-title="mainTitle"
      :completed-ids="state.mainChain.completed"
      :available-ids="availableIds"
      :turns-left="turnsLeft"
      :status-text="headerStatus"
      @menu="store.menuOpen = true"
    />

    <template v-if="state.status !== 'eraEnd'">
      <ResourceBar
        :resources="state.resources"
        :population="state.population"
        :housing="state.housing"
        :caps="preview.resourceCaps"
      />
      <StatusStrip
        :band="currentBand"
        :trend="preview.favorTrend"
        :forecast="preview.ritualForecast"
      />
      <FavorEventBar :state="state" />

      <main class="game-main">
        <section v-show="store.activeTab === 'overview'" class="tab-panel">
          <HeroCard :turn="state.turn" :main-title="mainTitle" />
          <EraGoalPanel :state="state" />
          <LaborAllocator
            :labor="state.labor"
            :outputs="preview.laborOutputs"
            :cap="preview.production.laborCap"
            :used="preview.production.laborUsed"
            :disabled="!planning"
            @change="onLaborChange"
            @reset="store.clearLabor"
            @auto="store.autoLabor"
          />
          <SacrificeControl
            :ratio="state.sacrificeRatio"
            :disabled="!planning"
            :risk="preview.favorBand"
            :trend="preview.favorTrend"
            :ritual-label="ritualLabel"
            :ritual-high="ritualHigh"
            :ritual-challenge-pending="ritualChallengePending"
            @change="store.setSacrificeRatio"
          />
          <PredictionPanel :preview="preview" />

          <section class="queue-summary card">
            <div class="section-title">
              <span>建造队列</span>
              <span class="pill">{{ store.slotsUsed }} / {{ store.slotsTotal }}</span>
            </div>
            <div v-if="queuePreview && queueDef" class="queue-line">
              <span class="q-icon">{{ queueDef.icon }}</span>
              <div class="q-body">
                <div class="q-head">
                  <strong>{{ queueDef.name }}</strong>
                  <span class="tiny muted"
                    >{{ queuePreview.progress }} / {{ queueDef.progress }}</span
                  >
                </div>
                <div class="q-track">
                  <div class="q-fill" :style="{ width: `${queuePct}%` }" />
                </div>
              </div>
            </div>
            <p v-else class="tiny muted empty-queue">队列空闲。建造项目会占用队列格。</p>
            <button class="btn btn-secondary btn-small queue-btn" @click="store.setTab('build')">
              查看建造
            </button>
          </section>

          <button
            v-if="planning"
            class="btn btn-primary end-turn"
            :disabled="!canEndTurn"
            @click="onEndTurn"
          >
            {{ canEndTurn ? '进入下一回合 ▶' : endTurnHint }}
          </button>
        </section>

        <section v-show="store.activeTab === 'build'" class="tab-panel build-tab">
          <BuildQueue
            :queue="state.queue"
            :slots-used="store.slotsUsed"
            :slots-total="store.slotsTotal"
            :build-labor="state.labor.build"
            @move="store.reorderBuild"
            @cancel="store.cancelBuilding"
          />
          <BuildCatalog
            :buildings="state.buildings"
            :resources="state.resources"
            :pottery-use="state.potteryUse"
            :queue="state.queue"
            :disabled="!planning || state.pendingMonument"
            :show-kiln="state.techs.includes('pottery')"
            :monument-materials-discount="monumentDiscount"
            :monument-tools-discount="monumentToolDiscount"
            :check="store.canBuild"
            @start="(id: BuildId) => store.startBuilding(id)"
          />
          <button
            v-if="planning"
            class="btn btn-primary end-turn"
            :disabled="!canEndTurn"
            @click="onEndTurn"
          >
            {{ canEndTurn ? '进入下一回合 ▶' : endTurnHint }}
          </button>
        </section>

        <section v-show="store.activeTab === 'tech'" class="tab-panel">
          <TechTrack
            :state="state"
            :check="store.canResearch"
            @buy="(id: TechId) => store.research(id)"
          />
          <button
            v-if="planning"
            class="btn btn-primary end-turn"
            :disabled="!canEndTurn"
            @click="onEndTurn"
          >
            {{ canEndTurn ? '进入下一回合 ▶' : endTurnHint }}
          </button>
        </section>

        <section v-show="store.activeTab === 'events'" class="tab-panel">
          <EventCard
            :state="state"
            @enter-maya="store.enterMaya"
            @reopen-event="store.reopenEvent"
          />
          <button
            v-if="planning"
            class="btn btn-primary end-turn"
            :disabled="!canEndTurn"
            @click="onEndTurn"
          >
            {{ canEndTurn ? '进入下一回合 ▶' : endTurnHint }}
          </button>
        </section>
      </main>

      <BottomNav :active="store.activeTab" :alert="eventAlert" @select="store.setTab" />
    </template>

    <GameMenu
      v-if="store.menuOpen"
      :state="state"
      :has-save="store.hasSave"
      @close="closeMenu"
      @reset="showResetConfirm = true"
    />

    <div
      v-if="
        store.eventNotice &&
        state.status === 'playing' &&
        !store.lastReport &&
        !store.currentEvent &&
        !state.pendingMonument
      "
      class="event-toast"
      @click="store.dismissEventNotice"
    >
      <strong class="tiny">{{ store.eventNotice.title }}</strong>
      <span class="tiny">{{ store.eventNotice.result }}</span>
    </div>

    <TurnReport v-if="store.lastReport" :report="store.lastReport" @close="store.dismissReport" />
    <MonumentChoice
      v-else-if="state.pendingMonument && state.status === 'playing'"
      @choose="(route: MonumentRoute) => store.pickMonument(route)"
    />
    <EventModal
      v-else-if="store.currentEvent && state.status === 'playing'"
      :key="store.currentEvent.id"
      :event="store.currentEvent"
      :choices="store.eventChoices"
      :turn="state.turn"
      :favor="state.favor"
      :civilization="state.civilization"
      :pending-count="pendingEventCount"
      @choose="store.pickEvent"
      @defer="store.deferEvent"
    />

    <EraEnd v-if="state.status === 'eraEnd' && !store.lastReport" :state="state" @reset="onReset" />

    <button
      v-if="isDev"
      class="dev-fab"
      :class="{ open: devOpen }"
      aria-label="打开开发者工具"
      @click="devOpen = !devOpen"
    >
      DEV
    </button>
    <component :is="DevPanel" v-if="DevPanel && devOpen" @close="devOpen = false" />

    <div v-if="showResetConfirm" class="confirm-overlay" role="dialog" aria-modal="true">
      <div class="confirm-box">
        <h3>重新开始？</h3>
        <p class="tiny muted">当前进度将被清除，回到第 1 回合。</p>
        <div class="confirm-actions">
          <button class="btn btn-ghost" @click="showResetConfirm = false">取消</button>
          <button class="btn btn-primary" @click="onReset">确认重开</button>
        </div>
      </div>
    </div>

    <div class="sr-only" aria-live="polite">
      {{ RESOURCE_ICONS.corn }} {{ RESOURCE_LABELS.corn }} · 文明点
      {{ Math.round(state.civilization) }} / {{ CIVILIZATION_TARGET }}
    </div>
  </div>
</template>

<style scoped>
.game-shell {
  width: 100%;
  max-width: 480px;
  height: 100vh;
  height: 100dvh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--paper);
  position: relative;
}

.game-shell > * {
  flex: 0 0 auto;
}

.game-main {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 12px 14px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tab-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.end-turn {
  width: 100%;
  margin-top: 4px;
}

.queue-summary {
  padding: 12px 14px 14px;
}

.queue-line {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  background: var(--paper);
}

.q-icon {
  font-size: 22px;
}

.q-body {
  flex: 1;
  min-width: 0;
}

.q-head {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  align-items: baseline;
}

.q-head strong {
  font-size: 12px;
  color: var(--jade-900);
}

.q-track {
  height: 5px;
  border-radius: 999px;
  background: var(--paper-deep);
  overflow: hidden;
  margin-top: 3px;
}

.q-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--jade-500), var(--jade-600));
}

.empty-queue {
  margin: 8px 0;
}

.queue-btn {
  width: 100%;
  margin-top: 8px;
}

.event-toast {
  position: fixed;
  left: 50%;
  bottom: 76px;
  transform: translateX(-50%);
  z-index: 58;
  width: min(420px, calc(100% - 28px));
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 9px 12px;
  border-radius: var(--radius-md);
  background: #123f3a;
  color: #f3ecd9;
  box-shadow: 0 10px 24px rgba(11, 59, 59, 0.28);
  cursor: pointer;
}

.event-toast strong {
  color: var(--gold-soft);
}

.confirm-overlay {
  position: fixed;
  inset: 0;
  z-index: 80;
  background: rgba(10, 35, 33, 0.5);
  display: grid;
  place-items: center;
  padding: 18px;
}

.confirm-box {
  width: min(360px, 100%);
  background: var(--paper-soft);
  border-radius: 20px;
  padding: 20px;
  text-align: center;
}

.confirm-box h3 {
  margin: 0 0 6px;
  color: var(--jade-900);
}

.confirm-actions {
  display: flex;
  gap: 10px;
  margin-top: 16px;
}

.confirm-actions .btn {
  flex: 1;
}

.dev-fab {
  position: fixed;
  right: max(12px, calc(50% - 228px));
  bottom: 74px;
  z-index: 70;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  border: 1px solid rgba(232, 212, 139, 0.4);
  background: #123f3a;
  color: var(--gold-soft);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.06em;
  box-shadow: 0 8px 20px rgba(11, 59, 59, 0.28);
}

.dev-fab.open {
  background: var(--clay);
  border-color: rgba(255, 255, 255, 0.4);
  color: #fff;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

@media (min-width: 520px) {
  .game-shell {
    height: calc(100vh - 40px);
    height: calc(100dvh - 40px);
    margin: 20px 0;
    border-radius: 26px;
    overflow: hidden;
    box-shadow: 0 24px 60px rgba(11, 59, 59, 0.28);
  }
}
</style>
