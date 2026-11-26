import { CHALLENGES, SAVE_KEY, SAVE_VERSION } from './constants'
import { createInitialState } from './initialState'
import { TECH_ORDER } from './techs'
import type {
  BuildingLevels,
  ChallengeId,
  ChallengeProgress,
  EventKind,
  EventLogEntry,
  EventTriggerType,
  FavorEventState,
  GameState,
  PendingEvent,
  TechId,
} from './types'

function triggerTypeForKind(kind: EventKind): EventTriggerType {
  switch (kind) {
    case 'opening':
      return 'opening'
    case 'main':
    case 'milestone':
      return 'main'
    case 'tech':
      return 'tech'
    case 'build':
      return 'build'
    case 'daily':
      return 'daily'
    case 'preview':
      return 'preview'
    case 'gate':
      return 'gate'
    case 'guidance':
      return 'guidance'
    default:
      return 'main'
  }
}

function normalizeEventLog(entries: unknown): EventLogEntry[] {
  if (!Array.isArray(entries)) return []
  return entries.map((raw) => {
    const entry = raw as Partial<EventLogEntry>
    return {
      turn: entry.turn ?? 1,
      eventId: entry.eventId ?? 'arrival',
      title: entry.title ?? '',
      kind: entry.kind ?? 'opening',
      choice: entry.choice ?? '',
      result: entry.result ?? '',
      status: entry.status ?? 'chosen',
      triggerType: entry.triggerType ?? triggerTypeForKind(entry.kind ?? 'opening'),
      civilizationDelta: entry.civilizationDelta ?? 0,
    }
  })
}

function normalizeBuildings(buildings: unknown): BuildingLevels {
  const base = createInitialState().buildings
  if (!buildings || typeof buildings !== 'object') return base
  const raw = buildings as Record<string, number>
  return {
    housing: raw.housing ?? base.housing,
    farmland: raw.farmland ?? base.farmland,
    gathering: raw.gathering ?? base.gathering,
    sanLorenzoTerrace: raw.sanLorenzoTerrace ?? base.sanLorenzoTerrace,
    sanLorenzoDrainage: raw.sanLorenzoDrainage ?? base.sanLorenzoDrainage,
    sanLorenzoHearth: raw.sanLorenzoHearth ?? base.sanLorenzoHearth,
    priestHouse: raw.priestHouse ?? base.priestHouse,
    monument: raw.monument ?? base.monument,
    laVentaPyramid: raw.laVentaPyramid ?? base.laVentaPyramid,
    kiln: raw.kiln ?? base.kiln,
  }
}

function normalizePendingEvents(events: unknown): PendingEvent[] {
  if (!Array.isArray(events)) return []
  return events.map((raw) => {
    const event = raw as Partial<PendingEvent>
    const kind = event.kind ?? 'main'
    const normalized: PendingEvent = {
      id: event.id ?? 'arrival',
      kind,
      trigger: event.trigger ?? '',
      triggerType: event.triggerType ?? triggerTypeForKind(kind),
      deferred: event.deferred ?? false,
    }
    if (typeof event.deferredAtTurn === 'number') {
      normalized.deferredAtTurn = event.deferredAtTurn
    }
    return normalized
  })
}

function normalizeFavorEvents(raw: unknown): FavorEventState {
  const base = createInitialState().favorEvents
  if (!raw || typeof raw !== 'object') return base
  const value = raw as Partial<FavorEventState>
  return {
    log: Array.isArray(value.log) ? value.log : [],
    recentIds: Array.isArray(value.recentIds) ? value.recentIds : [],
    lastKind: value.lastKind ?? null,
    badStreak: value.badStreak ?? 0,
    premonitionTurns: value.premonitionTurns ?? 0,
  }
}

function normalizeTechs(techs: unknown): TechId[] {
  if (!Array.isArray(techs)) return []
  return techs.filter(
    (id): id is TechId => typeof id === 'string' && TECH_ORDER.includes(id as TechId),
  )
}

function normalizeToolFraction(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0
  return Math.min(0.999, Math.max(0, value))
}

function normalizeChallenges(raw: unknown): ChallengeId[] {
  if (!Array.isArray(raw)) return []
  const known = new Set(CHALLENGES.map((item) => item.id))
  return raw.filter(
    (id): id is ChallengeId => typeof id === 'string' && known.has(id as ChallengeId),
  )
}

function normalizeChallengeProgress(raw: unknown): ChallengeProgress {
  const base = createInitialState().challengeProgress
  if (!raw || typeof raw !== 'object') return base
  const value = raw as Partial<ChallengeProgress>
  const streak = (input: unknown) =>
    typeof input === 'number' && Number.isFinite(input) ? Math.max(0, Math.floor(input)) : 0
  return {
    reserveStreak: streak(value.reserveStreak),
    silenceStreak: streak(value.silenceStreak),
    silenceDisasters: streak(value.silenceDisasters),
  }
}

export function serialize(state: GameState): string {
  return JSON.stringify(state)
}

export function deserialize(raw: string): GameState | null {
  try {
    const parsed = JSON.parse(raw) as Partial<GameState> | null
    if (!parsed || typeof parsed !== 'object') return null
    if (parsed.version !== SAVE_VERSION) return null
    if (typeof parsed.turn !== 'number' || !parsed.resources) return null
    const base = createInitialState()
    return {
      ...base,
      ...parsed,
      resources: { ...base.resources, ...parsed.resources },
      labor: { ...base.labor, ...parsed.labor },
      buildings: normalizeBuildings(parsed.buildings),
      mainChain: {
        ...base.mainChain,
        ...parsed.mainChain,
        choices: { ...base.mainChain.choices, ...parsed.mainChain?.choices },
      },
      favorEvents: normalizeFavorEvents(parsed.favorEvents),
      flags: { ...base.flags, ...parsed.flags },
      tempEffects: { ...base.tempEffects, ...parsed.tempEffects },
      queue: Array.isArray(parsed.queue) ? parsed.queue : [],
      techs: normalizeTechs(parsed.techs),
      potteryToolFraction: normalizeToolFraction(parsed.potteryToolFraction),
      currentEvent: parsed.currentEvent ? normalizePendingEvents([parsed.currentEvent])[0]! : null,
      pendingEvents: normalizePendingEvents(parsed.pendingEvents),
      resolvedEvents: Array.isArray(parsed.resolvedEvents) ? parsed.resolvedEvents : [],
      eventLog: normalizeEventLog(parsed.eventLog),
      turnReports: Array.isArray(parsed.turnReports) ? parsed.turnReports : [],
      challenges: normalizeChallenges(parsed.challenges),
      challengeProgress: normalizeChallengeProgress(parsed.challengeProgress),
    }
  } catch {
    return null
  }
}

export function saveGame(state: GameState): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(SAVE_KEY, serialize(state))
  } catch {
    // storage unavailable, ignore
  }
}

export function loadGame(): GameState | null {
  if (typeof localStorage === 'undefined') return null
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    return raw ? deserialize(raw) : null
  } catch {
    return null
  }
}

export function clearSave(): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.removeItem(SAVE_KEY)
  } catch {
    // ignore
  }
}
