import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import LaborAllocator from '../game/LaborAllocator.vue'

function mountAllocator(overrides: Partial<{ used: number; cap: number; disabled: boolean }> = {}) {
  return mount(LaborAllocator, {
    props: {
      labor: { farm: 4, gather: 2, workshop: 2, build: 1, priest: 1 },
      outputs: {
        farm: { label: '玉米', amount: 6.24, detail: '工具效率 +4%' },
        gather: { label: '建材', amount: 3.7, detail: '' },
        workshop: { label: '工具', amount: 1, detail: '耗建材 1' },
        build: { label: '建造进度', amount: 0, detail: '建造队列空闲' },
        priest: { label: '知识', amount: 0.6, detail: '' },
      },
      cap: 10,
      used: 10,
      disabled: false,
      ...overrides,
    },
  })
}

describe('LaborAllocator', () => {
  it('renders one row per labor key', () => {
    const wrapper = mountAllocator()
    expect(wrapper.findAll('.row')).toHaveLength(5)
    expect(wrapper.text()).toContain('已用 10')
  })

  it('shows projected output values for each labor row', () => {
    const wrapper = mountAllocator()
    const rows = wrapper.findAll('.row')
    expect(rows[0]!.text()).toContain('玉米 +6.2')
    expect(rows[1]!.text()).toContain('建材 +3.7')
    expect(rows[3]!.text()).toContain('建造进度 +0')
    expect(wrapper.text()).toContain('工具效率 +4%')
  })

  it('emits change when a stepper is clicked', async () => {
    const wrapper = mountAllocator({ used: 9 })
    const plusButtons = wrapper.findAll('.step')
    await plusButtons[1]!.trigger('click')
    expect(wrapper.emitted('change')?.[0]).toEqual(['farm', 5])
  })

  it('disables increment when there is no idle labor', () => {
    const wrapper = mountAllocator({ used: 10 })
    const plusButtons = wrapper.findAll('.step')
    expect(plusButtons[1]!.attributes('disabled')).toBeDefined()
  })

  it('marks over-allocation state', () => {
    const wrapper = mountAllocator({ used: 12 })
    expect(wrapper.text()).toContain('已超编')
  })

  it('emits reset from the clear button', async () => {
    const wrapper = mountAllocator()
    await wrapper.find('.reset').trigger('click')
    expect(wrapper.emitted('reset')).toHaveLength(1)
  })
})
