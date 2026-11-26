import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import SacrificeControl from '../game/SacrificeControl.vue'
import type { FavorBand, FavorTrend } from '@/game/types'

function mountControl(
  overrides: Partial<{
    ratio: number
    disabled: boolean
    risk: FavorBand
    trend: FavorTrend
    ritualLabel: string
    ritualHigh: boolean
    ritualChallengePending: boolean
  }> = {},
) {
  return mount(SacrificeControl, {
    props: {
      ratio: 0.3,
      disabled: false,
      risk: 'safe',
      trend: 'flat',
      ritualLabel: '平期',
      ritualHigh: false,
      ritualChallengePending: true,
      ...overrides,
    },
  })
}

describe('SacrificeControl', () => {
  it('labels the slider as development investment instead of civilization points', () => {
    const wrapper = mountControl()
    expect(wrapper.text()).toContain('发展投入')
    expect(wrapper.text()).not.toContain('文明点获取')
    expect(wrapper.text()).toContain('献祭供奉 30%')
  })

  it('explains that sacrifice does not directly grant civilization points', () => {
    const wrapper = mountControl()
    expect(wrapper.text()).toContain('不直接产生文明点')
  })

  it('shows the current risk band', () => {
    const wrapper = mountControl({ risk: 'danger' })
    expect(wrapper.text()).toContain('风险 危险')
  })

  it('emits sacrifice ratio from the retained share input', async () => {
    const wrapper = mountControl()
    const input = wrapper.find('input[type="range"]')
    expect((input.element as HTMLInputElement).value).toBe('70')
    await input.setValue('60')
    expect(wrapper.emitted('change')?.[0]).toEqual([0.4])
  })

  it('increases sacrifice as the slider moves left', async () => {
    const wrapper = mountControl()
    const input = wrapper.find('input[type="range"]')
    await input.setValue('20')
    expect(wrapper.emitted('change')?.[0]).toEqual([0.8])
  })

  it('aligns the sacrifice fill with the slider thumb', () => {
    const wrapper = mountControl({ ratio: 0.3 })
    const input = wrapper.find('input[type="range"]')
    const style = (input.element as HTMLElement).style
    expect(style.getPropertyValue('--track')).toContain('#e2ddd1 70%')
    expect(style.getPropertyValue('--track')).toContain('var(--clay) 70%')
    expect(input.attributes('aria-valuetext')).toBe('发展投入 70%，献祭 30%')
  })

  it('maps the endpoints to retained share', () => {
    const noSacrifice = mountControl({ ratio: 0 })
    const fullSacrifice = mountControl({ ratio: 1 })
    const noSacrificeInput = noSacrifice.find('input[type="range"]')
    const fullSacrificeInput = fullSacrifice.find('input[type="range"]')
    expect((noSacrificeInput.element as HTMLInputElement).value).toBe('100')
    expect((fullSacrificeInput.element as HTMLInputElement).value).toBe('0')
  })

  it('supports the full 0-100% range and shows the trend', () => {
    const wrapper = mountControl({ trend: 'up', ratio: 1 })
    const input = wrapper.find('input[type="range"]')
    expect(input.attributes('max')).toBe('100')
    expect(wrapper.text()).toContain('献祭供奉 100%')
    expect(wrapper.text()).toContain('趋势 回升')
  })

  it('hints the ritual peak and the sacrifice challenge', () => {
    const wrapper = mountControl({ ritualHigh: true, ritualLabel: '吉期' })
    expect(wrapper.text()).toContain('吉期')
    expect(wrapper.text()).toContain('吉期之祭')
  })

  it('hides the ritual hint once the challenge is done', () => {
    const wrapper = mountControl({
      ritualHigh: true,
      ritualLabel: '吉期',
      ritualChallengePending: false,
    })
    expect(wrapper.text()).not.toContain('吉期之祭')
  })
})
