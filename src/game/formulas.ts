import { BUILDINGS, isSanLorenzoCoreBuilt } from './buildings'
import {
  ALTAR_FAVOR_CAP_BONUS,
  BASE_FAVOR_CAP,
  BASE_RESOURCE_CAPS,
  FAVOR_BANDS,
  HIGH_RITUAL_THRESHOLD,
  KILN_SOFT_CAP,
  MONUMENTS,
  TOTAL_TURNS,
} from './constants'
import type {
  FavorBand,
  FavorTrend,
  GameState,
  LaborKey,
  LaborOutputPreview,
  ProductionResult,
  ResourceKey,
  Resources,
  SacrificeResult,
  TechId,
} from './types'

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10
}

export function hasTech(state: GameState, id: TechId): boolean {
  return state.techs.includes(id)
}

export function housingPressure(state: GameState): boolean {
  return state.population >= state.housing
}

export function laborCap(state: GameState): number {
  return Math.min(state.population, state.housing + 2)
}

export function laborUsed(state: GameState): number {
  return (
    state.labor.farm +
    state.labor.gather +
    state.labor.workshop +
    state.labor.build +
    state.labor.priest
  )
}

export function laborOverflow(state: GameState): number {
  return Math.max(0, laborUsed(state) - laborCap(state))
}

export function resourceCaps(state: GameState): Record<ResourceKey, number> {
  return {
    ...BASE_RESOURCE_CAPS,
    corn:
      BASE_RESOURCE_CAPS.corn +
      (hasTech(state, 'cornDomestication') ? 5 : 0) +
      (state.potteryUse === 'storage' ? 10 : 0),
  }
}

export function favorCap(state: GameState): number {
  const altarActive =
    isSanLorenzoCoreBuilt(state.buildings) && state.tempEffects.altarDisabledTurns <= 0
  return BASE_FAVOR_CAP + (altarActive ? ALTAR_FAVOR_CAP_BONUS : 0)
}

export function clampFavor(state: GameState, value: number): number {
  return clamp(value, 0, favorCap(state))
}

export function kilnSoftCap(state: GameState): number {
  if (state.potteryUse === 'storage') return KILN_SOFT_CAP.storage
  if (state.potteryUse === 'tools') return KILN_SOFT_CAP.tools
  return KILN_SOFT_CAP.default
}

export function kilnToolBonus(state: GameState): number {
  return Math.min(state.buildings.kiln, kilnSoftCap(state))
}

export function monumentEffectMultiplier(state: GameState): number {
  if (state.flags.monumentRouteDisabled || state.tempEffects.monumentDisabledTurns > 0) return 0
  const empowered = state.flags.monumentEmpowered ? 1.5 : 1
  return empowered * (hasTech(state, 'monumentTransport') ? 1.2 : 1)
}

export function favorTrend(state: GameState): FavorTrend {
  const production = computeProduction(state)
  const sacrifice = computeSacrifice(state, production)
  const delta = computeFavorDelta(state, sacrifice)
  if (delta > 0.5) return 'up'
  if (delta < -0.5) return 'down'
  return 'flat'
}

export function toolEfficiency(state: GameState): number {
  return Math.min(Math.max(0, state.resources.tools) * 0.02, 0.2)
}

export function ritualBaseEfficiency(turn: number): number {
  if (turn === 3 || turn === 12) return 1.3
  if ((turn >= 7 && turn <= 9) || (turn >= 16 && turn <= 18)) return 0.7
  return 1
}

export function ritualEfficiency(state: GameState, turn = state.turn): number {
  const temporary = state.tempEffects.ritualEfficiency
  const temporaryBonus = temporary && temporary.turnsLeft > 0 ? temporary.amount : 0
  return (
    ritualBaseEfficiency(turn) +
    (isSanLorenzoCoreBuilt(state.buildings) && state.tempEffects.altarDisabledTurns <= 0
      ? 0.05
      : 0) +
    temporaryBonus
  )
}

export function ritualForecast(state: GameState) {
  const temporary = state.tempEffects.ritualEfficiency
  return Array.from({ length: 3 }, (_, index) => {
    const turn = state.turn + index
    const temporaryBonus = temporary && temporary.turnsLeft > index ? temporary.amount : 0
    const efficiency =
      ritualBaseEfficiency(turn) +
      (isSanLorenzoCoreBuilt(state.buildings) && state.tempEffects.altarDisabledTurns <= 0
        ? 0.05
        : 0) +
      temporaryBonus
    return { turn, efficiency: round1(efficiency) }
  })
}

export type RitualBand = 'high' | 'normal' | 'low'

export const RITUAL_BAND_LABELS: Record<RitualBand, string> = {
  high: '吉期',
  normal: '平期',
  low: '衰期',
}

export function ritualBand(efficiency: number): RitualBand {
  if (efficiency >= HIGH_RITUAL_THRESHOLD) return 'high'
  if (efficiency >= 1) return 'normal'
  return 'low'
}

export function ritualBandLabel(state: GameState, turn = state.turn): string {
  return RITUAL_BAND_LABELS[ritualBand(ritualEfficiency(state, turn))]
}

/** 下一个吉期回合（只算历法基线与祭坛，不计临时效果）。 */
export function nextRitualPeak(state: GameState, fromTurn = state.turn): number | null {
  const altar =
    isSanLorenzoCoreBuilt(state.buildings) && state.tempEffects.altarDisabledTurns <= 0 ? 0.05 : 0
  for (let turn = fromTurn + 1; turn <= TOTAL_TURNS; turn += 1) {
    if (ritualBaseEfficiency(turn) + altar >= HIGH_RITUAL_THRESHOLD) return turn
  }
  return null
}

export function favorBand(favor: number): FavorBand {
  if (favor > 50) return 'safe'
  if (favor >= 35) return 'warn'
  return 'danger'
}

export function disasterChance(state: GameState, favor = state.favor): number {
  const band = favorBand(favor)
  if (band === 'safe') return 0
  if (state.favorEvents.premonitionTurns > 0) return 0.6
  return FAVOR_BANDS[band].chance
}

export function foodConsumption(state: GameState): number {
  return Math.round(state.population * 0.4) + (hasTech(state, 'calendarSeed') ? 1 : 0)
}

export function productionMultipliers(state: GameState) {
  const route = state.monumentRoute
  const monument = monumentEffectMultiplier(state)
  const modifier =
    state.tempEffects.productionModifier && state.tempEffects.productionModifier.turnsLeft > 0
      ? state.tempEffects.productionModifier
      : null
  const farmBase = hasTech(state, 'cornDomestication')
    ? state.flags.cornDomesticationSpecialized
      ? 1.8
      : 1.65
    : 1.5
  const farm =
    (1 + state.buildings.farmland * 0.25 + (route === 'ballplayer' ? 0.15 * monument : 0)) *
    (1 + (modifier?.farm ?? 0))
  const materials =
    (1 + state.buildings.gathering * 0.1 + (route === 'trophy' ? 0.2 * monument : 0)) *
    (1 + (modifier?.materials ?? 0))
  const knowledge = (1 + state.buildings.priestHouse * 0.25) * (1 + (modifier?.knowledge ?? 0))
  const build = route === 'ruler' ? 1 + 0.25 * monument : 1
  return { farmBase, farm, materials, knowledge, build }
}

export function effectiveLabor(state: GameState, key: LaborKey): number {
  const penalty =
    state.tempEffects.laborPenalty && state.tempEffects.laborPenalty.turnsLeft > 0
      ? state.tempEffects.laborPenalty[key]
      : 0
  return Math.max(0, state.labor[key] - penalty)
}

export function computeProduction(state: GameState): ProductionResult {
  const cap = laborCap(state)
  const used = laborUsed(state)
  const toolEff = toolEfficiency(state)
  const mult = productionMultipliers(state)
  const caps = resourceCaps(state)

  const workshopLabor = effectiveLabor(state, 'workshop')
  const toolPotential = Math.floor(workshopLabor / 2)
  const materialsProduced = effectiveLabor(state, 'gather') * 1.8 * mult.materials * (1 + toolEff)
  const materialsAvailable = state.resources.materials + materialsProduced
  const toolsRoom = Math.max(0, caps.tools - (state.resources.tools - 1))
  const toolsFromWorkshop = Math.max(
    0,
    Math.min(toolPotential, Math.floor(materialsAvailable), toolsRoom),
  )
  // 陶窑工具补位：不消耗建材，且不突破工具上限。
  const kilnBonus = workshopLabor >= 2 ? kilnToolBonus(state) : 0
  const potteryToolProgress =
    workshopLabor >= 2 && hasTech(state, 'pottery')
      ? state.potteryToolFraction + 0.5
      : state.potteryToolFraction
  const potteryToolGain = Math.floor(potteryToolProgress)
  const potteryToolFractionAfter = potteryToolProgress - potteryToolGain
  const toolsPotential = toolsFromWorkshop + kilnBonus + potteryToolGain
  const toolsMade = Math.min(toolsPotential, toolsRoom)
  const toolCapTruncated = toolsPotential > toolsRoom
  const toolEfficiencyActive = state.resources.tools >= 1
  const toolShortage = state.resources.tools + toolsMade < 1

  const corn = effectiveLabor(state, 'farm') * mult.farmBase * mult.farm * (1 + toolEff)
  const knowledge =
    effectiveLabor(state, 'priest') * 0.6 * mult.knowledge +
    (hasTech(state, 'calendarSeed') ? 0.5 : 0)

  return {
    corn,
    materials: materialsProduced,
    tools: toolsMade,
    knowledge,
    foodConsumption: foodConsumption(state),
    toolMaintenance: 1,
    toolMaterialsUsed: toolsFromWorkshop,
    baseTools: toolsFromWorkshop,
    potteryToolGain,
    potteryToolFractionAfter,
    kilnTools: kilnBonus,
    toolCapTruncated,
    toolShortage,
    toolEfficiency: toolEff,
    toolEfficiencyActive,
    buildMultiplier: mult.build,
    laborCap: cap,
    laborUsed: used,
    laborIdle: Math.max(0, cap - used),
  }
}

export function laborOutputPreview(
  state: GameState,
  production: ProductionResult = computeProduction(state),
): Record<LaborKey, LaborOutputPreview> {
  const penalty =
    state.tempEffects.laborPenalty && state.tempEffects.laborPenalty.turnsLeft > 0
      ? state.tempEffects.laborPenalty
      : null
  const joinDetail = (...parts: (string | false)[]) => parts.filter(Boolean).join(' · ')
  const toolDetail =
    production.toolEfficiency > 0 ? `工具效率 +${Math.round(production.toolEfficiency * 100)}%` : ''
  const workshopLabor = effectiveLabor(state, 'workshop')
  const kilnBonus = workshopLabor >= 2 ? kilnToolBonus(state) : 0
  const workshopDetail = joinDetail(
    workshopLabor > 0 ? `耗建材 ${production.toolMaterialsUsed}` : '未分配劳动力',
    kilnBonus > 0 ? `陶窑 +${kilnBonus}` : '',
    production.potteryToolGain > 0 ? `陶器 +${production.potteryToolGain}` : '',
    workshopLabor >= 2 && hasTech(state, 'pottery')
      ? `陶器累计 ${production.potteryToolFractionAfter.toFixed(1)}`
      : '',
    production.toolCapTruncated ? '工具上限截断' : '',
    workshopLabor > 0 && workshopLabor < 2 && kilnBonus === 0 ? '每 2 劳动产 1 工具' : '',
    (penalty?.workshop ?? 0) > 0 ? `临时劳动 -${penalty?.workshop}` : '',
  )
  const stalled = state.tempEffects.queueStallTurns > 0
  const buildTarget = state.queue[0]
  const buildDetail = stalled
    ? '工地停摆'
    : buildTarget
      ? joinDetail(
          `第 1 项 ${BUILDINGS[buildTarget.id].name}`,
          production.buildMultiplier > 1
            ? `建造加成 +${Math.round((production.buildMultiplier - 1) * 100)}%`
            : '',
        )
      : '建造队列空闲'
  const priestDetail = joinDetail(
    state.buildings.priestHouse > 0
      ? `萨满屋 +${Math.round(state.buildings.priestHouse * 25)}%`
      : '',
    hasTech(state, 'calendarSeed') ? '历法雏形 +0.5' : '',
    (penalty?.priest ?? 0) > 0 ? `临时劳动 -${penalty?.priest}` : '',
  )

  return {
    farm: {
      label: '玉米',
      amount: production.corn,
      detail: joinDetail(toolDetail, (penalty?.farm ?? 0) > 0 ? `临时劳动 -${penalty?.farm}` : ''),
    },
    gather: {
      label: '建材',
      amount: production.materials,
      detail: joinDetail(
        toolDetail,
        (penalty?.gather ?? 0) > 0 ? `临时劳动 -${penalty?.gather}` : '',
      ),
    },
    workshop: { label: '工具', amount: production.tools, detail: workshopDetail },
    build: {
      label: '建造进度',
      amount: stalled || !buildTarget ? 0 : state.labor.build * production.buildMultiplier,
      detail: buildDetail,
    },
    priest: { label: '知识', amount: production.knowledge, detail: priestDetail },
  }
}

export function computeSacrifice(state: GameState, production: ProductionResult): SacrificeResult {
  const ratio = clamp(state.sacrificeRatio, 0, 1)
  const route = state.monumentRoute
  const multiplier = monumentEffectMultiplier(state)
  const conversion = {
    corn: 1 + (route === 'ballplayer' ? 0.3 * multiplier : 0),
    materials: 1 + (route === 'trophy' ? 0.3 * multiplier : 0),
    tools: 1 + (route === 'ruler' ? 0.3 * multiplier : 0),
  }

  const cornPool = Math.max(0, production.corn - production.foodConsumption)
  const materialsPool = Math.max(0, production.materials - production.toolMaterialsUsed)
  const toolsPool = Math.max(0, production.tools - production.toolMaintenance)

  const corn = Math.min(Math.round(ratio * cornPool), Math.floor(cornPool))
  const materials = Math.min(Math.round(ratio * materialsPool), Math.floor(materialsPool))
  const tools = Math.min(Math.round(ratio * toolsPool), Math.floor(toolsPool))
  const baseValue =
    corn * conversion.corn + materials * 1.1 * conversion.materials + tools * 2 * conversion.tools
  const value = baseValue * (hasTech(state, 'jaguarArt') ? 1.15 : 1)

  return { corn, materials, tools, value }
}

export function computeFavorDelta(state: GameState, sacrifice: SacrificeResult): number {
  const altarBonus =
    isSanLorenzoCoreBuilt(state.buildings) &&
    state.tempEffects.altarDisabledTurns <= 0 &&
    sacrifice.value > 0
      ? 1
      : 0
  const calendarBonus =
    hasTech(state, 'calendarSeed') && sacrifice.value > 0 && ritualEfficiency(state) >= 1.2 ? 1 : 0
  return -7 + sacrifice.value * 2 * ritualEfficiency(state) + altarBonus + calendarBonus
}

export function addResources(resources: Resources, delta: Partial<Resources>): Resources {
  return {
    corn: resources.corn + (delta.corn ?? 0),
    materials: resources.materials + (delta.materials ?? 0),
    tools: resources.tools + (delta.tools ?? 0),
    knowledge: resources.knowledge + (delta.knowledge ?? 0),
  }
}

export function canAfford(resources: Resources, cost: Partial<Resources>): boolean {
  return (Object.keys(cost) as ResourceKey[]).every((key) => resources[key] >= (cost[key] ?? 0))
}

export function payResources(resources: Resources, cost: Partial<Resources>): Resources {
  return {
    corn: resources.corn - (cost.corn ?? 0),
    materials: resources.materials - (cost.materials ?? 0),
    tools: resources.tools - (cost.tools ?? 0),
    knowledge: resources.knowledge - (cost.knowledge ?? 0),
  }
}

export function missingResources(resources: Resources, cost: Partial<Resources>): string[] {
  return (Object.keys(cost) as ResourceKey[])
    .filter((key) => resources[key] < (cost[key] ?? 0))
    .map((key) => key)
}

export function routeConversion(state: GameState): 'corn' | 'materials' | 'tools' {
  return state.monumentRoute ? MONUMENTS[state.monumentRoute].conversion : 'corn'
}

export function laborSummary(labor: GameState['labor']): string {
  const keys: LaborKey[] = ['farm', 'gather', 'workshop', 'build', 'priest']
  return keys.map((key) => `${key}:${labor[key]}`).join(' ')
}

export function percent(value: number, digits = 0): string {
  return `${(value * 100).toFixed(digits)}%`
}
