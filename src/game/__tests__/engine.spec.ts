import { describe, expect, it } from 'vitest'
import type { FavorEventId, GameState, Labor, MainNodeId } from '../types'
import {
  buyTech,
  canBuyTech,
  canStartBuild,
  cancelBuild,
  chooseEvent,
  chooseMonument,
  deferCurrentEvent,
  enterMaya,
  getEventChoices,
  previewTurn,
  queueScheduledEvents,
  queueSlotsUsed,
  reopenDeferredEvent,
  selectNextEvent,
  settleTurn,
  startBuild,
} from '../engine'
import { BUILDINGS, isSanLorenzoBuilt } from '../buildings'
import { CIVILIZATION_TARGET } from '../constants'
import { computeProduction, resourceCaps } from '../formulas'
import { createInitialState } from '../initialState'

function labor(partial: Partial<Labor>): Labor {
  return { farm: 0, gather: 0, workshop: 0, build: 0, priest: 0, ...partial }
}

function clearEvents(state: GameState): GameState {
  return {
    ...state,
    currentEvent: null,
    pendingEvents: [],
  }
}

function completeSanLorenzo(state: GameState): GameState {
  return {
    ...state,
    buildings: {
      ...state.buildings,
      sanLorenzoTerrace: 1,
      sanLorenzoDrainage: 1,
      sanLorenzoHearth: 1,
    },
  }
}

const quietRecent: FavorEventId[] = ['N1', 'N2', 'N3', 'N5', 'N6', 'N7', 'N8']

const completedMainChain: MainNodeId[] = [
  'settlement',
  'sanLorenzo',
  'surplus',
  'jaguarArt',
  'termination',
  'laVenta',
  'theater',
  'firstDate',
]

function quietState(state: GameState): GameState {
  return {
    ...state,
    favor: 60,
    tempEffects: {
      ...state.tempEffects,
      productionModifier: null,
      laborPenalty: null,
      disasterLossBonus: null,
    },
    favorEvents: {
      ...state.favorEvents,
      recentIds: quietRecent,
      lastKind: null,
      badStreak: 0,
      premonitionTurns: 0,
    },
  }
}

function quietRng(): () => number {
  let index = 0
  return () => (index++ === 0 ? 0.7 : 0)
}

function settleQuiet(state: GameState) {
  return settleTurn(clearEvents(quietState(state)), quietRng())
}

describe('build queue', () => {
  it('starts, progresses and completes housing', () => {
    let state = createInitialState()
    state = {
      ...state,
      labor: labor({ farm: 4, gather: 2, workshop: 2, build: 3 }),
      resources: { ...state.resources, materials: 8, tools: 2 },
    }
    state = startBuild(state, 'housing')
    expect(state.queue).toHaveLength(1)
    expect(state.resources.materials).toBe(2)

    const { state: after, report } = settleQuiet(state)
    expect(after.buildings.housing).toBe(1)
    expect(after.housing).toBe(15)
    expect(after.queue).toHaveLength(0)
    expect(report.notes).not.toContain(`${BUILDINGS.housing.name} 完成。`)
  })

  it('allows repeatable buildings without a hard cap and raises their cost', () => {
    const state = createInitialState()
    state.resources = { corn: 50, materials: 40, tools: 10, knowledge: 40 }
    state.buildings = { ...state.buildings, housing: 6 }
    expect(canStartBuild(state, 'housing').ok).toBe(true)
    const started = startBuild(state, 'housing')
    expect(started.resources.materials).toBe(40 - (6 + 2 * 6))
    expect(
      canStartBuild(
        {
          ...state,
          resources: { ...state.resources, materials: 100 },
          buildings: { ...state.buildings, housing: 20 },
        },
        'housing',
      ).ok,
    ).toBe(true)
  })

  it('still limits unique buildings to one', () => {
    const state = createInitialState()
    state.resources = { corn: 50, materials: 40, tools: 10, knowledge: 40 }
    state.buildings = { ...state.buildings, sanLorenzoTerrace: 1 }
    expect(canStartBuild(state, 'sanLorenzoTerrace').ok).toBe(false)
    expect(canStartBuild(state, 'sanLorenzoTerrace').reason).toContain('最高等级')
  })

  it('locks the next San Lorenzo stage until the previous one is complete', () => {
    const state = createInitialState()
    state.resources = { corn: 50, materials: 40, tools: 10, knowledge: 40 }
    state.mainChain = { ...state.mainChain, completed: ['settlement'] }
    expect(canStartBuild(state, 'sanLorenzoDrainage').ok).toBe(false)
    expect(canStartBuild(state, 'sanLorenzoDrainage').reason).toContain('台地平整')
    const terrace = startBuild(state, 'sanLorenzoTerrace')
    expect(canStartBuild(terrace, 'sanLorenzoDrainage').ok).toBe(false)
    const afterTerrace = {
      ...terrace,
      buildings: { ...terrace.buildings, sanLorenzoTerrace: 1 },
    }
    expect(canStartBuild(afterTerrace, 'sanLorenzoDrainage').ok).toBe(true)
  })

  it('blocks every San Lorenzo stage until the corresponding task prerequisites are met', () => {
    const state = createInitialState()
    state.resources = { corn: 50, materials: 40, tools: 10, knowledge: 40 }

    expect(canStartBuild(state, 'sanLorenzoTerrace').ok).toBe(false)
    expect(canStartBuild(state, 'sanLorenzoTerrace').reason).toContain('最初的文明')

    const progressed = {
      ...state,
      buildings: {
        ...state.buildings,
        sanLorenzoTerrace: 1,
        sanLorenzoDrainage: 1,
      },
    }
    expect(canStartBuild(progressed, 'sanLorenzoDrainage').ok).toBe(false)
    expect(canStartBuild(progressed, 'sanLorenzoHearth').ok).toBe(false)

    const settled = {
      ...state,
      mainChain: { ...state.mainChain, completed: ['settlement'] as MainNodeId[] },
    }
    expect(canStartBuild(settled, 'sanLorenzoTerrace').ok).toBe(true)
  })

  it('blocks the monument until the corresponding task prerequisites are met', () => {
    const state = createInitialState()
    state.resources = { corn: 50, materials: 40, tools: 10, knowledge: 40 }
    state.mainChain = {
      ...state.mainChain,
      completed: ['settlement', 'sanLorenzo'],
    }

    expect(canStartBuild(state, 'monument').ok).toBe(false)
    expect(canStartBuild(state, 'monument').reason).toContain('林中之眼')

    const withJaguarArt = {
      ...state,
      mainChain: {
        ...state.mainChain,
        completed: [...state.mainChain.completed, 'jaguarArt' as const],
      },
    }
    expect(canStartBuild(withJaguarArt, 'monument').ok).toBe(true)
  })

  it('activates the altar when the final San Lorenzo stage completes', () => {
    const state = clearEvents({
      ...createInitialState(),
      turn: 4,
      buildings: {
        ...createInitialState().buildings,
        sanLorenzoTerrace: 1,
        sanLorenzoDrainage: 1,
      },
      labor: labor({ build: 2 }),
      queue: [
        {
          uid: 'hearth',
          id: 'sanLorenzoHearth',
          level: 1,
          progress: 1,
          work: 1,
        },
      ],
    })
    const { state: next } = settleTurn(state, () => 0.99)
    expect(next.buildings.sanLorenzoHearth).toBe(1)
    expect(isSanLorenzoBuilt(next.buildings)).toBe(true)
  })

  it('cancels a queued build and refunds its full paid cost', () => {
    const initial = createInitialState()
    initial.resources.materials = 20
    initial.resources.tools = 5
    const started = startBuild(initial, 'farmland')
    const order = started.queue[0]!
    const withProgress = {
      ...started,
      queue: [{ ...order, progress: 1, work: 1 }],
    }

    const cancelled = cancelBuild(withProgress, order.uid)

    expect(cancelled.queue).toHaveLength(0)
    expect(cancelled.resources).toEqual(initial.resources)
    expect(cancelled.knowledgeEarned).toBe(initial.knowledgeEarned)
  })

  it('cancels any queue position and ignores unknown or ended states', () => {
    let state = createInitialState()
    state.resources.materials = 20
    state.resources.tools = 5
    state = startBuild(state, 'housing')
    state = startBuild(state, 'gathering')
    const second = state.queue[1]!

    const cancelled = cancelBuild(state, second.uid)
    expect(cancelled.queue.map((order) => order.id)).toEqual(['housing'])
    expect(cancelBuild(cancelled, 'missing')).toBe(cancelled)

    const ended = { ...cancelled, status: 'eraEnd' as const }
    expect(cancelBuild(ended, cancelled.queue[0]!.uid)).toBe(ended)
  })

  it('caps refunds at current resource limits', () => {
    const initial = createInitialState()
    initial.resources.materials = 20
    initial.resources.tools = 5
    const started = startBuild(initial, 'housing')
    const order = started.queue[0]!
    const nearlyFull = {
      ...started,
      resources: { ...started.resources, materials: 40 },
    }

    const cancelled = cancelBuild(nearlyFull, order.uid)

    expect(cancelled.resources.materials).toBe(40)
    expect(cancelled.queue).toHaveLength(0)
  })

  it('keeps build queue capacity at 3 from turn 4', () => {
    let state = createInitialState()
    state.resources = { corn: 50, materials: 40, tools: 10, knowledge: 40 }
    state.mainChain = { ...state.mainChain, completed: ['settlement'] }
    state = startBuild(state, 'housing')
    state = startBuild(state, 'gathering')
    expect(canStartBuild({ ...state, turn: 4 }, 'sanLorenzoTerrace').ok).toBe(true)
    state = startBuild({ ...state, turn: 4 }, 'sanLorenzoTerrace')
    expect(queueSlotsUsed(state.queue)).toBe(3)
    expect(canStartBuild({ ...state, turn: 4 }, 'farmland').ok).toBe(false)
    expect(canStartBuild({ ...state, turn: 4 }, 'farmland').reason).toContain('队列空间')
  })

  it('keeps the pottery kiln locked until pottery is researched', () => {
    const state = createInitialState()
    expect(canStartBuild(state, 'kiln').ok).toBe(false)
    const withTech: GameState = { ...state, techs: [...state.techs, 'pottery'] }
    expect(canStartBuild(withTech, 'kiln').ok).toBe(false)
    expect(canStartBuild({ ...withTech, potteryUse: 'storage' }, 'kiln').ok).toBe(true)
  })

  it('does not count the kiln toward the corn cap', () => {
    const state = createInitialState()
    state.techs = ['cornDomestication']
    state.potteryUse = 'storage'
    state.buildings.kiln = 4
    expect(resourceCaps(state).corn).toBe(65)
  })

  it('rejects monument when resources are missing', () => {
    const state = createInitialState()
    expect(canStartBuild(state, 'monument').ok).toBe(false)
  })

  it('applies monument material and tool discounts', () => {
    const state = createInitialState()
    state.techs = ['rubber', 'monumentTransport']
    state.mainChain.completed = ['sanLorenzo', 'jaguarArt']
    state.resources = { corn: 8, materials: 9, tools: 3, knowledge: 5 }
    expect(canStartBuild(state, 'monument').ok).toBe(true)
    state.resources.tools = 2
    expect(canStartBuild(state, 'monument').ok).toBe(false)
  })

  it('chooses a monument route and clears the pending flag', () => {
    const state = { ...createInitialState(), pendingMonument: true }
    const next = chooseMonument(state, 'trophy')
    expect(next.monumentRoute).toBe('trophy')
    expect(next.pendingMonument).toBe(false)
  })
})

describe('tech track', () => {
  it('unlocks pottery without giving favor', () => {
    const state = createInitialState()
    state.resources.knowledge = 40
    expect(canBuyTech(state, 'pottery').ok).toBe(true)
    const next = buyTech(state, 'pottery')
    expect(next.techs).toContain('pottery')
    expect(next.favor).toBe(60)
    expect(next.resources.knowledge).toBe(38)
    expect(next.pendingEvents.some((event) => event.id === 'pottery')).toBe(true)
  })

  it('locks rule nodes behind operation prerequisites', () => {
    let state = createInitialState()
    state.resources.knowledge = 40
    state = completeSanLorenzo(state)
    state.favor = 60
    expect(canBuyTech(state, 'calendarSeed').ok).toBe(true)
    expect(canBuyTech(state, 'jaguarArt').ok).toBe(false)
    state.flags.jaguarSeen = true
    expect(canBuyTech(state, 'jaguarArt').ok).toBe(true)
    expect(canBuyTech(state, 'monumentTransport').ok).toBe(false)
    state.queue = [{ uid: 'monument', id: 'monument', level: 1, progress: 3, work: 0 }]
    expect(canBuyTech(state, 'monumentTransport').ok).toBe(true)
  })

  it('grants corn and rubber purchase bonuses', () => {
    let state = createInitialState()
    state.resources.knowledge = 40
    const cornBefore = state.resources.corn
    state = buyTech(state, 'cornDomestication')
    expect(state.resources.corn).toBe(cornBefore + 3)

    const rubberState = createInitialState()
    rubberState.resources.knowledge = 40
    const toolsBefore = rubberState.resources.tools
    const next = buyTech(rubberState, 'rubber')
    expect(next.techs).toContain('rubber')
    expect(next.resources.tools).toBe(toolsBefore + 3)
    expect(next.pendingEvents.map((event) => event.id)).toEqual(['rubber'])

    const fullTools = { ...rubberState, resources: { ...rubberState.resources, tools: 9 } }
    expect(buyTech(fullTools, 'rubber').resources.tools).toBe(10)
  })

  it('advances or refunds the monument for transport tech', () => {
    let state = createInitialState()
    state.resources.knowledge = 40
    state.queue = [{ uid: 'monument', id: 'monument', level: 1, progress: 3, work: 0 }]
    state = buyTech(state, 'monumentTransport')
    expect(state.queue[0]?.progress).toBe(4)

    let built = createInitialState()
    built.resources.knowledge = 40
    built.buildings.monument = 1
    built.resources.materials = 20
    built.resources.tools = 2
    built = buyTech(built, 'monumentTransport')
    expect(built.resources.materials).toBe(22)
    expect(built.resources.tools).toBe(3)
  })

  it('records the knowledge-first challenge before buying calendarSeed', () => {
    let state = createInitialState()
    state.resources.knowledge = 40
    state.knowledgeEarned = 10
    state = completeSanLorenzo(state)
    state.favor = 60
    state = buyTech(state, 'calendarSeed')
    expect(state.challenges).toContain('knowledgeFirst')
  })
})

describe('events', () => {
  it('applies opening effects once', () => {
    let state = createInitialState()
    const beforeCorn = state.resources.corn
    const beforeMaterials = state.resources.materials
    state = chooseEvent(state, 0)
    expect(state.currentEvent).toBeNull()
    expect(state.resources.corn).toBe(beforeCorn + 5)
    expect(state.resources.materials).toBe(beforeMaterials - 2)
    expect(state.eventLog[0]?.eventId).toBe('arrival')
    const again = chooseEvent(state, 1)
    expect(again).toBe(state)
  })

  it('applies the corn domestication side event outcomes', () => {
    const base = createInitialState()
    const eventState: GameState = {
      ...base,
      currentEvent: { id: 'cornDomestication', kind: 'tech', trigger: '测试' },
      techs: ['cornDomestication'],
    }

    const focused = chooseEvent(eventState, 0)
    expect(focused.flags.cornDomesticationSpecialized).toBe(true)
    expect(focused.favor).toBe(58)
    const noTech = computeProduction(base).corn
    const withFocus = computeProduction(focused).corn
    expect(withFocus).toBeCloseTo(noTech * 1.2, 2)

    const diverse = chooseEvent(eventState, 1)
    expect(diverse.resources.corn).toBe(base.resources.corn + 5)
    expect(diverse.resources.knowledge).toBe(base.resources.knowledge + 1)
    expect(diverse.favor).toBe(62)
  })

  it('applies rubber side event engineering outcomes', () => {
    const base = createInitialState()
    const queued: GameState = {
      ...base,
      currentEvent: { id: 'rubber', kind: 'tech', trigger: '测试' },
      queue: [{ uid: 'housing', id: 'housing', level: 1, progress: 0, work: 0 }],
    }
    const engineered = chooseEvent(queued, 1)
    expect(engineered.resources.materials).toBe(base.resources.materials + 2)
    expect(engineered.queue[0]?.progress).toBe(1)

    const empty = chooseEvent(
      { ...base, currentEvent: { id: 'rubber', kind: 'tech', trigger: '测试' } },
      1,
    )
    expect(empty.resources.materials).toBe(base.resources.materials + 3)
  })

  it('applies jaguar and calendar side event outcomes', () => {
    const base = createInitialState()
    const jaguar = chooseEvent(
      { ...base, currentEvent: { id: 'jaguarTotem', kind: 'tech', trigger: '测试' } },
      1,
    )
    expect(jaguar.resources.knowledge).toBe(base.resources.knowledge + 2)
    expect(jaguar.resources.tools).toBe(base.resources.tools + 1)

    const calendar = chooseEvent(
      { ...base, currentEvent: { id: 'calendarOmen', kind: 'tech', trigger: '测试' } },
      1,
    )
    expect(calendar.favor).toBe(64)
  })

  it('sets pottery use without building a kiln', () => {
    const base = createInitialState()
    const pottery: GameState = {
      ...base,
      currentEvent: { id: 'pottery', kind: 'tech', trigger: '测试' },
    }
    expect(getEventChoices(pottery)).toHaveLength(2)
    const storage = chooseEvent(pottery, 0)
    expect(storage.potteryUse).toBe('storage')
    expect(storage.queue).toHaveLength(0)
    expect(storage.favor).toBe(60)

    const tools = chooseEvent(pottery, 1)
    expect(tools.potteryUse).toBe('tools')
    expect(tools.favor).toBe(62)
  })

  it('applies the priest mural side effects', () => {
    const base = createInitialState()
    const mural: GameState = {
      ...base,
      currentEvent: { id: 'priestMural', kind: 'build', trigger: '测试' },
    }
    expect(getEventChoices(mural)).toHaveLength(2)
    const honored = chooseEvent(mural, 1)
    expect(honored.favor).toBe(64)
  })

  it('defers a deferrable event into the current turn without resolving it', () => {
    let state = createInitialState()
    state = {
      ...state,
      currentEvent: { id: 'cornDomestication', kind: 'tech', trigger: '测试' },
      pendingEvents: [],
    }
    state = deferCurrentEvent(state)
    expect(state.currentEvent).toBeNull()
    expect(state.pendingEvents[0]).toMatchObject({
      id: 'cornDomestication',
      deferred: true,
      deferredAtTurn: state.turn,
    })
    expect(state.eventLog).toHaveLength(0)
    expect(state.resolvedEvents).not.toContain('cornDomestication')
  })

  it('does not defer events marked as non-deferrable', () => {
    const state = createInitialState()
    expect(deferCurrentEvent(state)).toBe(state)
  })

  it('reopens a deferred event within the same turn', () => {
    let state = createInitialState()
    state = {
      ...state,
      currentEvent: { id: 'pottery', kind: 'tech', trigger: '测试' },
      pendingEvents: [],
    }
    state = deferCurrentEvent(state)
    state = reopenDeferredEvent(state, 'pottery')
    expect(state.currentEvent?.id).toBe('pottery')
    expect(state.pendingEvents.some((event) => event.id === 'pottery')).toBe(false)
  })

  it('resolves settlement with a single witness choice even when the trigger is unmet', () => {
    let state = createInitialState()
    state = {
      ...state,
      turn: 3,
      population: 10,
      currentEvent: { id: 'settlement', kind: 'main', trigger: '测试' },
      resources: { corn: 0, materials: 0, tools: 0, knowledge: 0 },
    }
    expect(getEventChoices(state)).toHaveLength(1)
    state = chooseEvent(state, 0)
    expect(state.mainChain.completed).toContain('settlement')
    expect(state.civilization).toBe(2)
    expect(state.buildings.housing).toBe(0)
  })

  it('resolves surplus with a single confirm choice', () => {
    let state = createInitialState()
    state = {
      ...state,
      turn: 6,
      currentEvent: { id: 'surplus', kind: 'main', trigger: '测试' },
      resources: { corn: 10, materials: 10, tools: 2, knowledge: 0 },
    }
    expect(getEventChoices(state)).toHaveLength(1)
    state = chooseEvent(state, 0)
    expect(state.mainChain.completed).toContain('surplus')
    expect(state.resources.materials).toBe(10)
  })

  it('resolves node3 with fixed rewards and no defer', () => {
    let state = createInitialState()
    state = completeSanLorenzo({
      ...state,
      turn: 5,
      favor: 40,
      currentEvent: { id: 'sanLorenzo', kind: 'main', trigger: '测试' },
      mainChain: { ...state.mainChain, step: 1, completed: ['settlement'] },
      resources: { corn: 0, materials: 0, tools: 0, knowledge: 0 },
    })
    expect(getEventChoices(state)).toHaveLength(1)
    expect(deferCurrentEvent(state)).toBe(state)
    state = chooseEvent(state, 0)
    expect(state.mainChain.completed).toContain('sanLorenzo')
    expect(state.mainChain.choices.sanLorenzo).toBeUndefined()
    expect(state.civilization).toBe(5)
    expect(state.favor).toBe(43)
    expect(state.resources.tools).toBe(1)
  })

  it('refunds a built monument and discounts a future one after node3', () => {
    let state = createInitialState()
    state = completeSanLorenzo({
      ...state,
      favor: 40,
      currentEvent: { id: 'sanLorenzo', kind: 'main', trigger: '测试' },
      buildings: { ...state.buildings, monument: 1 },
      mainChain: { ...state.mainChain, step: 1, completed: ['settlement'] },
      resources: { corn: 0, materials: 5, tools: 0, knowledge: 0 },
    })
    state = chooseEvent(state, 0)
    expect(state.resources.materials).toBe(6)

    const future: GameState = {
      ...createInitialState(),
      mainChain: { ...state.mainChain, completed: ['settlement', 'sanLorenzo', 'jaguarArt'] },
      resources: { corn: 10, materials: 20, tools: 5, knowledge: 5 },
    }
    expect(canStartBuild(future, 'monument').ok).toBe(true)
    const built = startBuild(future, 'monument')
    expect(built.resources).toEqual({ corn: 2, materials: 5, tools: 1, knowledge: 0 })
  })

  it('applies node4 B as a node5A repair discount', () => {
    let state = createInitialState()
    state = {
      ...state,
      favor: 40,
      currentEvent: { id: 'termination', kind: 'main', trigger: '测试' },
      resources: { corn: 5, materials: 2, tools: 2, knowledge: 0 },
      buildings: { ...state.buildings, monument: 1 },
      mainChain: {
        ...state.mainChain,
        step: 4,
        completed: ['settlement', 'sanLorenzo', 'surplus', 'jaguarArt'],
        choices: { jaguarArt: 'B' },
      },
    }
    state = chooseEvent(state, 0)
    expect(state.mainChain.completed).toContain('termination')
    expect(state.resources.materials).toBe(0)
    expect(state.flags.monumentRouteDisabled).toBe(false)
    expect(state.favorEvents.premonitionTurns).toBe(1)
  })

  it('applies node4 C as a node6A materials discount', () => {
    let state = createInitialState()
    state = {
      ...state,
      favor: 50,
      currentEvent: { id: 'laVenta', kind: 'milestone', trigger: '测试' },
      resources: { corn: 3, materials: 3, tools: 1, knowledge: 0 },
      mainChain: {
        ...state.mainChain,
        step: 5,
        completed: ['settlement', 'sanLorenzo', 'surplus', 'jaguarArt', 'termination'],
        choices: { jaguarArt: 'C' },
      },
    }
    state = chooseEvent(state, 0)
    expect(state.resources.materials).toBe(0)
    expect(state.mainChain.completed).toContain('laVenta')
    expect(state.flags.monumentEmpowered).toBe(true)
    expect(state.civilization).toBe(7)
  })

  it('turns node6A into build progress when the monument route is disabled', () => {
    let state = createInitialState()
    state = {
      ...state,
      favor: 60,
      currentEvent: { id: 'laVenta', kind: 'milestone', trigger: '测试' },
      resources: { corn: 3, materials: 4, tools: 1, knowledge: 0 },
      flags: { ...state.flags, monumentRouteDisabled: true },
      queue: [{ uid: '1', id: 'housing', level: 1, progress: 0, work: 0 }],
      mainChain: {
        ...state.mainChain,
        step: 5,
        completed: ['settlement', 'sanLorenzo', 'surplus', 'jaguarArt', 'termination'],
      },
    }
    state = chooseEvent(state, 0)
    expect(state.flags.monumentEmpowered).toBe(false)
    expect(state.queue[0]?.progress).toBe(3)
  })

  it('applies node7A ritual efficiency for three settlements', () => {
    let state = createInitialState()
    state = {
      ...state,
      favor: 50,
      currentEvent: { id: 'theater', kind: 'main', trigger: '测试' },
      resources: { corn: 3, materials: 6, tools: 1, knowledge: 0 },
      mainChain: {
        ...state.mainChain,
        step: 6,
        completed: ['settlement', 'sanLorenzo', 'surplus', 'jaguarArt', 'termination', 'laVenta'],
      },
    }
    state = chooseEvent(state, 0)
    expect(state.favor).toBe(58)
    expect(state.tempEffects.ritualEfficiency).toEqual({ amount: 0.1, turnsLeft: 3 })
    expect(state.mainChain.completed).toContain('theater')
  })

  it('awards laVenta points from completion quality without ending the chain', () => {
    const base = createInitialState()
    const lowFavor: GameState = {
      ...base,
      turn: 14,
      favor: 50,
      currentEvent: { id: 'laVenta', kind: 'milestone', trigger: '条件达成' },
      mainChain: {
        ...base.mainChain,
        step: 5,
        completed: ['settlement', 'sanLorenzo', 'surplus', 'jaguarArt', 'termination'],
      },
      resources: { corn: 0, materials: 0, tools: 0, knowledge: 0 },
    }
    const next = chooseEvent(lowFavor, 1)
    expect(next.civilization).toBe(9)
    expect(next.mainChain.completed).toContain('laVenta')
    expect(next.mainChain.quality).toBeCloseTo(0.85, 5)
    expect(next.mainChain.completedAtTurn).toBeNull()
  })

  it('ends the chain and awards reserve depth at firstDate', () => {
    const base = createInitialState()
    const state: GameState = {
      ...base,
      turn: 15,
      favor: 60,
      currentEvent: { id: 'firstDate', kind: 'milestone', trigger: '条件达成' },
      mainChain: {
        ...base.mainChain,
        step: 7,
        completed: [
          'settlement',
          'sanLorenzo',
          'surplus',
          'jaguarArt',
          'termination',
          'laVenta',
          'theater',
        ],
      },
      resources: { corn: 20, materials: 15, tools: 2, knowledge: 0 },
    }
    const next = chooseEvent(state, 2)
    expect(next.civilization).toBe(4)
    expect(next.mainChain.completed).toContain('firstDate')
    expect(next.mainChain.completedAtTurn).toBe(15)
    expect(next.mainChain.completionResources).toEqual({ corn: 20, materials: 15 })
    expect(next.challenges).toContain('reserveDepth')
    expect(next.challengePointsAwarded).toBe(true)
  })

  it('applies laVenta choice C penalty only when entering Maya', () => {
    let state = createInitialState()
    state = {
      ...state,
      turn: 14,
      civilization: 30,
      favor: 60,
      currentEvent: { id: 'laVenta', kind: 'milestone', trigger: '条件达成' },
      mainChain: {
        ...state.mainChain,
        step: 5,
        completed: ['settlement', 'sanLorenzo', 'surplus', 'jaguarArt', 'termination'],
      },
      disastersFaced: 1,
      resources: { corn: 0, materials: 0, tools: 0, knowledge: 0 },
    }
    state = chooseEvent(state, 2)
    expect(state.flags.laVentaPenalty).toBe(true)
    expect(state.flags.laVentaPenaltyApplied).toBe(false)
    expect(state.civilization).toBe(40)
    const ready: GameState = {
      ...state,
      mainChain: {
        ...state.mainChain,
        step: 8,
        completed: [...state.mainChain.completed, 'theater', 'firstDate'],
      },
    }
    const entered = enterMaya(ready)
    expect(entered.status).toBe('eraEnd')
    expect(entered.flags.laVentaPenaltyApplied).toBe(true)
    expect(entered.civilization).toBe(37)
  })
})

describe('preview', () => {
  it('flags invalid labor allocation over the cap', () => {
    const state = createInitialState()
    state.labor = labor({ farm: 12 })
    expect(previewTurn(state).laborValid).toBe(false)
  })

  it('reports projected net values, trend and E forecast', () => {
    const state = createInitialState()
    state.resources.tools = 2
    const preview = previewTurn(state)
    expect(preview.foodNet).toBeCloseTo(2.24, 2)
    expect(preview.materialsNet).toBeCloseTo(1.744, 3)
    expect(preview.toolsNet).toBeCloseTo(0, 3)
    expect(preview.ritualForecast).toHaveLength(2)
    expect(preview.favorTrend).toBe('down')
    expect(preview.favorBand).toBe('safe')
  })
})

describe('event scheduling', () => {
  it('applies node5 C as a pending premonition', () => {
    const state = createInitialState()
    state.favor = 50
    state.buildings.monument = 1
    state.currentEvent = { id: 'termination', kind: 'main', trigger: '条件达成' }
    state.mainChain = {
      ...state.mainChain,
      step: 4,
      completed: ['settlement', 'sanLorenzo', 'surplus', 'jaguarArt'],
    }
    const next = chooseEvent(state, 2)
    expect(next.favor).toBe(45)
    expect(next.flags.monumentRouteDisabled).toBe(true)
    expect(next.favorEvents.premonitionTurns).toBe(1)
  })

  it('uses earliest turn as a lower bound and has no fallback', () => {
    const state = createInitialState()
    const ready = {
      ...state,
      currentEvent: null,
      pendingEvents: [],
      population: 12,
      buildings: { ...state.buildings, housing: 1 },
      turn: 2,
    }
    expect(queueScheduledEvents(ready).currentEvent).toBeNull()
    const next = queueScheduledEvents({ ...ready, turn: 3 })
    expect(next.currentEvent?.id).toBe('settlement')
    expect(next.currentEvent?.trigger).toBe('条件达成')

    const unmet = queueScheduledEvents({
      ...state,
      currentEvent: null,
      pendingEvents: [],
      turn: 10,
    })
    expect(unmet.currentEvent?.id).not.toBe('settlement')
  })

  it('queues all parallel main nodes in the same turn', () => {
    const state = createInitialState()
    const ready: GameState = {
      ...state,
      turn: 9,
      currentEvent: null,
      pendingEvents: [],
      population: 12,
      buildings: {
        ...state.buildings,
        housing: 1,
        sanLorenzoTerrace: 1,
        sanLorenzoDrainage: 1,
        sanLorenzoHearth: 1,
      },
      resources: { ...state.resources, corn: 25, knowledge: 8 },
      flags: { ...state.flags, noFoodShortageStreak: 2 },
      mainChain: { ...state.mainChain, step: 1, completed: ['settlement'] },
    }
    const next = queueScheduledEvents(ready)
    expect(next.currentEvent?.id).toBe('surplus')
    expect(next.pendingEvents.map((event) => event.id)).toEqual(['sanLorenzo', 'jaguarArt'])
  })

  it('does not schedule a main node before its prerequisite', () => {
    const state = createInitialState()
    const ready: GameState = {
      ...state,
      turn: 9,
      currentEvent: null,
      pendingEvents: [],
      population: 12,
      buildings: { ...state.buildings, housing: 1, monument: 1 },
      mainChain: { ...state.mainChain, step: 1, completed: ['settlement'] },
    }
    const next = queueScheduledEvents(ready)
    expect(next.currentEvent?.id).not.toBe('termination')
    expect(next.pendingEvents.some((event) => event.id === 'termination')).toBe(false)
  })

  it('lets a branch complete out of canonical order but still gates laVenta', () => {
    const state = createInitialState()
    const base: GameState = {
      ...state,
      turn: 10,
      favor: 50,
      currentEvent: null,
      pendingEvents: [],
      mainChain: {
        ...state.mainChain,
        step: 3,
        completed: ['settlement', 'jaguarArt', 'termination'],
      },
    }
    const blocked = queueScheduledEvents(base)
    expect(blocked.pendingEvents.some((event) => event.id === 'laVenta')).toBe(false)

    const unlocked = queueScheduledEvents({
      ...base,
      mainChain: {
        ...base.mainChain,
        step: 4,
        completed: [...base.mainChain.completed, 'sanLorenzo'],
      },
    })
    expect(unlocked.currentEvent?.id).toBe('laVenta')
  })

  it('requires calendarSeed before scheduling firstDate', () => {
    const state = createInitialState()
    const ready: GameState = {
      ...state,
      turn: 14,
      currentEvent: null,
      pendingEvents: [],
      mainChain: {
        ...state.mainChain,
        step: 7,
        completed: [
          'settlement',
          'sanLorenzo',
          'surplus',
          'jaguarArt',
          'termination',
          'laVenta',
          'theater',
        ],
      },
    }
    expect(queueScheduledEvents(ready).currentEvent).toBeNull()
    const withCalendar: GameState = { ...ready, techs: ['calendarSeed'] }
    expect(queueScheduledEvents(withCalendar).currentEvent?.id).toBe('firstDate')
  })

  it('logs Maya writing without blocking the event slot', () => {
    const state = createInitialState()
    const next = queueScheduledEvents({
      ...state,
      currentEvent: null,
      pendingEvents: [],
      turn: 9,
      civilization: 25,
      mainChain: {
        ...state.mainChain,
        step: 5,
        completed: completedMainChain,
      },
    })
    expect(next.currentEvent).toBeNull()
    expect(next.eventLog.some((entry) => entry.eventId === 'mayaWriting')).toBe(true)
    expect(next.flags.mayaWritingShown).toBe(true)
  })

  it('queues the Maya gate once the main line and target are complete', () => {
    const state = createInitialState()
    const next = queueScheduledEvents({
      ...state,
      currentEvent: null,
      pendingEvents: [],
      civilization: 30,
      mainChain: {
        ...state.mainChain,
        step: 5,
        completed: completedMainChain,
      },
    })
    expect(next.currentEvent?.id).toBe('mayaGate')
  })

  it('chains multiple decision events in the same turn', () => {
    let state = createInitialState()
    state = {
      ...state,
      currentEvent: { id: 'cornDomestication', kind: 'tech', trigger: '测试' },
      pendingEvents: [
        { id: 'pottery', kind: 'tech', trigger: '测试' },
        { id: 'priestMural', kind: 'build', trigger: '测试' },
      ],
    }
    state = chooseEvent(state, 0)
    expect(state.currentEvent?.id).toBe('priestMural')
    state = chooseEvent(state, 0)
    expect(state.currentEvent?.id).toBe('pottery')
  })

  it('blocks settlement while a deferred event is unresolved', () => {
    let state = createInitialState()
    state = {
      ...state,
      currentEvent: { id: 'pottery', kind: 'tech', trigger: '测试' },
      pendingEvents: [],
    }
    state = deferCurrentEvent(state)
    expect(selectNextEvent(state).currentEvent).toBeNull()
    expect(() => settleTurn(state)).toThrow('请先处理待决事件')
  })
})

describe('structural upgrades and challenges', () => {
  it('awards the population chain once', () => {
    const state = createInitialState()
    const { state: next, report } = settleQuiet({
      ...state,
      population: 12,
      buildings: { ...state.buildings, housing: 1 },
    })
    expect(report.structuralUpgrades.some((entry) => entry.label === '人口链打通')).toBe(true)
    expect(next.structuralUpgrades).toContain('populationChain')
    expect(next.civilization).toBeGreaterThanOrEqual(3)
    expect(report.notes.some((note) => note.startsWith('结构升级'))).toBe(false)
  })

  it('tracks the high-E sacrifice challenge when an omen has occurred', () => {
    const state = createInitialState()
    const { state: next, report } = settleQuiet({
      ...state,
      turn: 3,
      favor: 60,
      omenCount: 1,
      sacrificeRatio: 0.5,
    })
    expect(next.challenges).toContain('highSacrifice')
    expect(report.notes).toContain('完成高 E 献祭挑战，将在主线完成时结算。')
  })

  it('tracks high-E sacrifice at low favor when an omen is present', () => {
    const state = createInitialState()
    const { state: next } = settleTurn(
      clearEvents({
        ...state,
        turn: 3,
        favor: 20,
        omenCount: 1,
        sacrificeRatio: 0.5,
      }),
      () => 0.9,
    )
    expect(next.challenges).toContain('highSacrifice')
  })

  it('does not award challenge points at laVenta completion', () => {
    let state = createInitialState()
    state = {
      ...state,
      turn: 10,
      favor: 60,
      challenges: ['highSacrifice', 'knowledgeFirst'],
      currentEvent: { id: 'laVenta', kind: 'milestone', trigger: '条件达成' },
      mainChain: {
        ...state.mainChain,
        step: 5,
        completed: ['settlement', 'sanLorenzo', 'surplus', 'jaguarArt', 'termination'],
      },
      resources: { corn: 20, materials: 15, tools: 2, knowledge: 0 },
    }
    state = chooseEvent(state, 1)
    expect(state.civilization).toBe(10)
    expect(state.challenges).not.toContain('reserveDepth')
    expect(state.challengePointsAwarded).toBe(false)
  })
})

describe('turn report notes', () => {
  it('omits shortages that are already shown as alerts', () => {
    const state = createInitialState()
    const { report } = settleQuiet({
      ...state,
      population: 100,
      housing: 100,
      labor: labor({}),
      resources: { ...state.resources, corn: 0, tools: 0 },
    })
    expect(report.foodShortage).toBe(true)
    expect(report.toolShortage).toBe(true)
    expect(report.notes).not.toContain('食物不足：人口停止增长。')
    expect(report.notes).not.toContain('工具维护不足：本回合工具效率为 0。')
  })

  it('keeps notes that have no structured equivalent', () => {
    const state = createInitialState()
    const { report } = settleQuiet({
      ...state,
      tempEffects: { ...state.tempEffects, queueStallTurns: 1 },
    })
    expect(report.notes).toContain('洪水后的工地尚未恢复，建造队列本回合空转。')
  })
})

describe('favor events and era end', () => {
  it('records one lightweight favor event per settled turn', () => {
    const state = createInitialState()
    const { state: next, report } = settleQuiet(state)
    expect(report.favorEvent?.eventId).toBe('N1')
    expect(next.favorEvents.log).toHaveLength(1)
    expect(next.favorEvents.lastKind).toBe('neutral')
  })

  it('stores every settlement report on the game state', () => {
    const first = settleQuiet(createInitialState())
    expect(first.state.turnReports).toEqual([first.report])
    const second = settleQuiet(first.state)
    expect(second.state.turnReports).toHaveLength(2)
    expect(second.state.turnReports[1]).toEqual(second.report)
  })

  it('applies a forced disaster through the favor event channel', () => {
    const rng = () => 0
    const state = createInitialState()
    const ready: GameState = {
      ...state,
      civilization: 10,
      favor: 20,
      currentEvent: null,
      pendingEvents: [],
      favorEvents: { ...state.favorEvents, premonitionTurns: 1 },
    }
    const { state: next, report } = settleTurn(ready, rng)
    expect(report.favorEvent?.kind).toBe('disaster')
    expect(report.favorEvent?.eventId).toBe('D1')
    expect(next.disastersFaced).toBe(1)
    expect(next.civilization).toBe(2)
    expect(report.notes).not.toContain(report.favorEvent?.result)
  })

  it('fails at turn 20 when the main line is incomplete', () => {
    const state = createInitialState()
    const { state: next, report } = settleQuiet({ ...state, turn: 20 })
    expect(next.status).toBe('eraEnd')
    expect(next.eraSuccess).toBe(false)
    expect(next.eraFailureReason).toContain('20')
    expect(report.eraEnded).toBe(true)
  })

  it('fails at turn 20 when the main line is complete but points are short', () => {
    const state = createInitialState()
    const { state: next } = settleQuiet({
      ...state,
      turn: 20,
      civilization: 20,
      mainChain: {
        ...state.mainChain,
        step: 5,
        completed: completedMainChain,
      },
    })
    expect(next.status).toBe('eraEnd')
    expect(next.eraFailureReason).toContain('文明点不足')
  })

  it('does not fail at turn 20 when the Maya gate is open', () => {
    const state = createInitialState()
    const { state: next } = settleQuiet({
      ...state,
      turn: 20,
      civilization: 30,
      mainChain: {
        ...state.mainChain,
        step: 5,
        completed: completedMainChain,
      },
    })
    expect(next.status).toBe('playing')
    expect(next.currentEvent?.id).toBe('mayaGate')
  })

  it('does not fail when the gate was queued before a late disaster', () => {
    const state = createInitialState()
    const ready: GameState = {
      ...state,
      turn: 20,
      civilization: 30,
      favor: 20,
      currentEvent: null,
      pendingEvents: [
        { id: 'mayaGate', kind: 'gate', trigger: '测试', triggerType: 'gate', deferred: false },
      ],
      mainChain: {
        ...state.mainChain,
        step: 5,
        completed: completedMainChain,
      },
      favorEvents: { ...state.favorEvents, premonitionTurns: 1 },
    }
    const { state: next } = settleTurn(ready, () => 0)
    expect(next.status).toBe('playing')
    expect(next.turn).toBe(21)
    expect(next.civilization).toBeLessThan(CIVILIZATION_TARGET)
    expect(next.currentEvent?.id).toBe('mayaGate')
  })

  it('opens the gate when a structural upgrade reaches 30 before a disaster', () => {
    const state = createInitialState()
    const ready: GameState = {
      ...state,
      turn: 20,
      civilization: 28,
      favor: 20,
      population: 12,
      buildings: { ...state.buildings, housing: 1 },
      currentEvent: null,
      mainChain: {
        ...state.mainChain,
        step: 5,
        completed: completedMainChain,
      },
      favorEvents: { ...state.favorEvents, premonitionTurns: 1 },
    }
    const { state: next } = settleTurn(ready, () => 0)
    expect(next.status).toBe('playing')
    expect(next.turn).toBe(21)
    expect(next.civilization).toBeLessThan(CIVILIZATION_TARGET)
    expect(next.currentEvent?.id).toBe('mayaGate')
  })

  it('does not fail when the threshold was met before a late disaster', () => {
    const state = createInitialState()
    const ready: GameState = {
      ...state,
      turn: 20,
      civilization: 30,
      favor: 20,
      currentEvent: null,
      mainChain: {
        ...state.mainChain,
        step: 5,
        completed: completedMainChain,
      },
      favorEvents: { ...state.favorEvents, premonitionTurns: 1 },
    }
    const { state: next } = settleTurn(ready, () => 0)
    expect(next.status).toBe('playing')
    expect(next.turn).toBe(21)
    expect(next.civilization).toBeLessThan(CIVILIZATION_TARGET)
    expect(next.currentEvent?.id).toBe('mayaGate')
  })

  it('allows continued play after choosing to enter Maya later', () => {
    const state = createInitialState()
    const { state: next } = settleQuiet({
      ...state,
      turn: 20,
      flags: { ...state.flags, mayaGateDeferred: true },
    })
    expect(next.status).toBe('playing')
    expect(next.turn).toBe(21)
  })
})
