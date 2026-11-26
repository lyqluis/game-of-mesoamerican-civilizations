import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import EventCard from '../game/EventCard.vue'
import { FAVOR_EVENTS } from '@/game/events'
import { settleTurn } from '@/game/engine'
import { createInitialState } from '@/game/initialState'

const arrivalEntry = {
  turn: 1,
  eventId: 'arrival' as const,
  title: '人类到达美洲',
  kind: 'opening' as const,
  choice: '沿河定居',
  result: '部落在河谷安顿下来。',
  status: 'chosen' as const,
  triggerType: 'opening' as const,
  civilizationDelta: 0,
}

describe('EventCard', () => {
  it('merges settlement, events, and favor events into one turn record', () => {
    const ready = createInitialState()
    ready.currentEvent = null
    ready.pendingEvents = []
    ready.eventLog = [arrivalEntry]
    ready.resolvedEvents = ['arrival']
    const state = settleTurn(ready, () => 0.5).state
    state.favorEvents.log = [
      {
        turn: 1,
        eventId: 'D1',
        title: '神恩测试',
        kind: 'disaster',
        result: '一场洪水冲毁了部分储备。',
        civilizationDelta: -2,
      },
    ]

    const wrapper = mount(EventCard, { props: { state } })

    expect(wrapper.findAll('.turn-record')).toHaveLength(1)
    expect(wrapper.find('.turn-record').attributes('open')).toBeDefined()
    const text = wrapper.text()
    expect(text).toContain('第 1 回合')
    expect(text).toContain('人类到达美洲')
    expect(text).toContain('神恩测试')
    expect(text).toContain(FAVOR_EVENTS.D1.description)
    expect(text).toContain('回合结算')
    expect(text).toContain('玉米产出 / 消耗')
    expect(text.match(/神恩测试/g)).toHaveLength(1)
    expect(wrapper.findAll('.favor-disaster').length).toBeGreaterThan(0)
  })

  it('shows an unsettled current turn in the turn record', () => {
    const state = createInitialState()
    state.currentEvent = null
    state.pendingEvents = []
    state.eventLog = [arrivalEntry]

    const wrapper = mount(EventCard, { props: { state } })

    expect(wrapper.findAll('.turn-record')).toHaveLength(1)
    expect(wrapper.text()).toContain('本回合')
    expect(wrapper.text()).toContain('进行中')
    expect(wrapper.text()).not.toContain('回合结算')
  })

  it('shows the trigger text for available main tasks without the earliest-turn hint', () => {
    const state = createInitialState()
    state.currentEvent = null
    state.pendingEvents = []

    const wrapper = mount(EventCard, { props: { state } })
    const text = wrapper.text()

    expect(text).toContain('人口 ≥ 12 且 住房 I 完成')
    expect(text.match(/人口 ≥ 12 且 住房 I 完成/g)).toHaveLength(1)
    expect(text).not.toContain('最早第')
  })

  it('shows locked main tasks with their prerequisites', () => {
    const state = createInitialState()
    state.currentEvent = null
    state.pendingEvents = []
    state.mainChain.completed = ['settlement']

    const wrapper = mount(EventCard, { props: { state } })
    const text = wrapper.text()

    expect(text).toContain('当前可推进')
    expect(text).toContain('前置：林中之眼 / 豹人坐像')
  })

  it('shows deferred events with a reopen action', async () => {
    const state = createInitialState()
    state.currentEvent = null
    state.pendingEvents = [
      {
        id: 'cornDomestication',
        kind: 'tech',
        trigger: '测试',
        deferred: true,
        deferredAtTurn: state.turn,
      },
    ]

    const wrapper = mount(EventCard, { props: { state } })

    expect(wrapper.text()).toContain('本回合待决')
    expect(wrapper.text()).toContain('玉米驯化')
    expect(wrapper.text()).toContain('本回合结束前必须处理')

    await wrapper.find('.deferred-item button').trigger('click')
    expect(wrapper.emitted('reopenEvent')?.[0]).toEqual(['cornDomestication'])
  })
})
