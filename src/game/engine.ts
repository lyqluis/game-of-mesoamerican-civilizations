import { BUILDINGS, BUILD_QUEUE_CAPACITY, costsForLevel } from './buildings'
import {
  CARRY_FORESHADOW_AT,
  CHALLENGES,
  CIVILIZATION_TARGET,
  MONUMENTS,
  STRUCTURAL_UPGRADES,
  TOTAL_TURNS,
} from './constants'
import {
  addResources,
  canAfford,
  clamp,
  clampFavor,
  computeFavorDelta,
  computeProduction,
  computeSacrifice,
  disasterChance,
  favorBand,
  favorTrend,
  hasTech,
  housingPressure,
  laborCap,
  laborOutputPreview,
  laborOverflow,
  laborUsed,
  payResources,
  resourceCaps,
  ritualEfficiency,
  ritualForecast,
  toolEfficiency,
} from './formulas'
import { TECHS, techRequirementLabel, techRequirementMet } from './techs'
import {
  MAIN_TASKS,
  addChallenge,
  drawFavorEvent,
  mainNodeTitle,
  maybeOpenMayaGate,
  missingMainPrerequisites,
  monumentMaterialsDiscount,
  monumentToolsDiscount,
  queueEvent,
  queueGuidanceEvents,
  queueScheduledEvents,
  selectNextEvent,
} from './events'
import type {
  BuildId,
  BuildOrder,
  CivReportEntry,
  GameState,
  LaborKey,
  MonumentRoute,
  TechId,
  TurnPreview,
  TurnReport,
} from './types'

let uidCounter = 0

function nextUid(): string {
  uidCounter += 1
  return `order-${Date.now()}-${uidCounter}`
}

export function createBuildOrder(
  state: GameState,
  id: BuildId,
  paidCost?: BuildOrder['paidCost'],
): BuildOrder {
  return {
    uid: nextUid(),
    id,
    level: state.buildings[id] + 1,
    progress: 0,
    work: 0,
    ...(paidCost ? { paidCost } : {}),
  }
}

export function queueSlotsUsed(queue: BuildOrder[]): number {
  return queue.reduce((sum, order) => sum + BUILDINGS[order.id].slots, 0)
}

export function canStartBuild(state: GameState, id: BuildId): { ok: boolean; reason: string } {
  if (state.status !== 'playing') return { ok: false, reason: '时代已结束' }
  if (state.pendingMonument) return { ok: false, reason: '先完成巨石头像路线选择' }
  const def = BUILDINGS[id]
  if (!def.repeatable && state.buildings[id] >= (def.maxLevel ?? 1)) {
    return { ok: false, reason: '已达最高等级' }
  }
  if (state.queue.some((order) => order.id === id)) return { ok: false, reason: '已在队列中' }
  for (const requirement of def.requires ?? []) {
    if (state.buildings[requirement.id] < requirement.level) {
      return { ok: false, reason: `需先完成${BUILDINGS[requirement.id].name}` }
    }
  }
  if (def.requiresTask) {
    const missing = missingMainPrerequisites(state, def.requiresTask)
    if (missing.length > 0) {
      return {
        ok: false,
        reason: `需先完成主线：${missing.map((taskId) => mainNodeTitle(taskId)).join('、')}`,
      }
    }
  }
  if (def.hidden && id === 'kiln') {
    if (!hasTech(state, 'pottery')) return { ok: false, reason: '需要陶器烧制' }
    if (!state.potteryUse) return { ok: false, reason: '需要先选择陶器用途' }
  }
  if (queueSlotsUsed(state.queue) + def.slots > BUILD_QUEUE_CAPACITY) {
    return { ok: false, reason: `队列空间不足（需 ${def.slots} 格）` }
  }
  if (
    !canAfford(
      state.resources,
      costsForLevel(def, state.buildings[id] ?? 0, state.potteryUse, {
        monumentMaterialsDiscount: monumentMaterialsDiscount(state),
        monumentToolsDiscount: monumentToolsDiscount(state),
      }),
    )
  ) {
    return { ok: false, reason: '资源不足' }
  }
  return { ok: true, reason: '' }
}

export function startBuild(state: GameState, id: BuildId): GameState {
  const check = canStartBuild(state, id)
  if (!check.ok) return state
  const cost = costsForLevel(BUILDINGS[id], state.buildings[id] ?? 0, state.potteryUse, {
    monumentMaterialsDiscount: monumentMaterialsDiscount(state),
    monumentToolsDiscount: monumentToolsDiscount(state),
  })
  return {
    ...state,
    resources: payResources(state.resources, cost),
    queue: [...state.queue, createBuildOrder(state, id, cost)],
  }
}

export function cancelBuild(state: GameState, uid: string): GameState {
  if (state.status !== 'playing') return state
  const order = state.queue.find((item) => item.uid === uid)
  if (!order) return state
  const cost =
    order.paidCost ??
    costsForLevel(BUILDINGS[order.id], Math.max(0, order.level - 1), state.potteryUse, {
      monumentMaterialsDiscount: monumentMaterialsDiscount(state),
      monumentToolsDiscount: monumentToolsDiscount(state),
    })
  const caps = resourceCaps(state)
  const refunded = addResources(state.resources, cost)
  return {
    ...state,
    resources: {
      corn: Math.min(refunded.corn, caps.corn),
      materials: Math.min(refunded.materials, caps.materials),
      tools: Math.min(refunded.tools, caps.tools),
      knowledge: Math.min(refunded.knowledge, caps.knowledge),
    },
    queue: state.queue.filter((item) => item.uid !== uid),
  }
}

export function moveBuild(state: GameState, uid: string, direction: -1 | 1): GameState {
  const index = state.queue.findIndex((order) => order.uid === uid)
  if (index < 0) return state
  const target = index + direction
  if (target < 0 || target >= state.queue.length) return state
  const queue = [...state.queue]
  const [item] = queue.splice(index, 1)
  if (!item) return state
  queue.splice(target, 0, item)
  return { ...state, queue }
}

export function canBuyTech(state: GameState, id: TechId): { ok: boolean; reason: string } {
  if (state.status !== 'playing') return { ok: false, reason: '时代已结束' }
  if (state.techs.includes(id)) return { ok: false, reason: '已研究' }
  if (state.resources.knowledge < TECHS[id].cost) return { ok: false, reason: '知识不足' }
  if (!techRequirementMet(state, id)) {
    return { ok: false, reason: techRequirementLabel(state, id) }
  }
  return { ok: true, reason: '' }
}

export function buyTech(state: GameState, id: TechId): GameState {
  const check = canBuyTech(state, id)
  if (!check.ok) return state
  let next: GameState = {
    ...state,
    resources: {
      ...state.resources,
      knowledge: state.resources.knowledge - TECHS[id].cost,
    },
    techs: [...state.techs, id],
  }
  if (id === 'calendarSeed' && state.knowledgeEarned >= 10) {
    next = addChallenge(next, 'knowledgeFirst')
  }
  if (id === 'cornDomestication') {
    const caps = resourceCaps(next)
    next = {
      ...next,
      resources: {
        ...next.resources,
        corn: Math.min(caps.corn, next.resources.corn + 3),
      },
    }
  }
  if (id === 'rubber') {
    const caps = resourceCaps(next)
    next = {
      ...next,
      resources: {
        ...next.resources,
        tools: Math.min(caps.tools, next.resources.tools + 3),
      },
    }
  }
  if (id === 'jaguarArt') {
    next = { ...next, favor: clampFavor(next, next.favor + 2) }
  }
  if (id === 'monumentTransport') {
    if (next.buildings.monument >= 1) {
      const caps = resourceCaps(next)
      next = {
        ...next,
        resources: {
          ...next.resources,
          materials: Math.min(caps.materials, next.resources.materials + 2),
          tools: Math.min(caps.tools, next.resources.tools + 1),
        },
      }
    } else {
      next = {
        ...next,
        queue: next.queue.map((order) =>
          order.id === 'monument'
            ? {
                ...order,
                progress: Math.min(BUILDINGS.monument.progress, order.progress + 1),
              }
            : order,
        ),
      }
    }
  }
  if (TECHS[id].sideEvent) {
    next = queueEvent(next, TECHS[id].sideEvent, '科技研究完成')
  }
  return maybeOpenMayaGate(next)
}

export function chooseMonument(state: GameState, route: MonumentRoute): GameState {
  if (!state.pendingMonument || state.monumentRoute) return state
  return {
    ...state,
    monumentRoute: route,
    pendingMonument: false,
  }
}

export function previewTurn(state: GameState): TurnPreview {
  const production = computeProduction(state)
  const foodShortage = state.resources.corn + production.corn < production.foodConsumption
  const sacrifice = computeSacrifice(state, production)
  const favorDelta = computeFavorDelta(state, sacrifice)
  const favorAfter = clampFavor(state, state.favor + favorDelta)
  const caps = resourceCaps(state)
  const buildMultiplier = production.buildMultiplier
  let remainingWork =
    state.tempEffects.queueStallTurns > 0 ? 0 : state.labor.build * buildMultiplier
  const buildTurns = state.queue.map((order) => {
    const def = BUILDINGS[order.id]
    const needed = Math.max(0, def.progress - order.progress)
    const available = Math.max(0, remainingWork)
    remainingWork -= Math.min(available, needed)
    const perTurn = Math.max(1, state.labor.build * buildMultiplier)
    return {
      uid: order.uid,
      turns: needed <= available ? 0 : Math.ceil((needed - available) / perTurn),
    }
  })

  return {
    production,
    laborOutputs: laborOutputPreview(state, production),
    foodShortage,
    foodNet: (foodShortage ? 0 : production.corn - production.foodConsumption) - sacrifice.corn,
    materialsNet: production.materials - production.toolMaterialsUsed - sacrifice.materials,
    toolsNet: production.tools - production.toolMaintenance - sacrifice.tools,
    knowledgeNet: production.knowledge,
    ritualEfficiency: ritualEfficiency(state),
    ritualForecast: ritualForecast(state),
    resourceCaps: caps,
    sacrifice,
    favorDelta,
    favorAfter,
    favorBand: favorBand(favorAfter),
    favorTrend: favorTrend(state),
    disasterChance: disasterChance(state, favorAfter),
    laborValid: laborOverflow(state) === 0,
    housingPressure: housingPressure(state),
    toolShortage: production.toolShortage,
    populationDeltaHint: !foodShortage && state.population < state.housing ? 1 : 0,
    buildTurns,
  }
}

function structuralUpgradeCandidates(
  state: GameState,
  production: ReturnType<typeof computeProduction>,
): { id: (typeof STRUCTURAL_UPGRADES)[number]['id']; points: number }[] {
  const results: { id: (typeof STRUCTURAL_UPGRADES)[number]['id']; points: number }[] = []
  for (const upgrade of STRUCTURAL_UPGRADES) {
    if (state.structuralUpgrades.includes(upgrade.id)) continue
    const met =
      upgrade.id === 'populationChain'
        ? state.buildings.housing >= 1 && state.population >= 12
        : upgrade.id === 'agricultureChain'
          ? state.buildings.farmland >= 1 && production.corn >= 8
          : state.labor.workshop >= 1 && state.resources.tools >= 3
    if (met) results.push({ id: upgrade.id, points: upgrade.points })
  }
  return results
}

function tickTempEffects(state: GameState): GameState {
  const effects = state.tempEffects
  return {
    ...state,
    tempEffects: {
      ...effects,
      ritualEfficiency:
        effects.ritualEfficiency && effects.ritualEfficiency.turnsLeft > 1
          ? { ...effects.ritualEfficiency, turnsLeft: effects.ritualEfficiency.turnsLeft - 1 }
          : null,
      productionModifier:
        effects.productionModifier && effects.productionModifier.turnsLeft > 1
          ? {
              ...effects.productionModifier,
              turnsLeft: effects.productionModifier.turnsLeft - 1,
            }
          : null,
      laborPenalty:
        effects.laborPenalty && effects.laborPenalty.turnsLeft > 1
          ? { ...effects.laborPenalty, turnsLeft: effects.laborPenalty.turnsLeft - 1 }
          : null,
      altarDisabledTurns: Math.max(0, effects.altarDisabledTurns - 1),
      monumentDisabledTurns: Math.max(0, effects.monumentDisabledTurns - 1),
    },
  }
}

export function settleTurn(
  state: GameState,
  rng: () => number = Math.random,
): { state: GameState; report: TurnReport } {
  if (state.status !== 'playing') throw new Error('当前时代已结束')
  if (state.currentEvent) throw new Error('请先处理当前事件')
  if (state.pendingEvents.some((event) => event.deferred)) throw new Error('请先处理待决事件')
  if (state.pendingMonument) throw new Error('请先完成巨石头像路线选择')

  const turn = state.turn
  const production = computeProduction(state)
  const caps = resourceCaps(state)
  const notes: string[] = []
  const resources = { ...state.resources }

  const foodAvailable = resources.corn + production.corn
  const foodShortage = foodAvailable < production.foodConsumption
  if (foodShortage) {
    resources.corn = 0
  } else {
    resources.corn = foodAvailable - production.foodConsumption
  }

  resources.materials = resources.materials + production.materials - production.toolMaterialsUsed
  const toolsAvailable = resources.tools + production.tools
  const toolShortage = toolsAvailable < production.toolMaintenance
  const maintenanceApplied = Math.min(production.toolMaintenance, toolsAvailable)
  resources.tools = toolsAvailable - maintenanceApplied
  resources.knowledge = Math.min(caps.knowledge, resources.knowledge + production.knowledge)
  const knowledgeGained = Math.max(0, resources.knowledge - state.resources.knowledge)

  const sacrifice = computeSacrifice(state, production)
  resources.corn = Math.max(0, resources.corn - sacrifice.corn)
  resources.materials = Math.max(0, resources.materials - sacrifice.materials)
  resources.tools = Math.max(0, resources.tools - sacrifice.tools)
  resources.corn = Math.min(caps.corn, resources.corn)
  resources.materials = Math.min(caps.materials, resources.materials)
  resources.tools = Math.min(caps.tools, resources.tools)

  let favor = clampFavor(state, state.favor + computeFavorDelta(state, sacrifice))
  let next: GameState = {
    ...state,
    resources,
    favor,
    knowledgeEarned: state.knowledgeEarned + knowledgeGained,
    potteryToolFraction: production.potteryToolFractionAfter,
    flags: { ...state.flags, buildCompletedThisTurn: false },
    tempEffects: {
      ...state.tempEffects,
      queueStallTurns: Math.max(0, state.tempEffects.queueStallTurns - 1),
    },
  }
  next = maybeOpenMayaGate(next)

  const report: TurnReport = {
    turn,
    production,
    foodShortage,
    toolShortage,
    sacrifice,
    favorDelta: 0,
    favorAfter: favor,
    favorBand: favorBand(favor),
    disaster: null,
    favorEvent: null,
    builds: [],
    completedBuilds: [],
    events: state.eventLog.filter((entry) => entry.turn === turn),
    structuralUpgrades: [],
    challenges: [],
    civilizationDelta: 0,
    civilizationAfter: next.civilization,
    knowledgeGained,
    populationDelta: 0,
    notes,
    eraEnded: false,
    eraSuccess: false,
  }

  let remainingBuildWork =
    state.tempEffects.queueStallTurns > 0 ? 0 : state.labor.build * production.buildMultiplier
  if (state.tempEffects.queueStallTurns > 0) {
    notes.push('洪水后的工地尚未恢复，建造队列本回合空转。')
  }
  const queue: BuildOrder[] = []

  for (const order of next.queue) {
    if (remainingBuildWork <= 0) {
      queue.push(order)
      continue
    }
    const def = BUILDINGS[order.id]
    const needed = Math.max(0, def.progress - order.progress)
    const applied = Math.min(remainingBuildWork, needed)
    remainingBuildWork -= applied
    const progress = order.progress + applied
    const updated: BuildOrder = { ...order, progress, work: order.work + applied }

    if (progress >= def.progress) {
      const completedBuildings = {
        ...next.buildings,
        [order.id]: Math.max(next.buildings[order.id], order.level),
      }
      next = {
        ...next,
        buildings: completedBuildings,
        flags: { ...next.flags, buildCompletedThisTurn: true },
      }
      if (order.id === 'housing') next = { ...next, housing: next.housing + 3 }
      if (order.id === 'kiln') {
        notes.push('陶窑落成：工具产出提高，但仍受工具加成上限约束。')
      }
      if (order.id === 'sanLorenzoHearth') {
        notes.push('圣洛伦佐建筑群建成，祭坛 I 生效。')
      }
      if (order.id === 'monument') {
        next = { ...next, pendingMonument: true }
        notes.push('巨石头像落成，等待选择路线。')
      }
      if (order.id === 'priestHouse') {
        next = queueEvent(next, 'priestMural', '萨满屋 I 完成')
      }
      report.completedBuilds.push(order.id)
      report.builds.push({
        id: order.id,
        level: updated.level,
        added: applied,
        completed: true,
      })
    } else {
      queue.push(updated)
      report.builds.push({
        id: order.id,
        level: updated.level,
        added: applied,
        completed: false,
      })
    }
  }
  next = { ...next, queue }

  const foodShortageStreak = foodShortage ? next.flags.foodShortageStreak + 1 : 0
  next = {
    ...next,
    flags: {
      ...next.flags,
      noFoodShortageStreak: foodShortage ? 0 : next.flags.noFoodShortageStreak + 1,
      foodShortageStreak,
    },
  }

  if (!foodShortage && next.population < next.housing) {
    next = { ...next, population: next.population + 1 }
  } else if (foodShortageStreak >= 2 && next.population > 1) {
    next = { ...next, population: next.population - 1 }
    notes.push('连续食物缺口，人口 -1。')
  }

  const upgrades = structuralUpgradeCandidates(next, production)
  for (const upgrade of upgrades) {
    const def = STRUCTURAL_UPGRADES.find((item) => item.id === upgrade.id)
    if (!def) continue
    next = {
      ...next,
      structuralUpgrades: [...next.structuralUpgrades, upgrade.id],
      civilization: next.civilization + upgrade.points,
    }
    const entry: CivReportEntry = {
      label: def.name,
      points: upgrade.points,
      detail: def.requirement,
    }
    report.structuralUpgrades.push(entry)
  }
  next = maybeOpenMayaGate(next)

  const highSacrificeReady = sacrifice.value > 0 && ritualEfficiency(state, turn) >= 1.2

  if (!next.flags.carryForeshadowed && next.knowledgeEarned >= CARRY_FORESHADOW_AT) {
    next = { ...next, flags: { ...next.flags, carryForeshadowed: true } }
    notes.push('累计知识达到 20，萨满注意到点与杠的计数传统。')
  }

  next = tickTempEffects(next)
  const drawn = drawFavorEvent(next, rng)
  next = drawn.state
  favor = next.favor
  if (drawn.entry) {
    report.favorEvent = drawn.entry
  }
  if (highSacrificeReady && next.omenCount >= 1) {
    next = addChallenge(next, 'highSacrifice')
    next = maybeOpenMayaGate(next)
    notes.push('完成高 E 献祭挑战，将在主线完成时结算。')
  }
  report.favorDelta = favor - state.favor
  report.favorAfter = favor
  report.favorBand = favorBand(favor)
  report.civilizationDelta = next.civilization - state.turnStartCivilization
  report.civilizationAfter = next.civilization
  report.populationDelta = next.population - state.population
  report.challenges = next.challenges.map((id) => {
    const def = CHALLENGES.find((item) => item.id === id)
    return { label: def?.name ?? id, points: def?.points ?? 0, detail: def?.requirement }
  })
  report.notes = notes

  const mainComplete = next.mainChain.completed.includes('firstDate')
  const targetReached = next.civilization >= CIVILIZATION_TARGET
  const gateAlreadyOpened =
    next.flags.mayaGateDeferred ||
    next.pendingEvents.some((event) => event.id === 'mayaGate') ||
    next.currentEvent?.id === 'mayaGate'
  const eraFailed =
    !gateAlreadyOpened && next.turn >= TOTAL_TURNS && !(mainComplete && targetReached)

  if (eraFailed) {
    next = {
      ...next,
      status: 'eraEnd',
      eraSuccess: false,
      eraFailureReason: mainComplete
        ? `文明点不足 ${CIVILIZATION_TARGET}（当前 ${Math.round(next.civilization)}）`
        : '主线未在 20 回合内完成',
    }
    report.eraEnded = true
    report.eraSuccess = false
  } else {
    next = {
      ...next,
      turn: turn + 1,
      turnStartCivilization: next.civilization,
    }
    next = queueScheduledEvents(next)
    next = queueGuidanceEvents(next)
    next = selectNextEvent(next)
  }

  next = { ...next, turnReports: [...(next.turnReports ?? []), report] }
  return { state: next, report }
}

export function setLabor(state: GameState, key: LaborKey, value: number): GameState {
  const cap = laborCap(state)
  const others = laborUsed(state) - state.labor[key]
  const clamped = clamp(Math.round(value), 0, Math.max(0, cap - others))
  return { ...state, labor: { ...state.labor, [key]: clamped } }
}

export function resetLabor(state: GameState): GameState {
  return {
    ...state,
    labor: { farm: 0, gather: 0, workshop: 0, build: 0, priest: 0 },
  }
}

export function autoBalanceLabor(state: GameState): GameState {
  const cap = laborCap(state)
  const base = {
    farm: Math.floor(cap * 0.4),
    gather: Math.floor(cap * 0.2),
    workshop: Math.floor(cap * 0.2),
    build: Math.floor(cap * 0.1),
    priest: 0,
  }
  base.priest = Math.max(0, cap - base.farm - base.gather - base.workshop - base.build)
  return { ...state, labor: base }
}

export const MONUMENT_OPTIONS = Object.values(MONUMENTS)
export const TOOL_EFFICIENCY = toolEfficiency
export const MAIN_NODE_COUNT = MAIN_TASKS.length

export {
  chooseEvent,
  deferCurrentEvent,
  enterMaya,
  enterMayaFromRecord,
  getEventChoices,
  maybeOpenMayaGate,
  queueEvent,
  queueScheduledEvents,
  reopenDeferredEvent,
  selectNextEvent,
} from './events'
