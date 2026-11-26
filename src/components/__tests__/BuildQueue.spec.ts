import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import BuildQueue from '../game/BuildQueue.vue'
import { startBuild } from '@/game/engine'
import { createInitialState } from '@/game/initialState'

describe('BuildQueue', () => {
  it('emits cancel for the clicked order', async () => {
    const initial = createInitialState()
    initial.resources.materials = 20
    initial.resources.tools = 5
    const state = startBuild(initial, 'housing')
    const order = state.queue[0]!
    const wrapper = mount(BuildQueue, {
      props: {
        queue: state.queue,
        slotsUsed: 1,
        slotsTotal: 3,
        buildLabor: 1,
      },
    })

    await wrapper.get('button[aria-label="取消建造住房 I"]').trigger('click')

    expect(wrapper.emitted('cancel')?.[0]).toEqual([order.uid])
  })
})
