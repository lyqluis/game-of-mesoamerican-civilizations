import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { SAVE_KEY } from '@/game/constants'
import { useGameStore } from '../game'

function acknowledgeGuidance(store: ReturnType<typeof useGameStore>) {
  while (store.currentEvent?.kind === 'guidance' || store.currentEvent?.kind === 'daily') {
    store.pickEvent(0)
  }
}

describe('game store', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('exposes preview, slot metadata and the opening event', () => {
    const store = useGameStore()
    expect(store.preview.production.laborCap).toBe(10)
    expect(store.slotsTotal).toBe(3)
    expect(store.currentEvent?.id).toBe('arrival')
    expect(store.eventChoices).toHaveLength(2)
  })

  it('keeps build queue capacity at 3 after turn 4', () => {
    const store = useGameStore()
    store.state.turn = 4
    expect(store.slotsTotal).toBe(3)
  })

  it('starts a build and settles a turn', () => {
    const store = useGameStore()
    store.pickEvent(0)
    acknowledgeGuidance(store)
    expect(store.state.currentEvent).toBeNull()
    expect(store.state.eventLog[0]?.eventId).toBe('arrival')

    store.state.resources.materials = 20
    store.startBuilding('housing')
    expect(store.state.queue).toHaveLength(1)

    store.endTurn()
    expect(store.state.turn).toBe(2)
    expect(store.lastReport).not.toBeNull()
    expect(store.lastReport?.turn).toBe(1)
    expect(store.hasSave).toBe(true)
  })

  it('cancels a queued build and refunds its resources', () => {
    const store = useGameStore()
    store.pickEvent(0)
    acknowledgeGuidance(store)
    store.state.resources.materials = 20
    const materialsBefore = store.state.resources.materials
    store.startBuilding('housing')
    const uid = store.state.queue[0]!.uid
    expect(store.state.resources.materials).toBe(materialsBefore - 6)

    store.cancelBuilding(uid)

    expect(store.state.queue).toHaveLength(0)
    expect(store.state.resources.materials).toBe(materialsBefore)
    expect(store.hasSave).toBe(true)
  })

  it('opens a tech event immediately after research when no event is pending', () => {
    const store = useGameStore()
    store.pickEvent(0)
    acknowledgeGuidance(store)
    store.state.resources.knowledge = 10
    store.research('cornDomestication')
    expect(store.state.techs).toContain('cornDomestication')
    expect(store.currentEvent?.id).toBe('cornDomestication')
  })

  it('shows pottery before a main event that becomes ready at the same time', () => {
    const store = useGameStore()
    store.pickEvent(0)
    acknowledgeGuidance(store)
    store.state.turn = 4
    store.state.population = 12
    store.state.buildings.housing = 1
    store.state.resources.knowledge = 10

    store.research('pottery')

    expect(store.currentEvent?.id).toBe('pottery')
    expect(store.state.pendingEvents.some((event) => event.id === 'settlement')).toBe(true)

    store.pickEvent(0)

    expect(store.currentEvent?.id).toBe('settlement')
    expect(store.state.potteryUse).toBe('storage')
  })

  it('blocks ending the turn while an event or monument choice is pending', () => {
    const store = useGameStore()
    store.endTurn()
    expect(store.state.turn).toBe(1)

    store.pickEvent(0)
    acknowledgeGuidance(store)
    store.state.pendingMonument = true
    store.endTurn()
    expect(store.state.turn).toBe(1)
  })

  it('queues opening guidance after the arrival choice', () => {
    const store = useGameStore()
    store.pickEvent(0)
    expect(store.currentEvent?.id).toBe('workerArrangement')

    store.pickEvent(0)
    expect(store.currentEvent?.id).toBe('favorIntro')

    store.pickEvent(0)
    expect(store.currentEvent?.id).toBe('foodCrisis')
  })

  it('queues a guidance event after settlement and clears it when acknowledged', () => {
    const store = useGameStore()
    store.pickEvent(0)
    acknowledgeGuidance(store)
    store.endTurn()

    expect(store.lastReport).not.toBeNull()
    while (store.currentEvent?.kind === 'daily') {
      store.pickEvent(0)
    }
    const guidanceId = store.currentEvent?.id
    expect(store.currentEvent?.kind).toBe('guidance')

    store.dismissReport()
    expect(store.currentEvent?.id).toBe(guidanceId)

    acknowledgeGuidance(store)

    expect(store.state.currentEvent).toBeNull()
    expect(guidanceId).toBeDefined()
    expect(store.state.resolvedEvents).toContain(guidanceId)
    expect(store.state.eventLog.some((entry) => entry.kind === 'guidance')).toBe(false)
  })

  it('persists and reloads through a fresh pinia', () => {
    const store = useGameStore()
    store.pickEvent(0)
    acknowledgeGuidance(store)
    store.endTurn()

    setActivePinia(createPinia())
    const reloaded = useGameStore()
    expect(reloaded.load()).toBe(true)
    expect(reloaded.state.turn).toBe(2)
  })

  it('resets back to the opening state', () => {
    const store = useGameStore()
    store.pickEvent(0)
    acknowledgeGuidance(store)
    store.state.resources.materials = 20
    store.endTurn()
    store.startBuilding('housing')
    store.reset()
    expect(store.state.turn).toBe(1)
    expect(store.state.queue).toHaveLength(0)
    expect(store.lastReport).toBeNull()
    expect(store.hasSave).toBe(false)
    expect(store.state.currentEvent?.id).toBe('arrival')
  })

  it('queues node3 after the monument route is chosen', () => {
    const store = useGameStore()
    store.pickEvent(0)
    acknowledgeGuidance(store)
    store.state.turn = 9
    store.state.mainChain.completed = ['settlement']
    store.state.buildings = {
      ...store.state.buildings,
      sanLorenzoTerrace: 1,
      sanLorenzoDrainage: 1,
      sanLorenzoHearth: 1,
      monument: 1,
    }
    store.state.pendingMonument = true
    store.state.currentEvent = null
    store.state.pendingEvents = []

    store.pickMonument('ruler')

    expect(store.state.pendingMonument).toBe(false)
    expect(store.currentEvent?.id).toBe('sanLorenzo')
    expect(store.state.monumentRoute).toBe('ruler')
  })

  it('blocks building while a monument route is pending', () => {
    const store = useGameStore()
    store.state.pendingMonument = true
    expect(store.canBuild('housing').ok).toBe(false)
    expect(store.canBuild('housing').reason).toContain('巨石头像')
  })

  it('defers and reopens an event within the current turn', () => {
    const store = useGameStore()
    store.state.currentEvent = { id: 'cornDomestication', kind: 'tech', trigger: '测试' }
    store.state.pendingEvents = []
    store.deferEvent()
    expect(store.state.currentEvent).toBeNull()
    expect(store.state.pendingEvents[0]?.id).toBe('cornDomestication')
    expect(store.state.pendingEvents[0]?.deferred).toBe(true)

    store.endTurn()
    expect(store.state.turn).toBe(1)

    store.reopenEvent('cornDomestication')
    expect(store.currentEvent?.id).toBe('cornDomestication')
    expect(store.state.pendingEvents).toHaveLength(0)
  })

  it('switches to the build tab', () => {
    const store = useGameStore()
    store.setTab('build')
    expect(store.activeTab).toBe('build')
    store.setTab('events')
    expect(store.activeTab).toBe('events')
  })

  it('applies dev controls and persists them', () => {
    const store = useGameStore()
    store.devControl({ type: 'resource', key: 'corn', value: 17 })

    expect(store.state.resources.corn).toBe(17)
    expect(store.hasSave).toBe(true)
    expect(localStorage.getItem(SAVE_KEY)).toContain('"corn":17')
  })

  it('takes and restores dev snapshots', () => {
    const store = useGameStore()
    store.state.resources.corn = 7
    store.devTakeSnapshot()
    store.devControl({ type: 'resource', key: 'corn', value: 30 })

    expect(store.hasDevSnapshot).toBe(true)
    store.devRestoreSnapshot()

    expect(store.state.resources.corn).toBe(7)
  })

  it('exports and imports a dev save', () => {
    const store = useGameStore()
    store.devControl({ type: 'resource', key: 'corn', value: 12 })
    const raw = store.devExport()
    store.devControl({ type: 'resource', key: 'corn', value: 30 })

    expect(store.devImport(raw)).toBe(true)
    expect(store.state.resources.corn).toBe(12)
    expect(store.devImport('not json')).toBe(false)
    expect(store.state.resources.corn).toBe(12)
  })

  it('triggers an arbitrary event from dev tools', () => {
    const store = useGameStore()
    store.devTriggerEvent('cornDomestication')

    expect(store.currentEvent?.id).toBe('cornDomestication')
    expect(store.state.resolvedEvents).not.toContain('cornDomestication')
  })
})
