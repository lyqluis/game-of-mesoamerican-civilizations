import type { EventId, EventKind, EventTriggerType } from '../types'
import type { EventDefinition } from './types'
import { ARRIVAL_EVENT } from './definitions/opening'
import { MAIN_TASKS } from './definitions/mainTasks'
import { TECH_EVENTS } from './definitions/tech'
import { BUILD_EVENTS } from './definitions/build'
import { DAILY_EVENTS } from './definitions/daily'
import { GATE_EVENTS } from './definitions/gate'
import { PREVIEW_EVENTS } from './definitions/preview'
import { GUIDANCE_EVENTS } from './definitions/guidance'

const KIND_PRIORITY: Record<EventKind, number> = {
  gate: -1,
  main: 0,
  opening: 0,
  build: 1,
  tech: 2,
  milestone: 3,
  daily: 4,
  preview: 4,
  guidance: 5,
}

const TRIGGER_TYPE_BY_KIND: Record<EventKind, EventTriggerType> = {
  opening: 'opening',
  main: 'main',
  tech: 'tech',
  build: 'build',
  milestone: 'main',
  daily: 'daily',
  preview: 'preview',
  gate: 'gate',
  guidance: 'guidance',
}

export const EVENT_DEFINITIONS: EventDefinition[] = [
  ARRIVAL_EVENT,
  ...MAIN_TASKS,
  ...TECH_EVENTS,
  ...BUILD_EVENTS,
  ...DAILY_EVENTS,
  ...GATE_EVENTS,
  ...PREVIEW_EVENTS,
  ...GUIDANCE_EVENTS,
]

export const EVENT_REGISTRY = Object.fromEntries(
  EVENT_DEFINITIONS.map((event) => [event.id, event]),
) as Record<EventId, EventDefinition>

export const EVENTS = EVENT_REGISTRY

export const EVENT_LABELS = Object.fromEntries(
  EVENT_DEFINITIONS.map((event) => [event.id, event.label]),
) as Record<EventId, string>

export function eventDefinition(id: EventId): EventDefinition {
  return EVENT_REGISTRY[id]
}

export function eventLabel(id: EventId): string {
  return EVENT_REGISTRY[id].label
}

export function eventPriority(id: EventId): number {
  const definition = EVENT_REGISTRY[id]
  return definition.priority ?? KIND_PRIORITY[definition.kind]
}

export function defaultTriggerType(kind: EventKind): EventTriggerType {
  return TRIGGER_TYPE_BY_KIND[kind]
}
