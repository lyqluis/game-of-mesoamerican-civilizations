export const RESOURCE_KEYS = ['corn', 'materials', 'tools', 'knowledge'] as const
export type ResourceKey = (typeof RESOURCE_KEYS)[number]

export const LABOR_KEYS = ['farm', 'gather', 'workshop', 'build', 'priest'] as const
export type LaborKey = (typeof LABOR_KEYS)[number]

export type BuildId =
  | 'housing'
  | 'farmland'
  | 'gathering'
  | 'sanLorenzoTerrace'
  | 'sanLorenzoDrainage'
  | 'sanLorenzoHearth'
  | 'priestHouse'
  | 'monument'
  | 'laVentaPyramid'
  | 'kiln'

export type TechId =
  | 'cornDomestication'
  | 'pottery'
  | 'rubber'
  | 'jaguarArt'
  | 'calendarSeed'
  | 'monumentTransport'

export type MonumentRoute = 'ruler' | 'ballplayer' | 'trophy'

export type MainNodeId =
  | 'settlement'
  | 'sanLorenzo'
  | 'surplus'
  | 'termination'
  | 'laVenta'
  | 'theater'
  | 'firstDate'

export type SideEventId =
  | 'cornDomestication'
  | 'pottery'
  | 'rubber'
  | 'jaguarTotem'
  | 'calendarOmen'
  | 'priestMural'
  | 'mayaWriting'

export type DailyEventId =
  | 'grainAllocation'
  | 'potterVisit'
  | 'riverRepair'
  | 'stoneAllocation'
  | 'nightSong'
  | 'workshopDispute'

export type GuidanceId =
  | 'workerArrangement'
  | 'favorIntro'
  | 'foodCrisis'
  | 'cornDomesticationReady'
  | 'favorDanger'
  | 'housingFull'
  | 'toolShortage'
  | 'queueIdle'
  | 'settlementMissing'
  | 'sanLorenzoMissing'
  | 'surplusMissing'
  | 'laVentaMissing'
  | 'jadeCacheMissing'
  | 'firstDateMissing'
  | 'pointsAfterMain'
  | 'lateGame'

export type EventId = 'arrival' | MainNodeId | SideEventId | DailyEventId | 'mayaGate' | GuidanceId

export type EventKind =
  | 'opening'
  | 'main'
  | 'tech'
  | 'build'
  | 'milestone'
  | 'daily'
  | 'preview'
  | 'gate'
  | 'guidance'

export type EventLogStatus = 'chosen' | 'deferred' | 'pending' | 'missed'

export type EventTriggerType =
  | 'opening'
  | 'main'
  | 'tech'
  | 'build'
  | 'daily'
  | 'preview'
  | 'gate'
  | 'guidance'

export type MainNodeType = '门槛' | '抉择' | '里程碑'

export type FavorBand = 'safe' | 'warn' | 'danger'

export type ChallengeId =
  | 'populationChain'
  | 'agricultureChain'
  | 'toolChain'
  | 'reserveDepth'
  | 'knowledgeFirst'
  | 'highSacrifice'
  | 'silentMonth'

export type DisasterId = 'rainWarning' | 'volcanicAsh' | 'flood' | 'plague'
export type PotteryUse = 'storage' | 'tools'
export type FavorEventKind = 'omen' | 'neutral' | 'premonition' | 'bad' | 'disaster'
export type FavorTrend = 'up' | 'down' | 'flat'
export type FavorEventId =
  | 'G1'
  | 'G2'
  | 'G3'
  | 'G4'
  | 'G5'
  | 'G6'
  | 'G7'
  | 'N1'
  | 'N2'
  | 'N3'
  | 'N5'
  | 'N6'
  | 'N7'
  | 'N8'
  | 'O1'
  | 'O3'
  | 'O4'
  | 'O5'
  | 'O6'
  | 'O7'
  | 'B1'
  | 'B2'
  | 'B3'
  | 'B4'
  | 'B5'
  | 'B6'
  | 'D1'
  | 'D2'
  | 'D3'
  | 'D4'
  | 'D5'
  | 'D6'
  | 'D7'
  | 'D8'

export type Era = 'olmec' | 'maya'

export interface Resources {
  corn: number
  materials: number
  tools: number
  knowledge: number
}

export interface Labor {
  farm: number
  gather: number
  workshop: number
  build: number
  priest: number
}

export interface BuildOrder {
  uid: string
  id: BuildId
  level: number
  progress: number
  work: number
  paidCost?: Partial<Resources>
}

export interface BuildingLevels {
  housing: number
  farmland: number
  gathering: number
  sanLorenzoTerrace: number
  sanLorenzoDrainage: number
  sanLorenzoHearth: number
  priestHouse: number
  monument: number
  laVentaPyramid: number
  kiln: number
}

export interface EventChoice {
  label: string
  description: string
  cost?: Partial<Resources>
  tone?: 'primary' | 'neutral' | 'danger'
}

export interface EventChoiceView extends EventChoice {
  index: number
  disabled: boolean
  reason: string
  resultHint?: string
}

export interface GameEvent {
  id: EventId
  title: string
  description: string
  kind: EventKind
}

export interface PendingEvent {
  id: EventId
  kind: EventKind
  trigger: string
  triggerType?: EventTriggerType
  deferred?: boolean
  deferredAtTurn?: number
}

export interface EventLogEntry {
  turn: number
  eventId: EventId
  title: string
  kind: EventKind
  choice: string
  result: string
  status: EventLogStatus
  triggerType: EventTriggerType
  civilizationDelta: number
}

export interface MainChainState {
  step: number
  completed: MainNodeId[]
  choices: Partial<Record<MainNodeId, 'A' | 'B' | 'C'>>
  completedAtTurn: number | null
  completionResources: { corn: number; materials: number } | null
  quality: number | null
}

export interface FavorEventLogEntry {
  turn: number
  eventId: FavorEventId
  title: string
  kind: FavorEventKind
  result: string
  civilizationDelta: number
}

export interface FavorEventState {
  log: FavorEventLogEntry[]
  recentIds: FavorEventId[]
  lastKind: FavorEventKind | null
  badStreak: number
  premonitionTurns: number
}

export interface TempEffects {
  ritualEfficiency: { amount: number; turnsLeft: number } | null
  productionModifier: {
    farm: number
    materials: number
    knowledge: number
    turnsLeft: number
  } | null
  laborPenalty: {
    farm: number
    gather: number
    workshop: number
    build: number
    priest: number
    turnsLeft: number
  } | null
  disasterLossBonus: { amount: number; turnsLeft: number } | null
  altarDisabledTurns: number
  monumentDisabledTurns: number
  queueStallTurns: number
}

export interface GameFlags {
  noFoodShortageStreak: number
  foodShortageStreak: number
  carryForeshadowed: boolean
  mayaWritingShown: boolean
  cornDomesticationSpecialized: boolean
  jaguarSeen: boolean
  monumentEmpowered: boolean
  monumentRouteDisabled: boolean
  laVentaPenaltyApplied: boolean
  laVentaPenalty: boolean
  mayaGateDeferred: boolean
  buildCompletedThisTurn: boolean
}

export interface ChallengeProgress {
  reserveStreak: number
  silenceStreak: number
  silenceDisasters: number
}

export interface GameState {
  version: number
  turn: number
  era: Era
  resources: Resources
  population: number
  housing: number
  favor: number
  civilization: number
  knowledgeEarned: number
  labor: Labor
  sacrificeRatio: number
  queue: BuildOrder[]
  buildings: BuildingLevels
  techs: TechId[]
  monumentRoute: MonumentRoute | null
  potteryUse: PotteryUse | null
  potteryToolFraction: number
  mainChain: MainChainState
  currentEvent: PendingEvent | null
  pendingEvents: PendingEvent[]
  resolvedEvents: EventId[]
  eventLog: EventLogEntry[]
  turnReports: TurnReport[]
  challenges: ChallengeId[]
  challengeProgress: ChallengeProgress
  flags: GameFlags
  tempEffects: TempEffects
  pendingMonument: boolean
  disastersFaced: number
  omenCount: number
  favorEvents: FavorEventState
  turnStartCivilization: number
  status: 'playing' | 'eraEnd'
  eraSuccess: boolean
  eraFailureReason: string | null
}

export interface ProductionResult {
  corn: number
  materials: number
  tools: number
  knowledge: number
  foodConsumption: number
  toolMaintenance: number
  toolMaterialsUsed: number
  baseTools: number
  potteryToolGain: number
  potteryToolFractionAfter: number
  kilnTools: number
  toolCapTruncated: boolean
  toolShortage: boolean
  toolEfficiency: number
  toolEfficiencyActive: boolean
  buildMultiplier: number
  laborCap: number
  laborUsed: number
  laborIdle: number
}

export interface SacrificeResult {
  corn: number
  materials: number
  tools: number
  value: number
}

export interface BuildReportEntry {
  id: BuildId
  level: number
  added: number
  completed: boolean
}

export interface CivReportEntry {
  label: string
  points: number
  detail?: string
}

export interface TurnReport {
  turn: number
  production: ProductionResult
  foodShortage: boolean
  toolShortage: boolean
  sacrifice: SacrificeResult
  favorDelta: number
  favorAfter: number
  favorBand: FavorBand
  disaster: DisasterId | null
  favorEvent: FavorEventLogEntry | null
  builds: BuildReportEntry[]
  completedBuilds: BuildId[]
  events: EventLogEntry[]
  challenges: CivReportEntry[]
  civilizationDelta: number
  civilizationAfter: number
  knowledgeGained: number
  populationDelta: number
  notes: string[]
  eraEnded: boolean
  eraSuccess: boolean
}

export interface LaborOutputPreview {
  label: string
  amount: number
  detail: string
}

export interface TurnPreview {
  production: ProductionResult
  laborOutputs: Record<LaborKey, LaborOutputPreview>
  foodShortage: boolean
  foodNet: number
  materialsNet: number
  toolsNet: number
  knowledgeNet: number
  ritualEfficiency: number
  ritualForecast: { turn: number; efficiency: number }[]
  resourceCaps: Record<ResourceKey, number>
  sacrifice: SacrificeResult
  favorDelta: number
  favorAfter: number
  favorBand: FavorBand
  favorTrend: FavorTrend
  disasterChance: number
  laborValid: boolean
  housingPressure: boolean
  toolShortage: boolean
  populationDeltaHint: number
  buildTurns: { uid: string; turns: number }[]
}
