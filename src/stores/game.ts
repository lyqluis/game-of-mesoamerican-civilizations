import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { BUILDINGS, BUILD_QUEUE_CAPACITY } from '@/game/buildings'
import { CIVILIZATION_TARGET } from '@/game/constants'
import { eventDefinition, queueGuidanceEvents, queueNewGuidanceEvents } from '@/game/events'
import {
  autoBalanceLabor,
  buyTech,
  canBuyTech,
  canStartBuild,
  cancelBuild,
  chooseEvent,
  chooseMonument,
  deferCurrentEvent,
  enterMayaFromRecord,
  getEventChoices,
  moveBuild,
  previewTurn,
  queueScheduledEvents,
  queueSlotsUsed,
  reopenDeferredEvent,
  resetLabor,
  selectNextEvent,
  settleTurn,
  setLabor,
  startBuild,
} from '@/game/engine'
import {
  applyDevCommand,
  applyDevControl,
  cloneGameState,
  forceDevEvent,
  type DevCommand,
  type DevControl,
} from '@/game/dev'
import { createInitialState } from '@/game/initialState'
import { clearSave, deserialize, loadGame, saveGame, serialize } from '@/game/save'
import { TECHS } from '@/game/techs'
import type {
  BuildId,
  EventId,
  GameState,
  LaborKey,
  MonumentRoute,
  TechId,
  TurnReport,
} from '@/game/types'

export type GameTab = 'overview' | 'build' | 'tech' | 'events'

export const useGameStore = defineStore('game', () => {
  const state = ref<GameState>(createInitialState())
  const lastReport = ref<TurnReport | null>(null)
  const hasSave = ref(false)
  const activeTab = ref<GameTab>('overview')
  const menuOpen = ref(false)
  const eventNotice = ref<{ title: string; result: string } | null>(null)
  const devSnapshot = ref<GameState | null>(null)

  const preview = computed(() => previewTurn(state.value))
  const currentEvent = computed(() =>
    state.value.currentEvent ? eventDefinition(state.value.currentEvent.id) : null,
  )
  const eventChoices = computed(() => getEventChoices(state.value))
  const slotsUsed = computed(() => queueSlotsUsed(state.value.queue))
  const slotsTotal = computed(() => BUILD_QUEUE_CAPACITY)
  const civilizationProgress = computed(() =>
    Math.min(1, state.value.civilization / CIVILIZATION_TARGET),
  )
  const eraEnded = computed(() => state.value.status === 'eraEnd')
  const hasDevSnapshot = computed(() => devSnapshot.value !== null)

  function persist() {
    saveGame(state.value)
    hasSave.value = true
  }

  function applyGuidance(next: GameState, previous?: GameState): GameState {
    const queued = previous ? queueNewGuidanceEvents(next, previous) : queueGuidanceEvents(next)
    return selectNextEvent(queued)
  }

  function load() {
    const saved = loadGame()
    if (saved) {
      state.value = applyGuidance(saved)
      hasSave.value = true
      lastReport.value = null
      activeTab.value = 'overview'
      return true
    }
    return false
  }

  function reset() {
    clearSave()
    state.value = createInitialState()
    lastReport.value = null
    hasSave.value = false
    activeTab.value = 'overview'
    menuOpen.value = false
    eventNotice.value = null
    devSnapshot.value = null
  }

  function setLaborValue(key: LaborKey, value: number) {
    state.value = setLabor(state.value, key, value)
    persist()
  }

  function clearLabor() {
    state.value = resetLabor(state.value)
    persist()
  }

  function autoLabor() {
    state.value = autoBalanceLabor(state.value)
    persist()
  }

  function setSacrificeRatio(value: number) {
    state.value = {
      ...state.value,
      sacrificeRatio: Math.min(1, Math.max(0, value)),
    }
    persist()
  }

  function startBuilding(id: BuildId) {
    const previous = state.value
    state.value = applyGuidance(startBuild(previous, id), previous)
    persist()
  }

  function reorderBuild(uid: string, direction: -1 | 1) {
    state.value = moveBuild(state.value, uid, direction)
    persist()
  }

  function cancelBuilding(uid: string) {
    const previous = state.value
    state.value = applyGuidance(cancelBuild(previous, uid), previous)
    persist()
  }

  function research(id: TechId) {
    const previous = state.value
    const next = buyTech(previous, id)
    if (next === previous) return
    const sideEvent = TECHS[id].sideEvent
    const withTechEvent =
      sideEvent && next.pendingEvents.some((event) => event.id === sideEvent)
        ? selectNextEvent(next)
        : next
    state.value = applyGuidance(queueScheduledEvents(withTechEvent), previous)
    persist()
  }

  function pickEvent(index: number) {
    const previous = state.value
    const eventId = previous.currentEvent?.id
    const definition = eventId ? eventDefinition(eventId) : null
    const nextState = chooseEvent(previous, index)
    if (nextState === previous) return
    state.value = applyGuidance(nextState, previous)
    if (definition?.guidance || state.value.currentEvent) {
      eventNotice.value = null
    } else {
      const entry = state.value.eventLog[state.value.eventLog.length - 1]
      if (eventId && entry && entry.eventId === eventId) {
        eventNotice.value = { title: entry.title, result: entry.result }
      }
    }
    persist()
  }

  function deferEvent() {
    const next = deferCurrentEvent(state.value)
    if (next === state.value) return
    state.value = next
    eventNotice.value = null
    persist()
  }

  function reopenEvent(id: EventId) {
    const next = reopenDeferredEvent(state.value, id)
    if (next === state.value) return
    state.value = next
    eventNotice.value = null
    persist()
  }

  function enterMaya() {
    if (state.value.status !== 'playing') return
    if (!state.value.flags.mayaGateDeferred) return
    const next = enterMayaFromRecord(state.value)
    if (next === state.value) return
    state.value = next
    eventNotice.value = null
    persist()
  }

  function pickMonument(route: MonumentRoute) {
    const previous = state.value
    const next = queueScheduledEvents(chooseMonument(previous, route))
    state.value = applyGuidance(next, previous)
    persist()
  }

  function endTurn() {
    if (state.value.status !== 'playing') return
    if (state.value.currentEvent || state.value.pendingMonument) return
    if (state.value.pendingEvents.some((event) => event.deferred)) return
    state.value = selectNextEvent(state.value)
    if (state.value.currentEvent) return
    if (!preview.value.laborValid) return
    eventNotice.value = null
    const { state: next, report } = settleTurn(state.value)
    state.value = next
    lastReport.value = report
    persist()
  }

  function dismissReport() {
    lastReport.value = null
    state.value = applyGuidance(state.value)
  }

  function dismissEventNotice() {
    eventNotice.value = null
  }

  function setTab(tab: GameTab) {
    activeTab.value = tab
  }

  function canBuild(id: BuildId) {
    return canStartBuild(state.value, id)
  }

  function canResearch(id: TechId) {
    return canBuyTech(state.value, id)
  }

  function buildingName(id: BuildId) {
    return BUILDINGS[id].name
  }

  function eventLabel(id: EventId) {
    return eventDefinition(id).title
  }

  function devControl(control: DevControl) {
    state.value = applyDevControl(state.value, control)
    lastReport.value = null
    eventNotice.value = null
    persist()
  }

  function devCommand(command: DevCommand) {
    state.value = applyDevCommand(state.value, command)
    lastReport.value = null
    eventNotice.value = null
    persist()
  }

  function devTriggerEvent(id: EventId) {
    state.value = forceDevEvent(state.value, id)
    lastReport.value = null
    eventNotice.value = null
    persist()
  }

  function devTakeSnapshot() {
    devSnapshot.value = cloneGameState(state.value)
  }

  function devRestoreSnapshot() {
    if (!devSnapshot.value) return
    state.value = cloneGameState(devSnapshot.value)
    lastReport.value = null
    eventNotice.value = null
    persist()
  }

  function devExport() {
    return serialize(state.value)
  }

  function devImport(raw: string) {
    const parsed = deserialize(raw)
    if (!parsed) return false
    state.value = parsed
    lastReport.value = null
    eventNotice.value = null
    persist()
    return true
  }

  return {
    state,
    lastReport,
    hasSave,
    activeTab,
    menuOpen,
    eventNotice,
    preview,
    currentEvent,
    eventChoices,
    slotsUsed,
    slotsTotal,
    civilizationProgress,
    eraEnded,
    hasDevSnapshot,
    persist,
    load,
    reset,
    setLaborValue,
    clearLabor,
    autoLabor,
    setSacrificeRatio,
    startBuilding,
    reorderBuild,
    cancelBuilding,
    research,
    pickEvent,
    deferEvent,
    reopenEvent,
    enterMaya,
    pickMonument,
    endTurn,
    dismissReport,
    dismissEventNotice,
    setTab,
    canBuild,
    canResearch,
    buildingName,
    eventLabel,
    devControl,
    devCommand,
    devTriggerEvent,
    devTakeSnapshot,
    devRestoreSnapshot,
    devExport,
    devImport,
  }
})
