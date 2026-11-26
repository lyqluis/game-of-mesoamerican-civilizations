import { describe, expect, it } from 'vitest'
import { CHALLENGES, CHALLENGE_POINTS_TOTAL } from '../constants'
import { challengeStatus } from '../challenges'
import { createInitialState } from '../initialState'
import { settleTurn } from '../engine'
import type { GameState } from '../types'

function clearEvents(state: GameState): GameState {
  return { ...state, currentEvent: null, pendingEvents: [] }
}

describe('challenge pool', () => {
  it('merges structural upgrades and optional challenges into one pool', () => {
    expect(CHALLENGES.map((item) => item.id)).toEqual([
      'populationChain',
      'agricultureChain',
      'toolChain',
      'reserveDepth',
      'knowledgeFirst',
      'highSacrifice',
      'silentMonth',
    ])
    expect(CHALLENGES.filter((item) => item.kind === 'structural')).toHaveLength(3)
    expect(CHALLENGES.filter((item) => item.kind === 'bonus')).toHaveLength(1)
  })

  it('caps the total points at eighteen', () => {
    expect(CHALLENGE_POINTS_TOTAL).toBe(18)
  })

  it('reports progress for every entry', () => {
    const state = createInitialState()
    const status = challengeStatus(state)
    expect(status).toHaveLength(CHALLENGES.length)
    expect(status.every((item) => item.progress.length > 0)).toBe(true)
    expect(status.every((item) => item.done === false)).toBe(true)
  })

  it('marks finished entries as done', () => {
    const state = createInitialState()
    const status = challengeStatus({ ...state, challenges: ['toolChain'] })
    expect(status.find((item) => item.id === 'toolChain')?.done).toBe(true)
  })
})

describe('challenge awarding', () => {
  it('awards several challenges in the same turn', () => {
    const base = createInitialState()
    const state: GameState = {
      ...base,
      population: 12,
      buildings: { ...base.buildings, housing: 1, farmland: 1 },
      labor: { ...base.labor, workshop: 2 },
      resources: { corn: 10, materials: 10, tools: 3, knowledge: 0 },
      knowledgeEarned: 12,
    }
    const { state: next } = settleTurn(clearEvents(state), () => 0.99)
    expect(next.challenges).toContain('populationChain')
    expect(next.challenges).toContain('toolChain')
    expect(next.challenges).toContain('knowledgeFirst')
  })

  it('never awards the same challenge twice', () => {
    const base = createInitialState()
    const state: GameState = {
      ...base,
      population: 12,
      buildings: { ...base.buildings, housing: 1 },
    }
    const first = settleTurn(clearEvents(state), () => 0.99)
    expect(first.state.civilization).toBeGreaterThanOrEqual(3)
    const second = settleTurn(clearEvents(first.state), () => 0.99)
    expect(second.state.challenges.filter((id) => id === 'populationChain')).toHaveLength(1)
  })
})
