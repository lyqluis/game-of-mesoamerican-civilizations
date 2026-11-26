import { CIVILIZATION_TARGET } from '../constants'
import type { EventId, EventKind, EventTriggerType, GameState, PendingEvent } from '../types'
import { defaultTriggerType, eventDefinition, eventPriority } from './registry'
import { DAILY_EVENTS } from './definitions/daily'
import { GUIDANCE_EVENTS } from './definitions/guidance'
import { mainNodesReady } from './definitions/mainTasks'
import { logPreviewEvent } from './log'

export const DAILY_EVENT_CHANCE = 0.8

const DAILY_BLOCKING_KINDS: EventKind[] = ['gate', 'main', 'build', 'tech', 'milestone']

function blocksDaily(event: PendingEvent): boolean {
  return DAILY_BLOCKING_KINDS.includes(event.kind)
}

export function queueEvent(
  state: GameState,
  id: EventId,
  trigger: string,
  triggerType: EventTriggerType = defaultTriggerType(eventDefinition(id).kind),
): GameState {
  const definition = eventDefinition(id)
  if (!definition.repeatable && state.resolvedEvents.includes(id)) return state
  if (state.currentEvent?.id === id) return state
  if (state.pendingEvents.some((event) => event.id === id)) return state
  return {
    ...state,
    pendingEvents: [
      ...state.pendingEvents,
      {
        id,
        kind: definition.kind,
        trigger,
        triggerType,
        deferred: false,
      },
    ],
  }
}

export function selectNextEvent(state: GameState): GameState {
  if (state.currentEvent || state.status !== 'playing') return state
  const pendingEvents = state.pendingEvents.filter((event) => {
    if (event.kind !== 'guidance' && event.kind !== 'daily') return true
    const definition = eventDefinition(event.id)
    return !definition.when || definition.when(state)
  })
  const eligible = pendingEvents.filter((event) => event.deferredAtTurn !== state.turn)
  if (eligible.length === 0) {
    return pendingEvents.length === state.pendingEvents.length ? state : { ...state, pendingEvents }
  }
  const gateRank = (event: PendingEvent) => (event.kind === 'gate' ? 0 : 1)
  const sorted = [...eligible].sort(
    (a, b) =>
      gateRank(a) - gateRank(b) ||
      Number(b.deferred ?? false) - Number(a.deferred ?? false) ||
      eventPriority(a.id) - eventPriority(b.id),
  )
  const nextEvent = sorted[0]
  if (!nextEvent) return state
  return {
    ...state,
    currentEvent: nextEvent,
    pendingEvents: pendingEvents.filter((event) => event !== nextEvent),
  }
}

export function queueGuidanceEvents(state: GameState): GameState {
  if (state.status !== 'playing') return state
  let next = state
  for (const definition of GUIDANCE_EVENTS) {
    if (!definition.when || !definition.when(next)) continue
    next = queueEvent(next, definition.id, '条件满足', 'guidance')
  }
  return next
}

export function queueNewGuidanceEvents(nextState: GameState, previousState: GameState): GameState {
  if (nextState.status !== 'playing') return nextState
  let next = nextState
  for (const definition of GUIDANCE_EVENTS) {
    if (!definition.when) continue
    if (!definition.when(next) || definition.when(previousState)) continue
    next = queueEvent(next, definition.id, '条件满足', 'guidance')
  }
  return next
}

export function maybeOpenMayaGate(state: GameState): GameState {
  if (state.status !== 'playing') return state
  if (!state.mainChain.completed.includes('firstDate')) return state
  if (state.civilization < CIVILIZATION_TARGET) return state
  if (state.flags.mayaGateDeferred) return state
  if (state.resolvedEvents.includes('mayaGate')) return state
  return queueEvent(state, 'mayaGate', '主线完成且文明点达到 30', 'gate')
}

function lastDailyEventId(state: GameState): EventId | null {
  for (let index = state.eventLog.length - 1; index >= 0; index -= 1) {
    const entry = state.eventLog[index]
    if (entry?.kind === 'daily') return entry.eventId
  }
  return null
}

export function maybeQueueDailyEvent(state: GameState, rng: () => number = Math.random): GameState {
  if (state.status !== 'playing') return state
  if (state.turn < 2) return state
  if (state.currentEvent && blocksDaily(state.currentEvent)) return state
  if (state.pendingEvents.some(blocksDaily)) return state
  const settledTurn = state.turn - 1
  if (
    state.eventLog.some(
      (entry) => entry.turn === settledTurn && DAILY_BLOCKING_KINDS.includes(entry.kind),
    )
  ) {
    return state
  }
  if (rng() >= DAILY_EVENT_CHANCE) return state
  let candidates = DAILY_EVENTS.filter((event) => !event.when || event.when(state))
  const previousDailyId = lastDailyEventId(state)
  if (previousDailyId && candidates.length > 1) {
    const withoutPrevious = candidates.filter((event) => event.id !== previousDailyId)
    if (withoutPrevious.length > 0) candidates = withoutPrevious
  }
  const total = candidates.reduce((sum, event) => sum + event.weight, 0)
  if (total <= 0) return state
  let roll = rng() * total
  let picked = candidates[candidates.length - 1]
  for (const event of candidates) {
    roll -= event.weight
    if (roll <= 0) {
      picked = event
      break
    }
  }
  if (!picked) return state
  return queueEvent(state, picked.id, '日常补位', 'daily')
}

export function queueScheduledEvents(state: GameState): GameState {
  if (state.status !== 'playing') return state
  let next = state
  const mainIds = next.pendingMonument ? [] : mainNodesReady(next)
  for (const mainId of mainIds) {
    next = queueEvent(next, mainId, '条件达成', 'main')
  }
  if (
    next.turn >= 9 &&
    next.civilization >= 25 &&
    !next.flags.mayaWritingShown &&
    !next.resolvedEvents.includes('mayaWriting')
  ) {
    next = logPreviewEvent(
      next,
      'mayaWriting',
      '萨满注意到点与杠可以记录更大的数目；这一传统将在玛雅时代展开。',
    )
    next = { ...next, flags: { ...next.flags, mayaWritingShown: true } }
  }
  next = maybeOpenMayaGate(next)
  return selectNextEvent(next)
}
