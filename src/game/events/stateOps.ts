import { RESOURCE_LABELS } from '../constants'
import { addResources, clamp, clampFavor, payResources, resourceCaps } from '../formulas'
import type { GameState, Resources } from '../types'

export function grantResources(state: GameState, delta: Partial<Resources>): GameState {
  const caps = resourceCaps(state)
  const resources = addResources(state.resources, delta)
  resources.corn = clamp(resources.corn, 0, caps.corn)
  resources.materials = clamp(resources.materials, 0, caps.materials)
  resources.tools = clamp(resources.tools, 0, caps.tools)
  resources.knowledge = clamp(resources.knowledge, 0, caps.knowledge)
  const knowledgeGained = Math.max(0, resources.knowledge - state.resources.knowledge)
  return {
    ...state,
    resources,
    knowledgeEarned: state.knowledgeEarned + knowledgeGained,
  }
}

export function spendResources(state: GameState, cost: Partial<Resources>): GameState {
  return { ...state, resources: payResources(state.resources, cost) }
}

export function addBuildProgress(state: GameState, amount: number): GameState {
  if (state.queue.length === 0) return state
  const queue = state.queue.map((order) => ({ ...order }))
  const order = queue[0]
  if (!order) return state
  order.progress += amount
  order.work += amount
  return { ...state, queue }
}

export function addFavor(state: GameState, amount: number): GameState {
  return { ...state, favor: clampFavor(state, state.favor + amount) }
}

export function addCivilization(state: GameState, amount: number): GameState {
  return { ...state, civilization: Math.max(0, state.civilization + amount) }
}

export function missingLabel(state: GameState, cost: Partial<Resources>): string {
  const missing = (Object.keys(cost) as (keyof Resources)[])
    .filter((key) => state.resources[key] < (cost[key] ?? 0))
    .map((key) => RESOURCE_LABELS[key])
  return missing.length > 0 ? `缺少${missing.join('、')}` : ''
}
