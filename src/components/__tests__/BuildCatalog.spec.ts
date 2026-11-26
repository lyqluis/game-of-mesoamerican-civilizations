import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import BuildCatalog from '../game/BuildCatalog.vue'
import { createInitialState } from '@/game/initialState'

describe('BuildCatalog', () => {
  it('keeps the kiln hidden until pottery is researched', async () => {
    const state = createInitialState()
    const wrapper = mount(BuildCatalog, {
      props: {
        buildings: state.buildings,
        resources: state.resources,
        potteryUse: state.potteryUse,
        queue: [],
        disabled: false,
        showKiln: false,
        check: () => ({ ok: true, reason: '' }),
      },
    })

    expect(wrapper.text()).not.toContain('陶窑')

    await wrapper.setProps({ showKiln: true })
    expect(wrapper.text()).toContain('陶窑')
  })

  it('renders the San Lorenzo complex and its stages in one project card', () => {
    const state = createInitialState()
    const wrapper = mount(BuildCatalog, {
      props: {
        buildings: state.buildings,
        resources: state.resources,
        potteryUse: state.potteryUse,
        queue: [],
        disabled: false,
        showKiln: false,
        check: () => ({ ok: true, reason: '' }),
      },
    })

    const project = wrapper.find('.list > .item.project')
    expect(project.exists()).toBe(true)
    expect(project.findAll('.stage').map((stage) => stage.find('strong').text())).toEqual([
      '台地平整与祭坛台基',
      '排水沟与铺石广场',
      '火塘与第一块石碑',
      '第一尊巨石头像',
    ])

    const standaloneTitles = wrapper
      .findAll('.list > .item')
      .filter((item) => !item.classes('project'))
      .map((item) => item.find('strong').text())
    expect(standaloneTitles).not.toContain('台地平整与祭坛台基')
    expect(standaloneTitles).not.toContain('排水沟与铺石广场')
    expect(standaloneTitles).not.toContain('火塘与第一块石碑')
    expect(standaloneTitles).not.toContain('第一尊巨石头像')
  })

  it('shows the altar active after the third stage while the project is still open', () => {
    const state = createInitialState()
    const wrapper = mount(BuildCatalog, {
      props: {
        buildings: {
          ...state.buildings,
          sanLorenzoTerrace: 1,
          sanLorenzoDrainage: 1,
          sanLorenzoHearth: 1,
        },
        resources: state.resources,
        potteryUse: state.potteryUse,
        queue: [],
        disabled: false,
        showKiln: false,
        check: () => ({ ok: true, reason: '' }),
      },
    })

    expect(wrapper.find('.project').text()).toContain('3 / 4 · 祭坛 I 已生效')
    expect(wrapper.find('.project').text()).toContain('第三段完成')
    expect(wrapper.find('.project').text()).toContain('第一尊巨石头像')
  })

  it('renders build entries in BUILDINGS definition order', () => {
    const state = createInitialState()
    const wrapper = mount(BuildCatalog, {
      props: {
        buildings: state.buildings,
        resources: state.resources,
        potteryUse: state.potteryUse,
        queue: [],
        disabled: false,
        showKiln: true,
        check: () => ({ ok: true, reason: '' }),
      },
    })

    expect(wrapper.findAll('.list > .item').map((item) => item.find('strong').text())).toEqual([
      '住房 I',
      '农田 I',
      '采集 I',
      '萨满屋 I',
      '陶窑',
      '圣洛伦佐建筑群',
      '拉文塔大金字塔',
    ])
  })

  it('marks completed stages and disables their buttons', async () => {
    const state = createInitialState()
    const wrapper = mount(BuildCatalog, {
      props: {
        buildings: state.buildings,
        resources: state.resources,
        potteryUse: state.potteryUse,
        queue: [],
        disabled: false,
        showKiln: false,
        check: () => ({ ok: true, reason: '' }),
      },
    })

    await wrapper.setProps({
      buildings: { ...state.buildings, sanLorenzoTerrace: 1 },
      check: (id) =>
        id === 'sanLorenzoTerrace'
          ? { ok: false, reason: '已达最高等级' }
          : { ok: true, reason: '' },
    })

    const firstStage = wrapper.find('.project .stage')
    expect(firstStage.text()).toContain('已完成')
    expect(firstStage.find('button').attributes('disabled')).toBeDefined()
  })
})
