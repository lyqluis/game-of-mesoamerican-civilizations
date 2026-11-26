import type { EventId, EventLogEntry, EventLogStatus, EventTriggerType, GameState } from '../types'
import { defaultTriggerType, eventDefinition } from './registry'

export interface LogChoiceOptions {
  resolved?: boolean
  status?: EventLogStatus
  triggerType?: EventTriggerType
  civilizationDelta?: number
}

export function createEventLogEntry(
  state: GameState,
  eventId: EventId,
  choice: string,
  result: string,
  options: LogChoiceOptions = {},
): EventLogEntry {
  const event = eventDefinition(eventId)
  return {
    turn: state.turn,
    eventId,
    title: event.title,
    kind: event.kind,
    choice,
    result,
    status: options.status ?? 'chosen',
    triggerType: options.triggerType ?? defaultTriggerType(event.kind),
    civilizationDelta: options.civilizationDelta ?? 0,
  }
}

export function logPreviewEvent(state: GameState, id: EventId, result: string): GameState {
  const entry = createEventLogEntry(state, id, '记录', result, {
    status: 'chosen',
    triggerType: 'preview',
  })
  return {
    ...state,
    resolvedEvents: state.resolvedEvents.includes(id)
      ? state.resolvedEvents
      : [...state.resolvedEvents, id],
    eventLog: [...state.eventLog, entry],
  }
}
