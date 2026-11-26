import { describe, expect, it } from 'vitest'
import { chooseEvent, maybeQueueDailyEvent, selectNextEvent, settleTurn } from '../engine'
import { DAILY_EVENTS, eventDefinition } from '../events'
import { createInitialState } from '../initialState'
import type { EventId, EventKind, EventLogEntry, GameState } from '../types'

function rngSequence(values: number[]): () => number {
  let index = 0
  return () => values[index++] ?? values[values.length - 1] ?? 0
}

function dailyState(overrides: Partial<GameState> = {}): GameState {
  const base = createInitialState()
  return {
    ...base,
    turn: 2,
    resources: { corn: 10, materials: 10, tools: 5, knowledge: 0 },
    currentEvent: null,
    pendingEvents: [],
    eventLog: [],
    resolvedEvents: ['arrival'],
    ...overrides,
  }
}

function logEntry(kind: EventKind, turn: number, eventId: EventId): EventLogEntry {
  return {
    turn,
    eventId,
    title: '',
    kind,
    choice: '',
    result: '',
    status: 'chosen',
    triggerType: kind === 'daily' ? 'daily' : 'main',
    civilizationDelta: 0,
  }
}

function dailyEventsIn(state: GameState): string[] {
  const events = [...(state.currentEvent ? [state.currentEvent] : []), ...state.pendingEvents]
  return events.filter((event) => event.kind === 'daily').map((event) => event.id)
}

describe('daily events', () => {
  it('does not trigger before turn 2', () => {
    const next = maybeQueueDailyEvent(dailyState({ turn: 1 }), () => 0)
    expect(dailyEventsIn(next)).toEqual([])
  })

  it('triggers below 80% and queues a daily event', () => {
    const queued = maybeQueueDailyEvent(dailyState(), rngSequence([0.79, 0]))
    const next = selectNextEvent(queued)
    expect(next.currentEvent?.kind).toBe('daily')
    expect(next.currentEvent?.id).toBe('grainAllocation')
  })

  it('skips the roll at 80% or above', () => {
    const next = maybeQueueDailyEvent(dailyState(), rngSequence([0.8, 0]))
    expect(dailyEventsIn(next)).toEqual([])
  })

  it('does not compete with a higher priority current or pending event', () => {
    const withCurrent = maybeQueueDailyEvent(
      dailyState({
        currentEvent: { id: 'settlement', kind: 'main', trigger: '条件达成' },
      }),
      () => 0,
    )
    expect(withCurrent.currentEvent?.id).toBe('settlement')
    expect(dailyEventsIn(withCurrent)).toEqual([])

    const withPending = maybeQueueDailyEvent(
      dailyState({
        pendingEvents: [{ id: 'settlement', kind: 'main', trigger: '条件达成' }],
      }),
      () => 0,
    )
    expect(dailyEventsIn(withPending)).toEqual([])
  })

  it('skips a turn that already resolved a decision event', () => {
    const next = maybeQueueDailyEvent(
      dailyState({ turn: 3, eventLog: [logEntry('main', 2, 'settlement')] }),
      () => 0,
    )
    expect(dailyEventsIn(next)).toEqual([])
  })

  it('does not repeat the previous daily event but has no time cooldown', () => {
    const first = selectNextEvent(
      maybeQueueDailyEvent(
        dailyState({ eventLog: [logEntry('daily', 1, 'grainAllocation')] }),
        rngSequence([0, 0]),
      ),
    )
    expect(first.currentEvent?.id).toBe('potterVisit')

    const chosen = chooseEvent(first, 0)
    expect(chosen.resolvedEvents).not.toContain('potterVisit')

    const nextTurn = selectNextEvent(
      maybeQueueDailyEvent(
        { ...chosen, turn: 3, currentEvent: null, pendingEvents: [] },
        rngSequence([0, 0]),
      ),
    )
    expect(nextTurn.currentEvent?.id).toBe('grainAllocation')
  })

  it('excludes the previous daily event from the weighted pool', () => {
    const next = selectNextEvent(
      maybeQueueDailyEvent(
        dailyState({
          eventLog: [logEntry('daily', 1, 'potterVisit')],
          queue: [{ uid: 'q', id: 'housing', level: 0, progress: 0, work: 0 }],
        }),
        rngSequence([0, 0.3]),
      ),
    )
    expect(next.currentEvent?.id).toBe('riverRepair')
  })

  it('filters events by their eligibility condition', () => {
    const next = selectNextEvent(
      maybeQueueDailyEvent(
        dailyState({
          resources: { corn: 0, materials: 0, tools: 0, knowledge: 0 },
          queue: [],
        }),
        rngSequence([0, 0]),
      ),
    )
    expect(next.currentEvent?.id).toBe('nightSong')
  })

  it('picks by weight', () => {
    const next = selectNextEvent(
      maybeQueueDailyEvent(
        dailyState({
          queue: [{ uid: 'q', id: 'housing', level: 0, progress: 0, work: 0 }],
        }),
        rngSequence([0, 0.5]),
      ),
    )
    expect(next.currentEvent?.id).toBe('riverRepair')
  })

  it('offers two always-available choices without civilization points', () => {
    for (const definition of DAILY_EVENTS) {
      expect(definition.canDefer).toBe(false)
      expect(definition.repeatable).toBe(true)
      const state = dailyState({
        queue: [{ uid: 'q', id: 'housing', level: 0, progress: 0, work: 0 }],
        resources: { corn: 20, materials: 20, tools: 5, knowledge: 0 },
      })
      const choices = definition.choices(state)
      expect(choices).toHaveLength(2)
      for (const choice of choices) {
        expect(choice.disabledReason?.(state) ?? '').toBe('')
      }
    }

    const queued = selectNextEvent(
      maybeQueueDailyEvent(
        dailyState({ resources: { corn: 3, materials: 0, tools: 0, knowledge: 0 } }),
        rngSequence([0, 0]),
      ),
    )
    const id = queued.currentEvent?.id
    expect(id).toBe('grainAllocation')
    const definition = eventDefinition(id!)
    expect(definition.choices(queued)).toHaveLength(2)

    const chosen = chooseEvent(queued, 0)
    expect(chosen.civilization).toBe(queued.civilization)
    expect(chosen.resolvedEvents).not.toContain(id)
    expect(chosen.eventLog[chosen.eventLog.length - 1]).toMatchObject({
      eventId: id,
      kind: 'daily',
      triggerType: 'daily',
    })
  })

  it('queues a daily event after settlement using the daily RNG', () => {
    const state = dailyState({
      turn: 1,
      resources: { corn: 10, materials: 10, tools: 5, knowledge: 0 },
    })
    const { state: next } = settleTurn(
      state,
      () => 0.99,
      () => 0,
    )
    expect(next.turn).toBe(2)
    expect(next.currentEvent?.kind).toBe('daily')
  })

  it('does not queue a daily event when the daily roll fails', () => {
    const state = dailyState({
      turn: 1,
      resources: { corn: 10, materials: 10, tools: 5, knowledge: 0 },
    })
    const { state: next } = settleTurn(
      state,
      () => 0.99,
      () => 0.8,
    )
    expect(dailyEventsIn(next)).toEqual([])
  })

  it('does not queue a daily event when settlement opens a main event', () => {
    const state = dailyState({
      turn: 3,
      population: 12,
      housing: 12,
      buildings: { ...createInitialState().buildings, housing: 1 },
    })
    const { state: next } = settleTurn(
      state,
      () => 0.99,
      () => 0,
    )
    expect(next.currentEvent?.id).toBe('settlement')
    expect(dailyEventsIn(next)).toEqual([])
  })
})
