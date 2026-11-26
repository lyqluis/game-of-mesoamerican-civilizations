import { describe, expect, it } from 'vitest'
import {
  FAVOR_BASE_WEIGHTS,
  FAVOR_EVENTS,
  drawFavorEvent,
  favorEventDescription,
  favorKindLabel,
} from '../events/favorEvents'
import { createInitialState } from '../initialState'
import type { FavorEventId, FavorEventKind, FavorBand, GameState } from '../types'

const BANDS: FavorBand[] = ['safe', 'warn', 'danger']

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function stateWithFavor(favor: number, bandFavorEvents: Partial<GameState['favorEvents']> = {}) {
  const state = createInitialState()
  state.favor = favor
  state.favorEvents = { ...state.favorEvents, ...bandFavorEvents }
  return state
}

describe('favor event pool', () => {
  it('contains 34 events across five channels', () => {
    const ids = Object.keys(FAVOR_EVENTS) as FavorEventId[]
    expect(ids).toHaveLength(34)
    expect(ids.filter((id) => id.startsWith('G'))).toHaveLength(7)
    expect(ids.filter((id) => id.startsWith('N'))).toHaveLength(7)
    expect(ids.filter((id) => id.startsWith('O'))).toHaveLength(6)
    expect(ids.filter((id) => id.startsWith('B'))).toHaveLength(6)
    expect(ids.filter((id) => id.startsWith('D'))).toHaveLength(8)
    expect(favorKindLabel('disaster')).toBe('灾害')
  })

  it('exposes a non-empty description for every event', () => {
    const ids = Object.keys(FAVOR_EVENTS) as FavorEventId[]
    for (const id of ids) {
      expect(favorEventDescription(id)).toBe(FAVOR_EVENTS[id].description)
      expect(favorEventDescription(id).length).toBeGreaterThan(0)
    }
  })

  it('has at least one candidate for every non-zero category in every band', () => {
    const events = Object.values(FAVOR_EVENTS)
    for (const band of BANDS) {
      for (const [kind, weight] of Object.entries(FAVOR_BASE_WEIGHTS[band])) {
        if (weight === 0) continue
        const candidates = events.filter(
          (event) => event.kind === (kind as FavorEventKind) && event.bands.includes(band),
        )
        expect(candidates.length, `${band}/${kind} 没有可用事件`).toBeGreaterThan(0)
      }
    }
  })

  it('applies omen resource gains without exceeding caps', () => {
    const state = createInitialState()
    state.resources.corn = 48
    const result = FAVOR_EVENTS.G1.apply(state, () => 0)
    expect(result.state.resources.corn).toBe(50)
    expect(result.note).toContain('玉米 +5')
  })

  it('keeps the volcanic-loss bonus without a pending disaster flag', () => {
    const state = createInitialState()
    const result = FAVOR_EVENTS.O7.apply(state, () => 0)
    expect(result.state.tempEffects.disasterLossBonus).toEqual({ amount: 0.5, turnsLeft: 1 })
    expect(result.state.favorEvents.premonitionTurns).toBe(1)
  })

  it('marks jaguarSeen from every jaguar event', () => {
    for (const id of ['G7', 'O4'] as const) {
      const state = createInitialState()
      const result = FAVOR_EVENTS[id].apply(state, () => 0)
      expect(result.state.flags.jaguarSeen).toBe(true)
    }
  })

  it('reduces the frontier queue progress for bad events', () => {
    const base = createInitialState()
    const state: GameState = {
      ...base,
      resources: { ...base.resources, tools: 2 },
      queue: [{ uid: '1', id: 'housing', level: 1, progress: 0, work: 0 }],
    }
    const result = FAVOR_EVENTS.B1.apply(state, () => 0)
    expect(result.state.queue[0]?.progress).toBe(0)
    expect(result.state.resources.tools).toBe(1)
  })

  it('uses fixed integer losses for percentage-based bad events', () => {
    const state = createInitialState()
    state.resources.corn = 20
    state.resources.materials = 20
    expect(FAVOR_EVENTS.B4.apply(state, () => 0).state.resources.corn).toBe(17)
    expect(FAVOR_EVENTS.B5.apply(state, () => 0).state.resources.materials).toBe(18)
  })

  it('does not draw a disaster in the safe band even with a pending premonition', () => {
    const state = stateWithFavor(60, { premonitionTurns: 1 })
    const { entry } = drawFavorEvent(state, () => 0)
    expect(entry?.kind).not.toBe('disaster')
  })

  it('can draw a minor bad event in the safe band', () => {
    const state = stateWithFavor(60)
    const { entry } = drawFavorEvent(state, () => 0.95)
    expect(entry?.kind).toBe('bad')
    expect(['B1', 'B2', 'B3']).toContain(entry?.eventId)
  })

  it('draws from a non-empty omen pool in the danger band', () => {
    const state = stateWithFavor(20)
    const rolls = [0.5, 0.1, 0]
    const { entry } = drawFavorEvent(state, () => rolls.shift() ?? 0)
    expect(entry?.kind).toBe('omen')
    expect(['G1', 'G3', 'G5']).toContain(entry?.eventId)
  })

  it('forces a natural disaster in the danger band on low rolls', () => {
    const state = stateWithFavor(20)
    state.civilization = 10
    const { state: next, entry } = drawFavorEvent(state, () => 0)
    expect(entry?.kind).toBe('disaster')
    expect(entry?.eventId).toBe('D1')
    expect(next.disastersFaced).toBe(1)
  })

  it('does not treat a disaster as a normal weighted event', () => {
    const state = stateWithFavor(20)
    const rolls = [0.99, 0.99]
    const { entry } = drawFavorEvent(state, () => rolls.shift() ?? 0)
    expect(entry?.kind).not.toBe('disaster')
  })

  it('buffers after two consecutive negative events', () => {
    const state = stateWithFavor(40, { badStreak: 2 })
    const { entry } = drawFavorEvent(state, () => 1)
    expect(['omen', 'neutral']).toContain(entry?.kind)
  })

  it('counts a premonition toward the bad streak', () => {
    const state = stateWithFavor(40)
    const rolls = [0.7, 0]
    const { state: next, entry } = drawFavorEvent(state, () => rolls.shift() ?? 0)
    expect(entry?.kind).toBe('premonition')
    expect(next.favorEvents.badStreak).toBe(1)
    expect(next.favorEvents.premonitionTurns).toBe(1)
  })

  it('cancels a premonition when sacrifice is high enough', () => {
    const state = stateWithFavor(40)
    state.sacrificeRatio = 0.4
    const result = FAVOR_EVENTS.O1.apply(state, () => 0)
    expect(result.state.favorEvents.premonitionTurns).toBe(0)
    expect(result.note).toContain('抵消')
  })

  it('keeps a drawn O1 canceled when sacrifice is high enough', () => {
    const state = stateWithFavor(40)
    state.sacrificeRatio = 0.4
    const rolls = [0.7, 0]
    const { state: next, entry } = drawFavorEvent(state, () => rolls.shift() ?? 0)
    expect(entry?.eventId).toBe('O1')
    expect(next.favorEvents.premonitionTurns).toBe(0)
  })

  it('keeps a drawn premonition pending for the next draw', () => {
    const state = stateWithFavor(40, { premonitionTurns: 1 })
    const { state: next, entry } = drawFavorEvent(state, () => 0)
    expect(entry?.kind).toBe('disaster')
    expect(entry?.eventId).toBe('D1')
    expect(next.favorEvents.premonitionTurns).toBe(0)
  })

  it('does not repeat the last two event ids when alternatives exist', () => {
    const state = stateWithFavor(60, { recentIds: ['G1', 'G2'] })
    const { entry } = drawFavorEvent(state, () => 0)
    expect(entry?.eventId).not.toBe('G1')
    expect(entry?.eventId).not.toBe('G2')
  })

  it('applies flood queue stall through the disaster event', () => {
    const state = stateWithFavor(20)
    const result = FAVOR_EVENTS.D3.apply(state, () => 0)
    expect(result.state.tempEffects.queueStallTurns).toBe(2)
  })

  it('matches the band weight distribution on large samples', () => {
    const runs = 20000
    const rng = mulberry32(20261114)
    const base = createInitialState()

    const draw = (favor: number) => {
      const state: GameState = {
        ...base,
        favor,
        favorEvents: { ...base.favorEvents, recentIds: [] },
      }
      return drawFavorEvent(state, rng).entry?.kind
    }

    const negative = (kind: FavorEventKind | undefined) =>
      kind === 'premonition' || kind === 'bad' || kind === 'disaster'

    let safeNegative = 0
    let warnNegative = 0
    let dangerDisaster = 0
    let dangerNegative = 0
    for (let i = 0; i < runs; i += 1) {
      if (negative(draw(60))) safeNegative += 1
      if (negative(draw(40))) warnNegative += 1
      const dangerKind = draw(20)
      if (dangerKind === 'disaster') dangerDisaster += 1
      if (negative(dangerKind)) dangerNegative += 1
    }

    expect(safeNegative / runs).toBeCloseTo(0.1, 1)
    expect(warnNegative / runs).toBeCloseTo(0.35, 1)
    expect(dangerDisaster / runs).toBeCloseTo(0.12, 1)
    expect(dangerNegative / runs).toBeCloseTo(0.648, 1)
  })
})
