import { describe, expect, it } from 'vitest'
import {
  computeFavorDelta,
  computeProduction,
  computeSacrifice,
  disasterChance,
  favorCap,
  favorTrend,
  foodConsumption,
  kilnSoftCap,
  kilnToolBonus,
  laborCap,
  laborOutputPreview,
  monumentEffectMultiplier,
  nextRitualPeak,
  resourceCaps,
  ritualBaseEfficiency,
  ritualEfficiency,
  ritualForecast,
} from '../formulas'
import {
  availableMainNodes,
  completionQuality,
  mainNodePoints,
  mainNodeReady,
  mainNodesReady,
  mainNodeStatus,
  triggerForMainNode,
} from '../events'
import { createInitialState } from '../initialState'
import type { GameState } from '../types'

function completeSanLorenzo(state: GameState): GameState {
  return {
    ...state,
    buildings: {
      ...state.buildings,
      sanLorenzoTerrace: 1,
      sanLorenzoDrainage: 1,
      sanLorenzoHearth: 1,
      monument: 1,
    },
  }
}

describe('labor and caps', () => {
  it('uses min(population, housing + 2)', () => {
    const state = createInitialState()
    expect(laborCap(state)).toBe(10)
    state.population = 20
    state.housing = 12
    expect(laborCap(state)).toBe(14)
  })

  it('raises corn cap with domestication and pottery storage, not kilns', () => {
    const state = createInitialState()
    expect(resourceCaps(state).corn).toBe(50)
    state.techs = ['cornDomestication']
    expect(resourceCaps(state).corn).toBe(55)
    state.potteryUse = 'storage'
    expect(resourceCaps(state).corn).toBe(65)
    state.buildings.kiln = 4
    expect(resourceCaps(state).corn).toBe(65)
  })

  it('raises favor cap only with an active altar', () => {
    let state = createInitialState()
    expect(favorCap(state)).toBe(100)
    state = completeSanLorenzo(state)
    expect(favorCap(state)).toBe(105)
    state.tempEffects.altarDisabledTurns = 1
    expect(favorCap(state)).toBe(100)
  })

  it('applies kiln soft caps', () => {
    const state = createInitialState()
    state.buildings.kiln = 9
    expect(kilnSoftCap(state)).toBe(3)
    expect(kilnToolBonus(state)).toBe(3)
    state.potteryUse = 'storage'
    expect(kilnToolBonus(state)).toBe(2)
    state.potteryUse = 'tools'
    expect(kilnToolBonus(state)).toBe(4)
  })

  it('applies the empowered monument multiplier', () => {
    const state = createInitialState()
    expect(monumentEffectMultiplier(state)).toBe(1)
    state.flags.monumentEmpowered = true
    expect(monumentEffectMultiplier(state)).toBe(1.5)
    state.techs = ['monumentTransport']
    expect(monumentEffectMultiplier(state)).toBeCloseTo(1.8, 5)
    state.tempEffects.monumentDisabledTurns = 1
    expect(monumentEffectMultiplier(state)).toBe(0)
    state.tempEffects.monumentDisabledTurns = 0
    state.flags.monumentRouteDisabled = true
    expect(monumentEffectMultiplier(state)).toBe(0)
  })
})

describe('production', () => {
  it('applies v3 base rates, tool efficiency and workshop conversion', () => {
    const state = createInitialState()
    state.resources.tools = 2
    const production = computeProduction(state)
    expect(production.corn).toBeCloseTo(6.24, 2)
    expect(production.materials).toBeCloseTo(3.744, 3)
    expect(production.tools).toBe(1)
    expect(production.toolMaterialsUsed).toBe(1)
    expect(production.knowledge).toBeCloseTo(0.6, 2)
    expect(production.foodConsumption).toBe(4)
    expect(production.toolShortage).toBe(false)
    expect(production.toolEfficiency).toBeCloseTo(0.04, 3)
  })

  it('previews each labor output including build queue and tool details', () => {
    const state = createInitialState()
    state.resources.tools = 2
    state.queue = [{ uid: '1', id: 'housing', level: 1, progress: 0, work: 0 }]
    const outputs = laborOutputPreview(state)
    expect(outputs.farm.amount).toBeCloseTo(6.24, 2)
    expect(outputs.farm.detail).toContain('工具效率 +4%')
    expect(outputs.gather.amount).toBeCloseTo(3.744, 3)
    expect(outputs.workshop.amount).toBe(1)
    expect(outputs.workshop.detail).toContain('耗建材 1')
    expect(outputs.build.amount).toBeCloseTo(1, 2)
    expect(outputs.build.detail).toContain('住房')
    expect(outputs.priest.amount).toBeCloseTo(0.6, 2)
  })

  it('does not let favor modify production', () => {
    const high = createInitialState()
    const low = createInitialState()
    low.favor = 10
    expect(computeProduction(low).corn).toBeCloseTo(computeProduction(high).corn, 5)
  })

  it('applies farmland, domestication and monument route', () => {
    const state = createInitialState()
    state.resources.tools = 2
    state.buildings.farmland = 1
    state.techs = ['cornDomestication']
    state.flags.cornDomesticationSpecialized = true
    state.monumentRoute = 'ballplayer'
    const boosted = computeProduction(state).corn
    expect(boosted).toBeCloseTo(10.4832, 2)

    const ruler = createInitialState()
    ruler.monumentRoute = 'ruler'
    expect(computeProduction(ruler).buildMultiplier).toBeCloseTo(1.25, 2)
  })

  it('applies temporary production modifiers', () => {
    const state = createInitialState()
    const base = computeProduction(state)
    state.tempEffects.productionModifier = {
      farm: -0.15,
      materials: 0.1,
      knowledge: 0,
      turnsLeft: 1,
    }
    const modified = computeProduction(state)
    expect(modified.corn).toBeCloseTo(base.corn * 0.85, 2)
    expect(modified.materials).toBeCloseTo(base.materials * 1.1, 2)
  })

  it('adds flat calendar knowledge', () => {
    const state = createInitialState()
    const base = computeProduction(state).knowledge
    state.techs = ['calendarSeed']
    expect(computeProduction(state).knowledge).toBeCloseTo(base + 0.5, 5)
  })

  it('stops tool efficiency when maintenance cannot be met', () => {
    const state = createInitialState()
    state.resources.tools = 0
    state.labor.workshop = 0
    const production = computeProduction(state)
    expect(production.toolShortage).toBe(true)
    expect(production.toolEfficiencyActive).toBe(false)
    expect(production.toolEfficiency).toBe(0)
  })

  it('increases food consumption with calendarSeed', () => {
    const state = createInitialState()
    expect(foodConsumption(state)).toBe(4)
    state.techs = ['calendarSeed']
    expect(foodConsumption(state)).toBe(5)
  })

  it('accumulates pottery tool fractions without breaking the cap', () => {
    const state = createInitialState()
    state.techs = ['pottery']
    state.potteryToolFraction = 0.5
    const first = computeProduction(state)
    expect(first.potteryToolGain).toBe(1)
    expect(first.potteryToolFractionAfter).toBeCloseTo(0, 5)

    state.potteryToolFraction = 0.2
    const second = computeProduction(state)
    expect(second.potteryToolGain).toBe(0)
    expect(second.potteryToolFractionAfter).toBeCloseTo(0.7, 5)
  })
})

describe('sacrifice', () => {
  it('draws only from net production flows', () => {
    const state = createInitialState()
    const production = computeProduction(state)
    const sacrifice = computeSacrifice(state, production)
    expect(sacrifice.corn).toBe(0)
    expect(sacrifice.materials).toBe(1)
    expect(sacrifice.tools).toBe(0)
    expect(sacrifice.value).toBeCloseTo(1.1, 2)
  })

  it('multiplies sacrifice value with jaguar art', () => {
    const state = createInitialState()
    state.sacrificeRatio = 0.9
    const base = computeSacrifice(state, computeProduction(state))
    state.techs = ['jaguarArt']
    const boosted = computeSacrifice(state, computeProduction(state))
    expect(boosted.value).toBeCloseTo(base.value * 1.15, 5)
  })

  it('supports the full 0-100% slider and applies route conversion', () => {
    const state = createInitialState()
    state.sacrificeRatio = 0.9
    state.monumentRoute = 'ballplayer'
    const production = computeProduction(state)
    const sacrifice = computeSacrifice(state, production)
    expect(sacrifice.corn).toBe(3)
    expect(sacrifice.materials).toBe(2)
    expect(sacrifice.value).toBeCloseTo(3 * 1.3 + 2 * 1.1, 2)
  })

  it('clamps invalid ratios', () => {
    const state = createInitialState()
    state.sacrificeRatio = 1.5
    const sacrifice = computeSacrifice(state, computeProduction(state))
    expect(sacrifice.corn).toBe(2)
  })
})

describe('favor', () => {
  it('uses natural decay -7 and no shortage penalties', () => {
    const state = createInitialState()
    const none = { corn: 0, materials: 0, tools: 0, value: 0 }
    expect(computeFavorDelta(state, none)).toBeCloseTo(-7, 2)
  })

  it('rewards sacrifice through E and altar bonus', () => {
    let state = createInitialState()
    state = completeSanLorenzo(state)
    const offering = { corn: 5, materials: 2, tools: 1, value: 9.2 }
    expect(computeFavorDelta(state, offering)).toBeCloseTo(-7 + 9.2 * 2 * 1.05 + 1, 2)
    state.tempEffects.altarDisabledTurns = 1
    expect(computeFavorDelta(state, offering)).toBeCloseTo(-7 + 9.2 * 2, 2)
  })

  it('grants the calendar favor bonus at high efficiency', () => {
    const state = createInitialState()
    state.turn = 3
    state.techs = ['calendarSeed']
    const offering = { corn: 5, materials: 2, tools: 1, value: 9.2 }
    expect(computeFavorDelta(state, offering)).toBeCloseTo(-7 + 9.2 * 2 * 1.3 + 1, 2)
  })

  it('classifies the current sacrifice trend', () => {
    const state = createInitialState()
    state.sacrificeRatio = 0
    expect(favorTrend(state)).toBe('down')
    state.sacrificeRatio = 1
    expect(favorTrend(state)).toBe('up')
  })
})

describe('ritual efficiency and disasters', () => {
  it('follows the v3 timeline', () => {
    expect(ritualBaseEfficiency(1)).toBe(1)
    expect(ritualBaseEfficiency(2)).toBe(1)
    expect(ritualBaseEfficiency(3)).toBe(1.3)
    expect(ritualBaseEfficiency(6)).toBe(1)
    expect(ritualBaseEfficiency(7)).toBe(0.7)
  })

  it('adds altar and temporary bonuses', () => {
    let state = createInitialState()
    state.turn = 7
    state = completeSanLorenzo(state)
    state.techs = ['calendarSeed']
    state.tempEffects.ritualEfficiency = { amount: 0.2, turnsLeft: 2 }
    expect(ritualEfficiency(state)).toBeCloseTo(0.7 + 0.05 + 0.2, 5)
  })

  it('always forecasts three turns', () => {
    const state = createInitialState()
    expect(ritualForecast(state)).toHaveLength(3)
    state.techs = ['calendarSeed']
    expect(ritualForecast(state)).toHaveLength(3)
  })

  it('finds the next ritual peak across the whole era', () => {
    const state = createInitialState()
    expect(nextRitualPeak(state, 1)).toBe(3)
    expect(nextRitualPeak(state, 3)).toBe(12)
    expect(nextRitualPeak(state, 12)).toBeNull()
  })

  it('expires temporary E bonuses in the forecast', () => {
    const state = createInitialState()
    state.turn = 7
    state.techs = ['calendarSeed']
    state.tempEffects.ritualEfficiency = { amount: 0.2, turnsLeft: 1 }
    const forecast = ritualForecast(state)
    expect(forecast[0]?.efficiency).toBeCloseTo(0.9, 2)
    expect(forecast[1]?.efficiency).toBeCloseTo(0.7, 2)
  })

  it('uses the event-channel disaster odds', () => {
    const state = createInitialState()
    expect(disasterChance(state, 60)).toBeCloseTo(0, 3)
    expect(disasterChance(state, 40)).toBeCloseTo(0, 3)
    expect(disasterChance(state, 20)).toBeCloseTo(0.12, 3)
    state.favorEvents.premonitionTurns = 1
    expect(disasterChance(state, 40)).toBeCloseTo(0.6, 3)
    expect(disasterChance(state, 20)).toBeCloseTo(0.6, 3)
    expect(disasterChance(state, 60)).toBeCloseTo(0, 3)
  })
})

describe('main chain quality and requirements', () => {
  it('checks visible triggers and prerequisites for each main node', () => {
    let state = createInitialState()
    state.population = 12
    state.buildings.housing = 1
    expect(triggerForMainNode(state, 'settlement')).toBe(true)
    expect(triggerForMainNode(state, 'sanLorenzo')).toBe(false)

    state.mainChain.completed = ['settlement']
    state = completeSanLorenzo(state)
    expect(triggerForMainNode(state, 'sanLorenzo')).toBe(true)
    state.resources.corn = 25
    state.flags.noFoodShortageStreak = 2
    expect(triggerForMainNode(state, 'surplus')).toBe(true)
    state.resources.knowledge = 8
    expect(triggerForMainNode(state, 'termination')).toBe(false)
    state.mainChain.completed = ['settlement', 'sanLorenzo']
    expect(triggerForMainNode(state, 'termination')).toBe(true)

    state.favor = 40
    expect(triggerForMainNode(state, 'laVenta')).toBe(false)
    state.mainChain.completed = ['settlement', 'sanLorenzo', 'termination']
    expect(triggerForMainNode(state, 'laVenta')).toBe(false)
    state.buildings.laVentaPyramid = 1
    expect(triggerForMainNode(state, 'laVenta')).toBe(true)

    state.favor = 0
    expect(triggerForMainNode(state, 'laVenta')).toBe(true)

    state.resources.materials = 6
    expect(triggerForMainNode(state, 'theater')).toBe(false)
    state.mainChain.completed = [...state.mainChain.completed, 'laVenta']
    expect(triggerForMainNode(state, 'theater')).toBe(true)

    expect(triggerForMainNode(state, 'firstDate')).toBe(false)
    state.mainChain.completed = [...state.mainChain.completed, 'theater']
    expect(triggerForMainNode(state, 'firstDate')).toBe(false)
    state.mainChain.completed = [...state.mainChain.completed, 'surplus']
    expect(triggerForMainNode(state, 'firstDate')).toBe(false)
    state.techs = ['calendarSeed']
    expect(triggerForMainNode(state, 'firstDate')).toBe(true)
  })

  it('exposes parallel ready nodes and locks gated nodes', () => {
    let state = createInitialState()
    state.turn = 9
    state.population = 12
    state.buildings.housing = 1
    state.mainChain.completed = ['settlement']
    state = completeSanLorenzo(state)
    state.resources.corn = 25
    state.flags.noFoodShortageStreak = 2
    state.resources.knowledge = 8

    expect(availableMainNodes(state)).toEqual(['surplus', 'sanLorenzo'])
    expect(mainNodesReady(state)).toEqual(['surplus', 'sanLorenzo'])
    expect(mainNodeStatus(state, 'termination')).toBe('locked')

    state.mainChain.completed = ['settlement', 'sanLorenzo']
    expect(mainNodeStatus(state, 'termination')).toBe('ready')
    expect(mainNodesReady(state)).toContain('termination')
  })

  it('respects earliest turns without a fallback', () => {
    const state = createInitialState()
    state.turn = 2
    state.population = 12
    state.buildings.housing = 1
    expect(mainNodeReady(state)).toBeNull()
    state.turn = 3
    expect(mainNodeReady(state)).toBe('settlement')
  })

  it('computes completion quality from favor, omens and disasters', () => {
    const state = createInitialState()
    state.favor = 60
    expect(completionQuality(state)).toBe(1)
    state.favor = 50
    expect(completionQuality(state)).toBe(0.8)
    state.favor = 40
    state.omenCount = 1
    expect(completionQuality(state)).toBe(0.65)
    state.disastersFaced = 2
    expect(completionQuality(state)).toBe(0.55)
    expect(mainNodePoints(state, 'laVenta')).toBe(6)
  })

  it('applies node3 completion and later choice modifiers to completion quality', () => {
    const state = createInitialState()
    state.favor = 40
    state.mainChain.completed = ['sanLorenzo']
    state.mainChain.choices = { termination: 'B' }
    expect(completionQuality(state)).toBe(0.75)
    expect(mainNodePoints(state, 'laVenta')).toBe(8)
    state.mainChain.choices.termination = 'C'
    expect(completionQuality(state)).toBeCloseTo(0.55, 5)
    expect(mainNodePoints(state, 'laVenta')).toBe(6)
  })
})
