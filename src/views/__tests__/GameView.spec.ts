import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import GameView from '../GameView.vue'
import { eventDefinition } from '@/game/events'
import { useGameStore } from '@/stores/game'

function acknowledgeGuidance(store: ReturnType<typeof useGameStore>) {
  while (store.currentEvent?.kind === 'guidance' || store.currentEvent?.kind === 'daily') {
    store.pickEvent(0)
  }
}

describe('GameView', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('renders the opening dashboard with the event modal', () => {
    const wrapper = mount(GameView)
    expect(wrapper.text()).toContain('奥尔梅克')
    expect(wrapper.text()).toContain('劳动力分配')
    expect(wrapper.text()).toContain('人类到达美洲')
    expect(wrapper.find('.end-turn').exists()).toBe(true)
    expect(wrapper.find('.end-turn').attributes('disabled')).toBeDefined()
  })

  it('enables ending the turn after opening guidance is acknowledged', async () => {
    const wrapper = mount(GameView)
    const store = useGameStore()
    store.pickEvent(0)
    await wrapper.vm.$nextTick()
    expect(store.currentEvent?.id).toBe('workerArrangement')
    expect(wrapper.text()).toContain('分配劳动力')

    acknowledgeGuidance(store)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.end-turn').attributes('disabled')).toBeUndefined()
  })

  it('opens the turn report after settling', async () => {
    const wrapper = mount(GameView)
    const store = useGameStore()
    store.pickEvent(1)
    acknowledgeGuidance(store)
    store.endTurn()
    await wrapper.vm.$nextTick()
    expect(store.lastReport).not.toBeNull()
    expect(store.state.turn).toBe(2)
    expect(wrapper.text()).toContain('回合结算')
  })

  it('shows a guidance modal after the settlement report is dismissed', async () => {
    const wrapper = mount(GameView)
    const store = useGameStore()
    store.pickEvent(0)
    acknowledgeGuidance(store)
    store.endTurn()
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('回合结算')
    while (store.currentEvent?.kind === 'daily') {
      store.pickEvent(0)
    }
    await wrapper.vm.$nextTick()
    const guidance = store.currentEvent
    expect(guidance?.kind).toBe('guidance')
    store.dismissReport()
    await wrapper.vm.$nextTick()

    expect(store.currentEvent?.id).toBe(guidance?.id)
    expect(wrapper.text()).toContain(eventDefinition(guidance!.id).title)

    acknowledgeGuidance(store)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.end-turn').attributes('disabled')).toBeUndefined()
  })

  it('keeps settlement records in the event log tab', async () => {
    const wrapper = mount(GameView)
    const store = useGameStore()
    store.pickEvent(1)
    acknowledgeGuidance(store)
    store.endTurn()
    await wrapper.vm.$nextTick()
    expect(store.state.turnReports).toHaveLength(1)
    const history = wrapper.findAll('.turn-record')
    expect(history).toHaveLength(1)
    expect(history[0]!.text()).toContain('第 1 回合')
    expect(history[0]!.text()).toContain('玉米产出 / 消耗')
  })

  it('cancels a queued build from the build tab', async () => {
    const wrapper = mount(GameView)
    const store = useGameStore()
    store.pickEvent(0)
    acknowledgeGuidance(store)
    store.state.resources.materials = 20
    const materialsBefore = store.state.resources.materials
    store.startBuilding('housing')
    store.setTab('build')
    await wrapper.vm.$nextTick()

    await wrapper.get('button[aria-label="取消建造住房 I"]').trigger('click')

    expect(store.state.queue).toHaveLength(0)
    expect(store.state.resources.materials).toBe(materialsBefore)
  })

  it('opens the fixed build tab from the overview', async () => {
    const wrapper = mount(GameView)
    const store = useGameStore()
    store.pickEvent(0)
    acknowledgeGuidance(store)
    await wrapper.vm.$nextTick()

    const labels = wrapper.findAll('.bottom-nav .label').map((label) => label.text())
    expect(labels).toEqual(['经营', '建造', '科技', '事件记录'])

    const open = wrapper.findAll('button').find((button) => button.text().includes('查看建造'))
    expect(open).toBeTruthy()
    await open!.trigger('click')
    await wrapper.vm.$nextTick()

    expect(store.activeTab).toBe('build')
    expect(wrapper.find('.build-tab').isVisible()).toBe(true)
    expect(wrapper.text()).toContain('可建造项目')
    expect(wrapper.find('.sheet-overlay').exists()).toBe(false)
  })
})
