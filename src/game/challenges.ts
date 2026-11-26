import {
  CHALLENGES,
  HIGH_RITUAL_THRESHOLD,
  KNOWLEDGE_FIRST_TARGET,
  RESERVE_CORN,
  RESERVE_MATERIALS,
  RESERVE_STREAK,
  SILENCE_FAVOR_FLOOR,
  SILENCE_TURNS,
} from './constants'
import { ritualBandLabel, ritualEfficiency } from './formulas'
import type { ChallengeId, CivReportEntry, GameState, ProductionResult } from './types'

export interface ChallengeStatus {
  id: ChallengeId
  name: string
  requirement: string
  points: number
  kind: 'structural' | 'challenge' | 'bonus'
  done: boolean
  progress: string
}

export interface ChallengeContext {
  sacrificed: boolean
  ritualHigh: boolean
}

export function challengeById(id: ChallengeId) {
  return CHALLENGES.find((item) => item.id === id)
}

function formatCorn(value: number): string {
  return (Math.round(value * 10) / 10).toFixed(1)
}

export function challengeProgressText(
  state: GameState,
  id: ChallengeId,
  production?: ProductionResult,
): string {
  const progress = state.challengeProgress
  switch (id) {
    case 'populationChain':
      return `住房 ${state.buildings.housing >= 1 ? '✓' : '×'} · 人口 ${state.population}/12`
    case 'agricultureChain':
      return `农田 ${state.buildings.farmland >= 1 ? '✓' : '×'} · 玉米产出 ${formatCorn(production?.corn ?? 0)}/8`
    case 'toolChain':
      return `工具作坊 ${state.labor.workshop} 人 · 工具 ${state.resources.tools}/3`
    case 'reserveDepth':
      return `玉米 ${Math.floor(state.resources.corn)}/${RESERVE_CORN} · 建材 ${Math.floor(state.resources.materials)}/${RESERVE_MATERIALS} · 守住 ${progress.reserveStreak}/${RESERVE_STREAK} 回合`
    case 'knowledgeFirst':
      return `累计知识 ${Math.floor(state.knowledgeEarned)}/${KNOWLEDGE_FIRST_TARGET}`
    case 'highSacrifice':
      return `吉兆 ${state.omenCount}/1 · 本回合祭期 ${ritualBandLabel(state, state.turn)}`
    case 'silentMonth':
      return `连续不献祭 ${progress.silenceStreak}/${SILENCE_TURNS} 回合 · 神恩 ${Math.round(state.favor)}/${SILENCE_FAVOR_FLOOR}`
  }
}

export function challengeStatus(
  state: GameState,
  production?: ProductionResult,
): ChallengeStatus[] {
  return CHALLENGES.map((item) => ({
    id: item.id,
    name: item.name,
    requirement: item.requirement,
    points: item.points,
    kind: item.kind,
    done: state.challenges.includes(item.id),
    progress: challengeProgressText(state, item.id, production),
  }))
}

function trackProgress(state: GameState, context: ChallengeContext): GameState {
  const progress = state.challengeProgress
  const holding =
    state.resources.corn >= RESERVE_CORN && state.resources.materials >= RESERVE_MATERIALS
  const reserveStreak = holding ? progress.reserveStreak + 1 : 0

  let silenceStreak = progress.silenceStreak
  let silenceDisasters = progress.silenceDisasters
  if (state.disastersFaced !== silenceDisasters) {
    silenceStreak = 0
    silenceDisasters = state.disastersFaced
  }
  if (!context.sacrificed) {
    silenceStreak += 1
  } else {
    silenceStreak = 0
    silenceDisasters = state.disastersFaced
  }

  return {
    ...state,
    challengeProgress: { reserveStreak, silenceStreak, silenceDisasters },
  }
}

export function awardChallenge(
  state: GameState,
  id: ChallengeId,
): { state: GameState; awarded: boolean } {
  if (state.challenges.includes(id)) return { state, awarded: false }
  const points = challengeById(id)?.points ?? 0
  return {
    state: {
      ...state,
      civilization: state.civilization + points,
      challenges: [...state.challenges, id],
    },
    awarded: true,
  }
}

/**
 * 第一阶段：与神恩事件无关的达成条件，在结算前半段判定，
 * 保证"本回合先达阈值、后遇灾害"时玛雅之门仍然开启。
 */
export function evaluateStructuralChallenges(
  state: GameState,
  production: ProductionResult,
): { state: GameState; awarded: ChallengeId[] } {
  const met: ChallengeId[] = []
  if (state.buildings.housing >= 1 && state.population >= 12) met.push('populationChain')
  if (state.buildings.farmland >= 1 && production.corn >= 8) met.push('agricultureChain')
  if (state.labor.workshop >= 1 && state.resources.tools >= 3) met.push('toolChain')
  return awardAll(state, met)
}

/**
 * 第二阶段：依赖回合结束状态（库存、祭期、吉兆、灾害）的达成条件。
 */
export function evaluateTurnChallenges(
  state: GameState,
  context: ChallengeContext,
): { state: GameState; awarded: ChallengeId[] } {
  const tracked = trackProgress(state, context)
  const progress = tracked.challengeProgress
  const met: ChallengeId[] = []

  if (progress.reserveStreak >= RESERVE_STREAK) met.push('reserveDepth')
  if (
    !tracked.techs.includes('calendarSeed') &&
    tracked.knowledgeEarned >= KNOWLEDGE_FIRST_TARGET
  ) {
    met.push('knowledgeFirst')
  }
  if (context.sacrificed && context.ritualHigh && tracked.omenCount >= 1) met.push('highSacrifice')
  if (
    progress.silenceStreak >= SILENCE_TURNS &&
    progress.silenceDisasters === tracked.disastersFaced &&
    tracked.favor >= SILENCE_FAVOR_FLOOR
  ) {
    met.push('silentMonth')
  }
  return awardAll(tracked, met)
}

function awardAll(
  state: GameState,
  met: ChallengeId[],
): { state: GameState; awarded: ChallengeId[] } {
  const newly = met.filter((id) => !state.challenges.includes(id))
  if (newly.length === 0) return { state, awarded: [] }

  let next = state
  for (const id of newly) {
    next = awardChallenge(next, id).state
  }
  return { state: next, awarded: newly }
}

export function challengeReportEntries(state: GameState, awarded: ChallengeId[]): CivReportEntry[] {
  return awarded.map((id) => {
    const def = challengeById(id)
    return {
      label: def?.name ?? id,
      points: def?.points ?? 0,
      detail: def?.requirement,
    }
  })
}

export function isHighRitualTurn(state: GameState, turn: number): boolean {
  return ritualEfficiency(state, turn) >= HIGH_RITUAL_THRESHOLD
}
