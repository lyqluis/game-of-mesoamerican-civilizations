import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import DevPanel from '../dev/DevPanel.vue'
import { useGameStore } from '@/stores/game'

function findButton(wrapper: ReturnType<typeof mount>, label: string) {
  return wrapper.findAll('button').find((button) => button.text() === label)
}

describe('DevPanel', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('renders the development sections', () => {
    const wrapper = mount(DevPanel)

    expect(wrapper.text()).toContain('开发者工具')
    expect(wrapper.text()).toContain('快捷恢复')
    expect(wrapper.text()).toContain('资源')
    expect(wrapper.text()).toContain('科技')
    expect(wrapper.text()).toContain('存档导入导出')
  })

  it('updates resources through the store', async () => {
    const wrapper = mount(DevPanel)
    const store = useGameStore()
    const input = wrapper.get('input[aria-label="玉米"]')

    await input.setValue('20')
    await input.trigger('change')

    expect(store.state.resources.corn).toBe(20)
  })

  it('toggles techs through the store', async () => {
    const wrapper = mount(DevPanel)
    const store = useGameStore()

    await wrapper.get('input[aria-label="陶器烧制"]').setValue(true)

    expect(store.state.techs).toContain('pottery')
  })

  it('runs quick recovery commands', async () => {
    const wrapper = mount(DevPanel)
    const store = useGameStore()

    await findButton(wrapper, '补满资源')!.trigger('click')

    expect(store.state.resources.corn).toBe(store.preview.resourceCaps.corn)
    expect(wrapper.text()).toContain('已执行：补满资源')
  })

  it('takes and restores a snapshot', async () => {
    const wrapper = mount(DevPanel)
    const store = useGameStore()
    store.state.resources.corn = 7

    await findButton(wrapper, '保存快照')!.trigger('click')
    store.devControl({ type: 'resource', key: 'corn', value: 30 })
    await findButton(wrapper, '恢复快照')!.trigger('click')

    expect(store.state.resources.corn).toBe(7)
    expect(wrapper.text()).toContain('已恢复快照')
  })

  it('triggers an arbitrary event', async () => {
    const wrapper = mount(DevPanel)
    const store = useGameStore()

    await wrapper.get('select[aria-label="选择要触发的事件"]').setValue('cornDomestication')
    await findButton(wrapper, '立即触发')!.trigger('click')

    expect(store.currentEvent?.id).toBe('cornDomestication')
    expect(wrapper.text()).toContain('已触发所选事件')
  })
})
