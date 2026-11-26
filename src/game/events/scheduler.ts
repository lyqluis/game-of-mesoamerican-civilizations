import { CIVILIZATION_TARGET } from '../constants'
import type { EventId, EventTriggerType, GameState, PendingEvent } from '../types'
import { defaultTriggerType, eventDefinition, eventPriority } from './registry'
import { GUIDANCE_EVENTS } from './definitions/guidance'
import { mainNodesReady } from './definitions/mainTasks'
import { logPreviewEvent } from './log'

export function queueEvent(
  state: GameState,
  id: EventId,
  trigger: string,
  triggerType: EventTriggerType = defaultTriggerType(eventDefinition(id).kind),
): GameState {
  if (state.resolvedEvents.includes(id)) return state
  if (state.currentEvent?.id === id) return state
  if (state.pendingEvents.some((event) => event.id === id)) return state
  return {
    ...state,
    pendingEvents: [
      ...state.pendingEvents,
      {
        id,
        kind: eventDefinition(id).kind,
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
    if (event.kind !== 'guidance') return true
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

export function queueScheduledEvents(state: GameState): GameState {
  if (state.status !== 'playing') return state
  let next = state
  const mainIds = mainNodesReady(next)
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
