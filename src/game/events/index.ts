export type {
  DailyEventDefinition,
  EventChoiceDefinition,
  EventDefinition,
  EventHistoryNote,
  EventResolution,
  MainTaskDefinition,
  StorySlide,
} from './types'

export {
  EVENTS,
  EVENT_DEFINITIONS,
  EVENT_LABELS,
  EVENT_REGISTRY,
  defaultTriggerType,
  eventDefinition,
  eventLabel,
  eventPriority,
} from './registry'

export {
  DAILY_EVENT_CHANCE,
  maybeOpenMayaGate,
  maybeQueueDailyEvent,
  queueEvent,
  queueGuidanceEvents,
  queueNewGuidanceEvents,
  queueScheduledEvents,
  selectNextEvent,
} from './scheduler'

export {
  chooseEvent,
  deferCurrentEvent,
  enterMayaFromRecord,
  getEventChoices,
  reopenDeferredEvent,
} from './resolver'

export { applyLaVentaPenalty, enterMaya } from './progress'

export {
  MAIN_NODES,
  MAIN_NODE_ORDER,
  MAIN_TASKS,
  availableMainNodes,
  completeMainNode,
  completionQuality,
  isMainNodeAvailable,
  mainNodePoints,
  mainNodePrerequisitesMet,
  mainNodeReady,
  mainNodeStatus,
  mainNodeTitle,
  mainNodesReady,
  missingMainPrerequisites,
  monumentMaterialsDiscount,
  monumentToolsDiscount,
  nextMainNode,
  triggerForMainNode,
} from './definitions/mainTasks'
export type { MainNodeStatus } from './definitions/mainTasks'

export {
  FAVOR_EVENTS,
  drawFavorEvent,
  favorEventDescription,
  favorKindLabel,
  type FavorEventDefinition,
} from './favorEvents'

export { GUIDANCE_EVENTS } from './definitions/guidance'
export { DAILY_EVENTS } from './definitions/daily'
