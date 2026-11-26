import { describe, expect, it } from 'vitest'
import {
  chooseEvent,
  queueEvent,
  queueGuidanceEvents,
  queueNewGuidanceEvents,
  selectNextEvent,
} from '@/game/events'
import { createInitialState } from '@/game/initialState'
import type { GameState } from '@/game/types'
import { createGuidanceChoices } from '../events/definitions/guidance'

function stateAtTurn(turn: number): GameState {
  const base = createInitialState()
  return {
    ...base,
    turn,
    currentEvent: null,
    pendingEvents: [],
    eventLog: [],
    resolvedEvents: ['arrival'],
    labor: { ...base.labor, farm: 0 },
  }
}

describe('guidance events', () => {
  it('queues guidance events when their conditions are met', () => {
    const state = stateAtTurn(1)
    const queued = queueGuidanceEvents(state)
    const ids = queued.pendingEvents.map((event) => event.id)
    expect(ids).toContain('workerArrangement')
    expect(ids).toContain('favorIntro')
    expect(ids).toContain('foodCrisis')
  })

  it('resolves a guidance event without writing the event log', () => {
    const queued = selectNextEvent(queueGuidanceEvents(stateAtTurn(1)))
    expect(queued.currentEvent?.id).toBe('workerArrangement')

    const favor = chooseEvent(queued, 0)
    expect(favor.currentEvent?.id).toBe('favorIntro')

    const resolved = chooseEvent(favor, 0)
    expect(resolved.currentEvent?.id).toBe('foodCrisis')
    expect(resolved.eventLog).toHaveLength(0)
    expect(resolved.resolvedEvents).toContain('workerArrangement')
    expect(resolved.resolvedEvents).toContain('favorIntro')
  })

  it('does not queue the same guidance twice', () => {
    const selected = selectNextEvent(queueGuidanceEvents(stateAtTurn(1)))
    const id = selected.currentEvent?.id
    const resolved = chooseEvent(selected, 0)
    const queuedAgain = queueGuidanceEvents(resolved)
    expect(queuedAgain.pendingEvents.some((event) => event.id === id)).toBe(false)
  })

  it('does not open the Maya gate from a guidance event', () => {
    const base = stateAtTurn(1)
    const state: GameState = {
      ...base,
      civilization: 30,
      mainChain: { ...base.mainChain, completed: ['laVenta'] },
    }
    const resolved = chooseEvent(selectNextEvent(queueGuidanceEvents(state)), 0)
    expect(resolved.pendingEvents.some((event) => event.id === 'mayaGate')).toBe(false)
    expect(resolved.currentEvent?.id).not.toBe('mayaGate')
  })

  it('lets main events pop before guidance events', () => {
    let state = stateAtTurn(1)
    state = queueEvent(state, 'settlement', '测试', 'main')
    state = queueGuidanceEvents(state)
    const selected = selectNextEvent(state)
    expect(selected.currentEvent?.id).toBe('settlement')
  })

  it('pops all matching guidance events in definition order', () => {
    const base = stateAtTurn(1)
    let state: GameState = { ...base, population: 12, housing: 12 }
    state = queueGuidanceEvents(state)
    const first = selectNextEvent(state)
    expect(first.currentEvent?.id).toBe('workerArrangement')

    const second = chooseEvent(first, 0)
    expect(second.currentEvent?.id).toBe('favorIntro')

    const third = chooseEvent(second, 0)
    expect(third.currentEvent?.id).toBe('foodCrisis')

    const fourth = chooseEvent(third, 0)
    expect(fourth.currentEvent?.id).toBe('housingFull')
  })

  it('queues node-specific guidance', () => {
    const date = stateAtTurn(15)
    date.mainChain = {
      ...date.mainChain,
      step: 7,
      completed: ['settlement', 'sanLorenzo', 'surplus', 'termination', 'laVenta', 'theater'],
    }
    expect(queueGuidanceEvents(date).pendingEvents.map((event) => event.id)).toContain(
      'firstDateMissing',
    )
  })

  it('queues laVentaMissing when the pyramid is missing even at high favor', () => {
    const state = stateAtTurn(10)
    state.favor = 60
    state.mainChain = {
      ...state.mainChain,
      step: 4,
      completed: ['settlement', 'sanLorenzo', 'termination'],
    }

    expect(queueGuidanceEvents(state).pendingEvents.map((event) => event.id)).toContain(
      'laVentaMissing',
    )

    const built: GameState = {
      ...state,
      buildings: { ...state.buildings, laVentaPyramid: 1 },
    }
    expect(queueGuidanceEvents(built).pendingEvents.map((event) => event.id)).not.toContain(
      'laVentaMissing',
    )
  })

  it('drops queued guidance whose condition no longer holds before showing it', () => {
    const base = stateAtTurn(1)
    const queued = queueGuidanceEvents({ ...base, population: 12, housing: 12 })
    const selected = selectNextEvent({ ...queued, housing: 15 })
    expect(selected.pendingEvents.some((event) => event.id === 'housingFull')).toBe(false)
  })

  it('only queues newly satisfied guidance after key actions', () => {
    const previous = stateAtTurn(1)
    const next: GameState = { ...previous, population: 12, housing: 12 }
    const queued = queueNewGuidanceEvents(next, previous)
    expect(queued.pendingEvents.some((event) => event.id === 'housingFull')).toBe(true)
    expect(queued.pendingEvents.some((event) => event.id === 'foodCrisis')).toBe(false)
  })

  it('uses the default guidance button content', () => {
    const [choice] = createGuidanceChoices()
    expect(choice).toMatchObject({
      label: '知道了',
      description: '',
      tone: 'primary',
      resultHint: '',
    })
  })

  it('customizes the guidance button content', () => {
    const [choice] = createGuidanceChoices({
      label: '开始经营',
      description: '先给农田和采集分配劳动力。',
      tone: 'neutral',
      resultHint: '可以随时调整',
    })
    expect(choice).toMatchObject({
      label: '开始经营',
      description: '先给农田和采集分配劳动力。',
      tone: 'neutral',
      resultHint: '可以随时调整',
    })
  })
})
