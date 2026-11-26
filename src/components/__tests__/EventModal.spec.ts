import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import EventModal from '../game/EventModal.vue'
import { EVENTS } from '@/game/events'
import { createInitialState } from '@/game/initialState'
import { getEventChoices } from '@/game/engine'
import { createGuidanceChoices } from '@/game/events/definitions/guidance'

describe('EventModal', () => {
  it('plays the three opening story screens before showing the choice', async () => {
    const state = createInitialState()
    const wrapper = mount(EventModal, {
      props: {
        event: EVENTS.arrival,
        choices: getEventChoices(state),
        turn: 1,
        favor: state.favor,
        civilization: state.civilization,
      },
    })

    expect(wrapper.text()).toContain('跨越大陆桥')
    expect(wrapper.text()).not.toContain('追随兽群南下')
    expect(wrapper.text()).toContain('神恩')
    expect(wrapper.text()).toContain('文明点')

    await wrapper.find('.story-next').trigger('click')
    expect(wrapper.text()).toContain('河流与火山')

    await wrapper.find('.story-next').trigger('click')
    expect(wrapper.text()).toContain('第一处落脚点')

    await wrapper.find('.story-next').trigger('click')
    expect(wrapper.text()).toContain('追随兽群南下')
    expect(wrapper.find('.story').exists()).toBe(false)
  })

  it('shows the configured history note expanded by default', () => {
    const state = createInitialState()
    const wrapper = mount(EventModal, {
      props: {
        event: EVENTS.cornDomestication,
        choices: getEventChoices({
          ...state,
          currentEvent: { id: 'cornDomestication', kind: 'tech', trigger: '测试' },
        }),
        turn: 1,
        favor: state.favor,
        civilization: state.civilization,
      },
    })

    const history = wrapper.find('.history')
    expect(history.exists()).toBe(true)
    expect(history.attributes('open')).toBeDefined()
    expect(history.text()).toContain('历史知识')
    expect(history.text()).toContain('从类蜀黍到玉米')
    expect(history.text()).toContain('类蜀黍')
    expect(wrapper.find('.defer').text()).toBe('稍后处理')
    expect(wrapper.text()).toContain('结束回合前必须处理')
  })

  it('does not render a defer button for non-deferrable events', () => {
    const state = createInitialState()
    const wrapper = mount(EventModal, {
      props: {
        event: EVENTS.mayaGate,
        choices: getEventChoices({
          ...state,
          currentEvent: { id: 'mayaGate', kind: 'gate', trigger: '测试' },
        }),
        turn: 10,
        favor: state.favor,
        civilization: state.civilization,
      },
    })

    expect(wrapper.find('.defer').exists()).toBe(false)
  })

  it('renders a guidance event without pending count or reference stats', async () => {
    const state = createInitialState()
    const wrapper = mount(EventModal, {
      props: {
        event: EVENTS.foodCrisis,
        choices: getEventChoices({
          ...state,
          currentEvent: { id: 'foodCrisis', kind: 'guidance', trigger: '测试' },
        }),
        turn: 2,
        favor: state.favor,
        civilization: state.civilization,
        pendingCount: 2,
      },
    })

    expect(wrapper.text()).toContain('提示')
    expect(wrapper.text()).toContain('先有玉米，再有国家')
    expect(wrapper.text()).toContain('知道了')
    expect(wrapper.text()).not.toContain('还有 2 个事件')
    expect(wrapper.find('.reference').exists()).toBe(false)
    expect(wrapper.find('.defer').exists()).toBe(false)

    await wrapper.find('.choice').trigger('click')
    expect(wrapper.emitted('choose')?.[0]).toEqual([0])
  })

  it('renders multiline guidance text and custom button content', async () => {
    const state = createInitialState()
    const event = {
      ...EVENTS.workerArrangement,
      description: '第一行\n第二行',
    }
    const wrapper = mount(EventModal, {
      props: {
        event,
        choices: createGuidanceChoices({
          label: '开始经营',
          description: '先给农田\n和采集分配劳动力。',
          tone: 'neutral',
          resultHint: '可以随时调整',
        }).map((choice, index) => ({
          ...choice,
          index,
          disabled: false,
          reason: '',
        })),
        turn: 1,
        favor: state.favor,
        civilization: state.civilization,
      },
    })

    expect(wrapper.find('.desc').element.textContent).toBe('第一行\n第二行')
    expect(wrapper.find('.choice-desc').element.textContent).toBe('先给农田\n和采集分配劳动力。')
    expect(wrapper.find('.choice').classes()).toContain('neutral')
    expect(wrapper.text()).toContain('开始经营')
    expect(wrapper.text()).toContain('可以随时调整')

    await wrapper.find('.choice').trigger('click')
    expect(wrapper.emitted('choose')?.[0]).toEqual([0])
  })

  it('renders choices and emits the selected index', async () => {
    const state = createInitialState()
    const wrapper = mount(EventModal, {
      props: {
        event: EVENTS.mayaWriting,
        choices: getEventChoices({
          ...state,
          currentEvent: { id: 'mayaWriting', kind: 'preview', trigger: '测试' },
        }),
        turn: 9,
        favor: state.favor,
        civilization: state.civilization,
        pendingCount: 2,
      },
    })
    expect(wrapper.text()).toContain('还有 2 个事件')
    expect(wrapper.find('.history').exists()).toBe(false)
    await wrapper.find('.choice').trigger('click')
    expect(wrapper.emitted('choose')?.[0]).toEqual([0])
  })
})
