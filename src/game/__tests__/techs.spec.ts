import { describe, expect, it } from 'vitest'
import { createInitialState } from '../initialState'
import { techRequirementLabel, techRequirementMet } from '../techs'

describe('tech requirements', () => {
  it('applies rule prerequisites', () => {
    const state = createInitialState()
    state.resources.knowledge = 40
    expect(techRequirementMet(state, 'calendarSeed')).toBe(false)
    state.buildings = {
      ...state.buildings,
      sanLorenzoTerrace: 1,
      sanLorenzoDrainage: 1,
      sanLorenzoHearth: 1,
      monument: 1,
    }
    state.favor = 50
    expect(techRequirementMet(state, 'calendarSeed')).toBe(true)
    expect(techRequirementMet(state, 'jaguarArt')).toBe(false)
    state.flags.jaguarSeen = true
    expect(techRequirementMet(state, 'jaguarArt')).toBe(true)
    state.buildings.monument = 0
    expect(techRequirementMet(state, 'monumentTransport')).toBe(false)
    state.queue = [{ uid: 'monument', id: 'monument', level: 1, progress: 3, work: 0 }]
    expect(techRequirementMet(state, 'monumentTransport')).toBe(true)
  })

  it('shows the first unmet requirement', () => {
    const state = createInitialState()
    expect(techRequirementLabel(state, 'calendarSeed')).toBe('需要圣洛伦佐建筑群四段建成')
    state.buildings = {
      ...state.buildings,
      sanLorenzoTerrace: 1,
      sanLorenzoDrainage: 1,
      sanLorenzoHearth: 1,
      monument: 1,
    }
    state.favor = 40
    expect(techRequirementLabel(state, 'calendarSeed')).toBe('需要神恩 ≥ 50')
    expect(techRequirementLabel(state, 'jaguarArt')).toBe('需出现过美洲豹事件')
    state.buildings.monument = 0
    expect(techRequirementLabel(state, 'monumentTransport')).toBe('需要巨石头像进度 ≥ 3 或已建成')
  })
})
