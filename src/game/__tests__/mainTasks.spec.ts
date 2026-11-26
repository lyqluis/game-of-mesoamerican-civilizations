import { describe, expect, it } from 'vitest'
import { createInitialState } from '@/game/initialState'
import type { MainNodeId } from '@/game/types'
import { GUIDANCE_EVENTS } from '../events/definitions/guidance'
import { MAIN_TASKS, triggerForMainNode } from '../events/definitions/mainTasks'

function node(id: MainNodeId) {
  const found = MAIN_TASKS.find((item) => item.id === id)
  if (!found) throw new Error(`missing main node: ${id}`)
  return found
}

function guidance(id: string) {
  const found = GUIDANCE_EVENTS.find((item) => item.id === id)
  if (!found) throw new Error(`missing guidance: ${id}`)
  return found
}

describe('main task copy 3.15', () => {
  it('updates node 3 history periodization', () => {
    const text = node('sanLorenzo').history?.text ?? ''
    expect(text).toContain('约公元前1600年起')
    expect(text).toContain('约公元前1400年—前1200年')
    expect(text).toContain('约公元前1200年—前900年')
  })

  it('merges the jade pit into node 5', () => {
    const laVenta = node('laVenta')
    const text = laVenta.history?.text ?? ''
    expect(text).toContain('4号祭祀坑')
    expect(text).toContain('16尊玉人')
    expect(laVenta.trigger).toContain('拉文塔大金字塔')
    expect(laVenta.choices(createInitialState())[0]?.label).toBe('集中扩建大金字塔与玉器祭祀坑')
  })

  it('requires the La Venta pyramid to trigger node 5', () => {
    const state = createInitialState()
    state.mainChain = {
      ...state.mainChain,
      completed: ['settlement', 'sanLorenzo', 'termination'],
    }

    expect(triggerForMainNode(state, 'laVenta')).toBe(false)
    state.buildings.laVentaPyramid = 1
    expect(triggerForMainNode(state, 'laVenta')).toBe(true)
  })

  it('uses the late transition copy for node 6', () => {
    const theater = node('theater')
    expect(theater.title).toBe('分散的继承者')
    expect(theater.history?.text).toContain('Epi-Olmec')
    expect(theater.choices(createInitialState()).map((choice) => choice.label)).toEqual([
      '西迁特雷斯萨波特斯，带走圣物',
      '留在拉文塔，让玉料继续流通',
      '只带象征性玉斧西行',
    ])
  })

  it('updates node 4 and node 7 choice labels', () => {
    expect(
      node('termination')
        .choices(createInitialState())
        .map((choice) => choice.label),
    ).toEqual([
      '镇压叛乱，疏浚河道，修复纪念碑',
      '主持仪式性终止，东迁拉文塔',
      '放任暴力与河道改道',
    ])
    expect(node('firstDate').trigger).toContain('分散的继承者')
    expect(node('firstDate').choices(createInitialState())[1]?.label).toBe('刻下长计历与零的符号')
  })

  it('updates guidance copy for the late game', () => {
    expect(guidance('jadeCacheMissing').title).toBe('为迁徙留出建材')
    expect(guidance('firstDateMissing').description).toContain('长计历与零的符号')
  })
})
