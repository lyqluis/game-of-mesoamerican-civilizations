import { describe, expect, it } from 'vitest'
import { TOTAL_TURNS } from '../constants'
import { applyDevCommand, applyDevControl, cloneGameState, forceDevEvent } from '../dev'
import { favorCap, resourceCaps } from '../formulas'
import { createInitialState } from '../initialState'
import { TECH_ORDER } from '../techs'

describe('dev controls', () => {
  it('clamps core numbers without mutating the original state', () => {
    const state = createInitialState()
    const turn = applyDevControl(state, { type: 'number', key: 'turn', value: 99 })
    const favor = applyDevControl(state, { type: 'number', key: 'favor', value: 999 })
    const ratio = applyDevControl(state, { type: 'number', key: 'sacrificeRatio', value: -1 })

    expect(turn.turn).toBe(TOTAL_TURNS)
    expect(favor.favor).toBe(favorCap(state))
    expect(ratio.sacrificeRatio).toBe(0)
    expect(state.turn).toBe(1)
    expect(state.sacrificeRatio).toBe(0.2)
  })

  it('updates resources, labor and building levels', () => {
    const state = createInitialState()
    const next = applyDevControl(state, { type: 'resource', key: 'corn', value: 17 })
    const labor = applyDevControl(next, { type: 'labor', key: 'priest', value: 4 })
    const building = applyDevControl(labor, {
      type: 'building',
      key: 'sanLorenzoTerrace',
      value: 1,
    })

    expect(building.resources.corn).toBe(17)
    expect(building.labor.priest).toBe(4)
    expect(building.buildings.sanLorenzoTerrace).toBe(1)
    expect(state.resources.corn).toBe(2)
    expect(next.resources).not.toBe(state.resources)
  })

  it('toggles techs and flags', () => {
    const state = createInitialState()
    const added = applyDevControl(state, { type: 'tech', key: 'pottery', value: true })
    const removed = applyDevControl(added, { type: 'tech', key: 'pottery', value: false })
    const flagged = applyDevControl(state, { type: 'flag', key: 'monumentEmpowered', value: true })
    const streak = applyDevControl(state, {
      type: 'flagNumber',
      key: 'noFoodShortageStreak',
      value: 4,
    })

    expect(added.techs).toContain('pottery')
    expect(removed.techs).not.toContain('pottery')
    expect(flagged.flags.monumentEmpowered).toBe(true)
    expect(streak.flags.noFoodShortageStreak).toBe(4)
  })

  it('updates route, pottery, status and era', () => {
    const state = createInitialState()
    let next = applyDevControl(state, { type: 'monument', value: 'ruler' })
    next = applyDevControl(next, { type: 'pottery', value: 'storage' })
    next = applyDevControl(next, { type: 'status', value: 'eraEnd' })
    next = applyDevControl(next, { type: 'era', value: 'maya' })

    expect(next.monumentRoute).toBe('ruler')
    expect(next.potteryUse).toBe('storage')
    expect(next.status).toBe('eraEnd')
    expect(next.era).toBe('maya')
  })
})

describe('dev commands', () => {
  it('fills resources to caps and maxes favor', () => {
    const state = createInitialState()
    const filled = applyDevCommand(state, 'fillResources')
    const maxed = applyDevCommand(state, 'maxFavor')

    expect(filled.resources).toEqual(resourceCaps(state))
    expect(maxed.favor).toBe(favorCap(state))
  })

  it('unlocks every tech and completes the main chain', () => {
    const state = createInitialState()
    const unlocked = applyDevCommand(state, 'unlockAllTechs')
    const completed = applyDevCommand(state, 'completeMainChain')

    expect(unlocked.techs).toEqual(TECH_ORDER)
    expect(completed.mainChain.completed).toHaveLength(8)
    expect(completed.mainChain.step).toBe(8)
    expect(completed.civilization).toBeGreaterThan(state.civilization)
  })

  it('clears temporary effects and history', () => {
    const state = {
      ...createInitialState(),
      turnReports: [{ turn: 1 } as never],
      eventLog: [{ turn: 1 } as never],
      tempEffects: {
        ...createInitialState().tempEffects,
        altarDisabledTurns: 3,
        queueStallTurns: 2,
      },
    }
    const cleared = applyDevCommand(state, 'clearTempEffects')
    const history = applyDevCommand(cleared, 'clearHistory')

    expect(cleared.tempEffects.altarDisabledTurns).toBe(0)
    expect(cleared.tempEffects.queueStallTurns).toBe(0)
    expect(history.turnReports).toEqual([])
    expect(history.eventLog).toEqual([])
  })

  it('repairs state and toggles era status', () => {
    const state = {
      ...createInitialState(),
      status: 'eraEnd' as const,
      favor: 10,
      pendingMonument: true,
      flags: { ...createInitialState().flags, foodShortageStreak: 2 },
    }
    const repaired = applyDevCommand(state, 'repairState')
    const ended = applyDevCommand(repaired, 'endEra')
    const resumed = applyDevCommand(ended, 'resumeEra')

    expect(repaired.status).toBe('playing')
    expect(repaired.favor).toBe(60)
    expect(repaired.pendingMonument).toBe(false)
    expect(repaired.flags.foodShortageStreak).toBe(0)
    expect(ended.status).toBe('eraEnd')
    expect(resumed.status).toBe('playing')
  })
})

describe('dev event forcing and snapshots', () => {
  it('forces an event that was already resolved', () => {
    const state = {
      ...createInitialState(),
      currentEvent: null,
      resolvedEvents: ['arrival' as const],
      pendingEvents: [{ id: 'arrival' as const, kind: 'opening' as const, trigger: '旧事件' }],
    }
    const next = forceDevEvent(state, 'arrival')

    expect(next.currentEvent?.id).toBe('arrival')
    expect(next.currentEvent?.trigger).toBe('开发者触发')
    expect(next.pendingEvents).toHaveLength(0)
    expect(next.resolvedEvents).not.toContain('arrival')
  })

  it('clones snapshots deeply', () => {
    const state = createInitialState()
    const snapshot = cloneGameState(state)
    snapshot.resources.corn = 99
    snapshot.techs.push('pottery')

    expect(state.resources.corn).toBe(2)
    expect(state.techs).toEqual([])
  })
})
