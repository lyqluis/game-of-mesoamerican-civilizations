import { beforeEach, describe, expect, it } from 'vitest'
import { SAVE_KEY, SAVE_VERSION } from '../constants'
import { clearSave, deserialize, loadGame, saveGame, serialize } from '../save'
import { createInitialState } from '../initialState'
import { settleTurn, setLabor } from '../engine'

describe('save serialization', () => {
  it('round-trips the v7 game state', () => {
    const state = createInitialState()
    state.turn = 4
    state.resources.corn = 21
    state.techs = ['pottery']
    state.potteryToolFraction = 0.5
    state.flags.jaguarSeen = true
    state.buildings.laVentaPyramid = 1
    state.mainChain.completed = ['settlement']
    const restored = deserialize(serialize(state))
    expect(restored).not.toBeNull()
    expect(restored?.version).toBe(SAVE_VERSION)
    expect(restored?.turn).toBe(4)
    expect(restored?.resources.corn).toBe(21)
    expect(restored?.techs).toEqual(['pottery'])
    expect(restored?.potteryToolFraction).toBe(0.5)
    expect(restored?.flags.jaguarSeen).toBe(true)
    expect(restored?.buildings.laVentaPyramid).toBe(1)
    expect(restored?.mainChain.completed).toEqual(['settlement'])
  })

  it('filters removed techs and fills new v7 fields', () => {
    const payload = JSON.parse(serialize(createInitialState()))
    payload.techs = ['pottery', 'priestDivision', 'monumentCraft', 'rubber']
    delete payload.potteryToolFraction
    delete payload.flags.jaguarSeen
    const restored = deserialize(JSON.stringify(payload))
    expect(restored?.techs).toEqual(['pottery', 'rubber'])
    expect(restored?.potteryToolFraction).toBe(0)
    expect(restored?.flags.jaguarSeen).toBe(false)
  })

  it('rejects unknown versions or corrupt payloads', () => {
    expect(deserialize('{"version":99}')).toBeNull()
    expect(deserialize('{"version":4}')).toBeNull()
    expect(deserialize('{"version":6}')).toBeNull()
    expect(deserialize('{"version":7}')).toBeNull()
    expect(deserialize('not json')).toBeNull()
    expect(deserialize('null')).toBeNull()
  })

  it('restores missing collections to safe defaults', () => {
    const state = createInitialState()
    const payload = JSON.parse(serialize(state))
    delete payload.challenges
    delete payload.challengeProgress
    delete payload.pendingEvents
    delete payload.turnReports
    delete payload.buildings.sanLorenzoTerrace
    delete payload.buildings.sanLorenzoDrainage
    delete payload.buildings.sanLorenzoHearth
    delete payload.buildings.monument
    delete payload.buildings.laVentaPyramid
    const restored = deserialize(JSON.stringify(payload))
    expect(restored?.challenges).toEqual([])
    expect(restored?.challengeProgress).toEqual({
      reserveStreak: 0,
      silenceStreak: 0,
      silenceDisasters: 0,
    })
    expect(restored?.pendingEvents).toEqual([])
    expect(restored?.turnReports).toEqual([])
    expect(restored?.buildings.sanLorenzoTerrace).toBe(0)
    expect(restored?.buildings.sanLorenzoDrainage).toBe(0)
    expect(restored?.buildings.sanLorenzoHearth).toBe(0)
    expect(restored?.buildings.monument).toBe(0)
    expect(restored?.buildings.laVentaPyramid).toBe(0)
  })
})

describe('persistence layer', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('saves and loads through localStorage', () => {
    let state = setLabor(createInitialState(), 'farm', 2)
    state = {
      ...state,
      currentEvent: null,
      pendingEvents: [],
    }
    const { state: settled } = settleTurn(state, () => 0.99)
    saveGame(settled)
    const loaded = loadGame()
    expect(loaded?.turn).toBe(2)
    expect(loaded?.labor.farm).toBe(2)
  })

  it('clears the stored save', () => {
    saveGame(createInitialState())
    expect(localStorage.getItem(SAVE_KEY)).not.toBeNull()
    clearSave()
    expect(loadGame()).toBeNull()
  })
})
