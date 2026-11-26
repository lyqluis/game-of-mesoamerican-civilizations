import type {
  DailyEventId,
  EventId,
  EventKind,
  EventLogStatus,
  EventTriggerType,
  GameState,
  MainNodeId,
  MainNodeType,
  Resources,
} from '../types'

export interface StorySlide {
  title: string
  text: string
}

export interface EventResolution {
  state: GameState
  result: string
  choiceLabel?: string
  resolved?: boolean
  status?: EventLogStatus
  triggerType?: EventTriggerType
}

export interface EventChoiceDefinition {
  label: string
  description: string
  cost?: Partial<Resources>
  tone?: 'primary' | 'neutral' | 'danger'
  resultHint?: string
  disabledReason?: (state: GameState) => string
  resolve: (state: GameState) => EventResolution
}

export interface EventHistoryNote {
  title?: string
  text: string
  caveat?: string
}

export interface EventDefinition {
  id: EventId
  kind: EventKind
  title: string
  description: string
  label: string
  priority?: number
  canDefer: boolean
  repeatable?: boolean
  guidance?: boolean
  when?: (state: GameState) => boolean
  story?: StorySlide[]
  history?: EventHistoryNote
  choices: (state: GameState) => EventChoiceDefinition[]
  defer?: (state: GameState) => EventResolution
}

export interface DailyEventDefinition extends EventDefinition {
  id: DailyEventId
  kind: 'daily'
  weight: number
  repeatable: true
}

export interface MainTaskDefinition extends EventDefinition {
  id: MainNodeId
  type: MainNodeType
  requires: MainNodeId[]
  earliestTurn: number
  civilization: number
  trigger: string
  isReady: (state: GameState) => boolean
}
