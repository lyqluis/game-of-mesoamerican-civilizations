import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import TurnReport from '../game/TurnReport.vue'
import { favorEventDescription } from '@/game/events'
import type { TurnReport as TurnReportData } from '@/game/types'

function makeReport(overrides: Partial<TurnReportData> = {}): TurnReportData {
  return {
    turn: 1,
    production: {
      corn: 3,
      materials: 2,
      tools: 1,
      knowledge: 1,
      foodConsumption: 2,
      toolMaintenance: 1,
      toolMaterialsUsed: 1,
      baseTools: 1,
      potteryToolGain: 0,
      potteryToolFractionAfter: 0,
      kilnTools: 0,
      toolCapTruncated: false,
      toolShortage: false,
      toolEfficiency: 1,
      toolEfficiencyActive: true,
      buildMultiplier: 1,
      laborCap: 10,
      laborUsed: 10,
      laborIdle: 0,
    },
    foodShortage: false,
    toolShortage: false,
    sacrifice: { corn: 1, materials: 1, tools: 0, value: 0.2 },
    favorDelta: 2,
    favorAfter: 62,
    favorBand: 'safe',
    disaster: null,
    favorEvent: {
      turn: 1,
      eventId: 'G1',
      title: '神谕',
      kind: 'omen',
      result: '萨满听见了远方的鼓声。',
      civilizationDelta: 0,
    },
    builds: [{ id: 'housing', level: 1, added: 5, completed: true }],
    completedBuilds: ['housing'],
    events: [
      {
        turn: 1,
        eventId: 'arrival',
        title: '人类到达美洲',
        kind: 'opening',
        choice: '继续',
        result: '建立定居点',
        status: 'chosen',
        triggerType: 'opening',
        civilizationDelta: 1,
      },
    ],
    structuralUpgrades: [{ label: '人口链', points: 2 }],
    challenges: [{ label: '高献祭', points: 3, detail: '完成' }],
    civilizationDelta: 5,
    civilizationAfter: 10,
    knowledgeGained: 1,
    populationDelta: 1,
    notes: ['测试备注'],
    eraEnded: false,
    eraSuccess: false,
    ...overrides,
  }
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('TurnReport', () => {
  it('reveals the report step by step and enables confirmation when complete', async () => {
    vi.useFakeTimers()
    const wrapper = mount(TurnReport, { props: { report: makeReport() } })

    expect(wrapper.find('.confirm').attributes('disabled')).toBeDefined()
    expect(wrapper.find('.confirm').text()).toBe('结算展示中…')
    expect(wrapper.find('.skip').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('测试备注')

    vi.advanceTimersByTime(20000)
    await wrapper.vm.$nextTick()

    expect(wrapper.find('.confirm').attributes('disabled')).toBeUndefined()
    expect(wrapper.find('.confirm').text()).toBe('进入下一回合')
    expect(wrapper.find('.skip').exists()).toBe(false)
    expect(wrapper.text()).toContain('生产')
    expect(wrapper.text()).toContain('献祭与神恩')
    expect(wrapper.text()).toContain('神恩事件')
    expect(wrapper.text()).toContain(favorEventDescription('G1'))
    expect(wrapper.text()).toContain('建造')
    expect(wrapper.text()).toContain('结构升级')
    expect(wrapper.text()).toContain('挑战目标')
    expect(wrapper.text()).toContain('本回合事件')
    expect(wrapper.text()).toContain('当前文明点')
    expect(wrapper.text()).toContain('测试备注')
  })

  it('completes the current line when the report body is clicked', async () => {
    vi.useFakeTimers()
    const wrapper = mount(TurnReport, { props: { report: makeReport() } })

    expect(wrapper.get('.report-section.is-active').text()).toBe('生')

    await wrapper.get('.scroll').trigger('click')

    expect(wrapper.get('.report-section.is-active').text()).toBe('生产')
    expect(wrapper.find('.confirm').attributes('disabled')).toBeDefined()
  })

  it('shows everything and allows closing after skipping', async () => {
    vi.useFakeTimers()
    const wrapper = mount(TurnReport, { props: { report: makeReport() } })

    await wrapper.get('.skip').trigger('click')

    expect(wrapper.find('.skip').exists()).toBe(false)
    expect(wrapper.text()).toContain('测试备注')
    expect(wrapper.find('.confirm').attributes('disabled')).toBeUndefined()

    const sections = wrapper.findAll('.report-section')
    expect(sections[0]!.classes()).not.toContain('with-divider')
    expect(sections[1]!.classes()).toContain('with-divider')

    const values = wrapper.findAll('.values')
    expect(values[0]!.attributes('data-text')).toBeTruthy()
    expect(values[0]!.find('.value-typed').text()).toBe(values[0]!.attributes('data-text'))

    await wrapper.get('.confirm').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('shows the full report immediately when reduced motion is preferred', () => {
    const mediaQuery = {
      matches: true,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    } as MediaQueryList

    vi.stubGlobal('matchMedia', () => mediaQuery)

    const wrapper = mount(TurnReport, { props: { report: makeReport() } })

    expect(wrapper.find('.skip').exists()).toBe(false)
    expect(wrapper.find('.confirm').attributes('disabled')).toBeUndefined()
    expect(wrapper.text()).toContain('测试备注')
  })
})
