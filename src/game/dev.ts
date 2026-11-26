import { TOTAL_TURNS } from './constants'
import { MAIN_TASKS, completeMainNode } from './events/definitions/mainTasks'
import { defaultTriggerType, eventDefinition } from './events/registry'
import { queueGuidanceEvents, selectNextEvent } from './events/scheduler'
import { clamp, clampFavor, favorCap, resourceCaps } from './formulas'
import { createInitialState } from './initialState'
import { TECH_ORDER } from './techs'
import type {
  BuildId,
  Era,
  EventId,
  GameFlags,
  GameState,
  LaborKey,
  MonumentRoute,
  PotteryUse,
  ResourceKey,
  TechId,
} from './types'

export type DevNumberKey =
  | 'turn'
  | 'population'
  | 'housing'
  | 'favor'
  | 'civilization'
  | 'knowledgeEarned'
  | 'sacrificeRatio'

export type DevFlagNumberKey = 'noFoodShortageStreak' | 'foodShortageStreak'
export type DevBooleanFlagKey = Exclude<keyof GameFlags, DevFlagNumberKey>

export type DevControl =
  | { type: 'number'; key: DevNumberKey; value: number }
  | { type: 'resource'; key: ResourceKey; value: number }
  | { type: 'labor'; key: LaborKey; value: number }
  | { type: 'building'; key: BuildId; value: number }
  | { type: 'tech'; key: TechId; value: boolean }
  | { type: 'flag'; key: DevBooleanFlagKey; value: boolean }
  | { type: 'flagNumber'; key: DevFlagNumberKey; value: number }
  | { type: 'monument'; value: MonumentRoute | null }
  | { type: 'pottery'; value: PotteryUse | null }
  | { type: 'status'; value: GameState['status'] }
  | { type: 'era'; value: Era }

export type DevCommand =
  | 'fillResources'
  | 'maxFavor'
  | 'repairState'
  | 'unlockAllTechs'
  | 'completeMainChain'
  | 'clearTempEffects'
  | 'clearPendingEvents'
  | 'clearCurrentEvent'
  | 'clearHistory'
  | 'refreshGuidance'
  | 'endEra'
  | 'resumeEra'

function safeNumber(value: number, fallback = 0): number {
  return Number.isFinite(value) ? value : fallback
}

function setNumber(state: GameState, key: DevNumberKey, value: number): GameState {
  const amount = safeNumber(value)
  switch (key) {
    case 'turn':
      return { ...state, turn: clamp(Math.round(amount), 1, TOTAL_TURNS) }
    case 'population':
      return { ...state, population: clamp(Math.round(amount), 0, 999) }
    case 'housing':
      return { ...state, housing: clamp(Math.round(amount), 0, 999) }
    case 'favor':
      return { ...state, favor: clampFavor(state, amount) }
    case 'civilization':
      return { ...state, civilization: clamp(amount, 0, 999) }
    case 'knowledgeEarned':
      return { ...state, knowledgeEarned: clamp(Math.round(amount), 0, 9999) }
    case 'sacrificeRatio':
      return { ...state, sacrificeRatio: clamp(amount, 0, 1) }
  }
}

export function applyDevControl(state: GameState, control: DevControl): GameState {
  switch (control.type) {
    case 'number':
      return setNumber(state, control.key, control.value)
    case 'resource':
      return {
        ...state,
        resources: {
          ...state.resources,
          [control.key]: clamp(safeNumber(control.value), 0, 999),
        },
      }
    case 'labor':
      return {
        ...state,
        labor: {
          ...state.labor,
          [control.key]: clamp(Math.round(safeNumber(control.value)), 0, 999),
        },
      }
    case 'building':
      return {
        ...state,
        buildings: {
          ...state.buildings,
          [control.key]: clamp(Math.round(safeNumber(control.value)), 0, 99),
        },
      }
    case 'tech': {
      const techs = control.value
        ? state.techs.includes(control.key)
          ? state.techs
          : [...state.techs, control.key]
        : state.techs.filter((id) => id !== control.key)
      return { ...state, techs }
    }
    case 'flag':
      return {
        ...state,
        flags: { ...state.flags, [control.key]: control.value } as GameFlags,
      }
    case 'flagNumber':
      return {
        ...state,
        flags: {
          ...state.flags,
          [control.key]: clamp(Math.round(safeNumber(control.value)), 0, 99),
        } as GameFlags,
      }
    case 'monument':
      return { ...state, monumentRoute: control.value }
    case 'pottery':
      return { ...state, potteryUse: control.value }
    case 'status':
      return { ...state, status: control.value }
    case 'era':
      return { ...state, era: control.value }
  }
}

export function applyDevCommand(state: GameState, command: DevCommand): GameState {
  switch (command) {
    case 'fillResources': {
      const caps = resourceCaps(state)
      return { ...state, resources: { ...caps } }
    }
    case 'maxFavor':
      return { ...state, favor: favorCap(state) }
    case 'repairState': {
      const base = createInitialState()
      return {
        ...state,
        status: 'playing',
        eraSuccess: false,
        eraFailureReason: null,
        pendingMonument: false,
        currentEvent: null,
        favor: clampFavor(state, Math.max(state.favor, base.favor)),
        flags: { ...state.flags, foodShortageStreak: 0 },
        tempEffects: { ...base.tempEffects },
      }
    }
    case 'unlockAllTechs':
      return { ...state, techs: [...TECH_ORDER] }
    case 'completeMainChain': {
      let next = state
      for (const task of MAIN_TASKS) {
        if (!next.mainChain.completed.includes(task.id)) {
          next = completeMainNode(next, task.id)
        }
      }
      return next
    }
    case 'clearTempEffects':
      return { ...state, tempEffects: { ...createInitialState().tempEffects } }
    case 'clearPendingEvents':
      return { ...state, pendingEvents: [] }
    case 'clearCurrentEvent':
      return { ...state, currentEvent: null, pendingMonument: false }
    case 'clearHistory':
      return {
        ...state,
        eventLog: [],
        turnReports: [],
        favorEvents: {
          ...state.favorEvents,
          log: [],
          recentIds: [],
          lastKind: null,
          badStreak: 0,
          premonitionTurns: 0,
        },
      }
    case 'refreshGuidance':
      return selectNextEvent(queueGuidanceEvents(state))
    case 'endEra':
      return {
        ...state,
        status: 'eraEnd',
        eraSuccess: true,
        eraFailureReason: null,
        currentEvent: null,
        pendingEvents: [],
        pendingMonument: false,
      }
    case 'resumeEra':
      return {
        ...state,
        status: 'playing',
        eraSuccess: false,
        eraFailureReason: null,
      }
  }
}

export function forceDevEvent(state: GameState, id: EventId): GameState {
  const definition = eventDefinition(id)
  return {
    ...state,
    status: state.status === 'eraEnd' ? 'playing' : state.status,
    currentEvent: {
      id,
      kind: definition.kind,
      trigger: '开发者触发',
      triggerType: defaultTriggerType(definition.kind),
    },
    pendingEvents: state.pendingEvents.filter((event) => event.id !== id),
    resolvedEvents: state.resolvedEvents.filter((eventId) => eventId !== id),
    pendingMonument: false,
  }
}

export function cloneGameState(state: GameState): GameState {
  return JSON.parse(JSON.stringify(state)) as GameState
}
