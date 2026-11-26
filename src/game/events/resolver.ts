import type { EventChoiceView, EventId, GameState } from '../types'
import { defaultTriggerType, eventDefinition } from './registry'
import { createEventLogEntry, type LogChoiceOptions } from './log'
import { maybeOpenMayaGate, selectNextEvent } from './scheduler'
import { enterMaya } from './progress'

export function getEventChoices(state: GameState): EventChoiceView[] {
  const id = state.currentEvent?.id
  if (!id) return []
  return eventDefinition(id)
    .choices(state)
    .map((choice, index) => {
      const reason = choice.disabledReason?.(state) ?? ''
      return {
        index,
        label: choice.label,
        description: choice.description,
        cost: choice.cost,
        tone: choice.tone,
        disabled: reason.length > 0,
        reason,
        resultHint: choice.resultHint,
      }
    })
}

function logChoice(
  state: GameState,
  eventId: EventId,
  choice: string,
  result: string,
  options: LogChoiceOptions = {},
): GameState {
  const definition = eventDefinition(eventId)
  const entry = definition.guidance
    ? null
    : createEventLogEntry(state, eventId, choice, result, options)
  const next: GameState = {
    ...state,
    currentEvent: null,
    resolvedEvents:
      (options.resolved ?? true) &&
      !definition.repeatable &&
      !state.resolvedEvents.includes(eventId)
        ? [...state.resolvedEvents, eventId]
        : state.resolvedEvents,
    eventLog: entry ? [...state.eventLog, entry] : state.eventLog,
  }
  return definition.guidance ? next : maybeOpenMayaGate(next)
}

export function deferCurrentEvent(state: GameState): GameState {
  const event = state.currentEvent
  if (!event) return state
  const definition = eventDefinition(event.id)
  const triggerType = event.triggerType ?? defaultTriggerType(event.kind)
  if (!definition.canDefer && !definition.defer) return state
  if (definition.defer) {
    const applied = definition.defer(state)
    const logged = logChoice(
      applied.state,
      event.id,
      applied.choiceLabel ?? '稍后处理',
      applied.result,
      {
        resolved: applied.resolved,
        status: applied.status ?? 'deferred',
        triggerType: applied.triggerType ?? triggerType,
      },
    )
    return selectNextEvent(logged)
  }
  return selectNextEvent({
    ...state,
    currentEvent: null,
    pendingEvents: [
      ...state.pendingEvents,
      {
        id: event.id,
        kind: event.kind,
        trigger: event.trigger,
        triggerType,
        deferred: true,
        deferredAtTurn: state.turn,
      },
    ],
  })
}

export function reopenDeferredEvent(state: GameState, id: EventId): GameState {
  if (state.status !== 'playing' || state.currentEvent) return state
  const index = state.pendingEvents.findIndex((event) => event.id === id && event.deferred)
  if (index < 0) return state
  const pending = state.pendingEvents[index]
  if (!pending) return state
  const current = { ...pending }
  delete current.deferred
  delete current.deferredAtTurn
  return {
    ...state,
    currentEvent: current,
    pendingEvents: state.pendingEvents.filter((_, eventIndex) => eventIndex !== index),
  }
}

export function chooseEvent(state: GameState, index: number): GameState {
  const event = state.currentEvent
  if (!event) return state
  const definition = eventDefinition(event.id)
  const choice = definition.choices(state)[index]
  if (!choice) return state
  const reason = choice.disabledReason?.(state) ?? ''
  if (reason) return state
  const applied = choice.resolve(state)
  if (applied.state === state && !applied.result) return state
  const next = logChoice(applied.state, event.id, choice.label, applied.result, {
    resolved: applied.resolved,
    status: applied.status,
    triggerType: applied.triggerType ?? defaultTriggerType(event.kind),
  })
  if (definition.guidance) return selectNextEvent(next)
  const entry = next.eventLog[next.eventLog.length - 1]
  if (!entry || entry.eventId !== event.id) return selectNextEvent(next)
  const delta = Math.round(next.civilization - state.civilization)
  if (delta === entry.civilizationDelta) return selectNextEvent(next)
  const eventLog = [...next.eventLog]
  eventLog[eventLog.length - 1] = { ...entry, civilizationDelta: delta }
  return selectNextEvent({ ...next, eventLog })
}

export function enterMayaFromRecord(state: GameState): GameState {
  const next = enterMaya(state)
  if (next === state) return state
  const entry = createEventLogEntry(next, 'mayaGate', '进入玛雅', '你从事件记录进入玛雅时代。', {
    triggerType: 'gate',
    civilizationDelta: Math.round(next.civilization - state.civilization),
  })
  return { ...next, eventLog: [...next.eventLog, entry] }
}
