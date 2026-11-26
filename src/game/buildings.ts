import type { BuildId, BuildingLevels, MainNodeId, ResourceKey } from './types'

export const BUILD_QUEUE_CAPACITY = 3

export const INITIAL_BUILDINGS: BuildingLevels = {
  housing: 0,
  farmland: 0,
  gathering: 0,
  sanLorenzoTerrace: 0,
  sanLorenzoDrainage: 0,
  sanLorenzoHearth: 0,
  priestHouse: 0,
  monument: 0,
  laVentaPyramid: 0,
  kiln: 0,
}

export interface BuildRequirement {
  id: BuildId
  level: number
}

export interface BuildDefinition {
  id: BuildId
  name: string
  description: string
  icon: string
  costs: Partial<Record<ResourceKey, number>>
  costGrowth?: Partial<Record<ResourceKey, number>>
  progress: number
  slots: number
  repeatable?: boolean
  maxLevel?: number
  effect: string
  hidden?: boolean
  requires?: BuildRequirement[]
  requiresTask?: MainNodeId
}

export const SAN_LORENZO_CORE_STAGE_IDS = [
  'sanLorenzoTerrace',
  'sanLorenzoDrainage',
  'sanLorenzoHearth',
] as const satisfies readonly BuildId[]

export const SAN_LORENZO_STAGE_IDS = [
  ...SAN_LORENZO_CORE_STAGE_IDS,
  'monument',
] as const satisfies readonly BuildId[]

export const SAN_LORENZO_PROJECT = {
  name: '圣洛伦佐建筑群',
  icon: '🗿',
  stageIds: SAN_LORENZO_STAGE_IDS,
} as const

export function sanLorenzoStagesBuilt(buildings: BuildingLevels): number {
  return SAN_LORENZO_STAGE_IDS.filter((id) => buildings[id] >= 1).length
}

export function isSanLorenzoCoreBuilt(buildings: BuildingLevels): boolean {
  return SAN_LORENZO_CORE_STAGE_IDS.every((id) => buildings[id] >= 1)
}

export function isSanLorenzoBuilt(buildings: BuildingLevels): boolean {
  return sanLorenzoStagesBuilt(buildings) === SAN_LORENZO_STAGE_IDS.length
}

export const BUILDINGS: Record<BuildId, BuildDefinition> = {
  housing: {
    id: 'housing',
    name: '住房 I',
    description: '夯土与木骨的小屋，容纳更多人口。可重复建造，每次消耗递增、效果加算。',
    icon: '🛖',
    costs: { materials: 6 },
    costGrowth: { materials: 2 },
    progress: 2,
    slots: 1,
    repeatable: true,
    effect: '每次住房 +3，可重复建造',
  },
  farmland: {
    id: 'farmland',
    name: '农田 I',
    description: '沿河开垦的玉米田，提高农业产出。可重复建造，每次消耗递增、效果加算。',
    icon: '🌾',
    costs: { materials: 2, tools: 2 },
    costGrowth: { materials: 1, tools: 1 },
    progress: 2,
    slots: 1,
    repeatable: true,
    effect: '每次玉米 +25%，可重复建造',
  },
  gathering: {
    id: 'gathering',
    name: '采集 I',
    description: '固定的伐木点与采石场。可重复建造，每次消耗递增、效果加算。',
    icon: '⛏️',
    costs: { materials: 2, tools: 1 },
    costGrowth: { materials: 1, tools: 1 },
    progress: 2,
    slots: 1,
    repeatable: true,
    effect: '每次建材 +10%，可重复建造',
  },
  priestHouse: {
    id: 'priestHouse',
    name: '萨满屋 I',
    description: '萨满研习历法与仪轨的场所。只建一次。',
    icon: '🏛️',
    costs: { materials: 5, tools: 1 },
    progress: 3,
    slots: 1,
    maxLevel: 1,
    effect: '知识 +25%',
  },
  kiln: {
    id: 'kiln',
    name: '陶窑',
    description: '陶器烧制后解锁的常驻窑场。可重复建造，每次提高工具产出，但工具加成有上限。',
    icon: '🏺',
    costs: { materials: 4, tools: 1 },
    costGrowth: { materials: 1, tools: 1 },
    progress: 2,
    slots: 1,
    repeatable: true,
    // TODO: what does W mean?
    effect: 'W≥2 时每回合额外 +1 工具；工具加成上限 3（A 储存 2，B 工具 4）',
    hidden: true,
  },
  sanLorenzoTerrace: {
    id: 'sanLorenzoTerrace',
    name: '台地平整与祭坛台基',
    description: '削平天然高台，垒起第一层祭坛台基。圣洛伦佐建筑群第 1/4 段。',
    icon: '🪨',
    costs: { materials: 2, corn: 1 },
    progress: 2,
    slots: 1,
    maxLevel: 1,
    requiresTask: 'sanLorenzo',
    effect: '完成第 1/4 段，解锁排水沟与铺石广场',
  },
  sanLorenzoDrainage: {
    id: 'sanLorenzoDrainage',
    name: '排水沟与铺石广场',
    description: '沿台地铺设玄武岩排水槽，围出可举行仪式的铺石广场。第 2/4 段。',
    icon: '💧',
    costs: { materials: 2, tools: 1 },
    progress: 2,
    slots: 1,
    maxLevel: 1,
    requires: [{ id: 'sanLorenzoTerrace', level: 1 }],
    requiresTask: 'sanLorenzo',
    effect: '完成第 2/4 段，解锁火塘与第一块石碑',
  },
  sanLorenzoHearth: {
    id: 'sanLorenzoHearth',
    name: '火塘与第一块石碑',
    description: '在广场中央点起火塘，立下第一块石碑，让祭坛成为仪式的核心。第 3/4 段。',
    icon: '🔥',
    costs: { materials: 1, corn: 2, tools: 1 },
    progress: 2,
    slots: 1,
    maxLevel: 1,
    requires: [{ id: 'sanLorenzoDrainage', level: 1 }],
    requiresTask: 'sanLorenzo',
    effect: '完成第 3/4 段，祭坛 I 生效',
  },
  monument: {
    id: 'monument',
    name: '第一尊巨石头像',
    description: '以整块玄武岩雕成的头像，锚定文明路线。圣洛伦佐建筑群第 4/4 段。',
    icon: '🗿',
    costs: { materials: 16, tools: 4, corn: 8, knowledge: 5 },
    progress: 6,
    slots: 2,
    maxLevel: 1,
    requires: [{ id: 'sanLorenzoHearth', level: 1 }],
    requiresTask: 'sanLorenzo',
    effect: '完成第 4/4 段；三选一路线锚定，节点 3 可结算',
  },
  laVentaPyramid: {
    id: 'laVentaPyramid',
    name: '拉文塔大金字塔',
    description: '在拉文塔的沼泽高地上堆筑锥形土山，模拟圣山，使仪式中心成为天地冥三界的轴心。',
    icon: '🗻',
    costs: { materials: 16, corn: 8, tools: 4, knowledge: 5 },
    progress: 6,
    slots: 2,
    maxLevel: 1,
    requiresTask: 'laVenta',
    effect: '圣山升起（节点5）完成条件；建成后触发节点5，不直接给文明点',
  },
}

export function costsForLevel(
  def: BuildDefinition,
  level: number,
  potteryUse: 'storage' | 'tools' | null = null,
  options: { monumentMaterialsDiscount?: number; monumentToolsDiscount?: number } = {},
): Partial<Record<ResourceKey, number>> {
  const costs: Partial<Record<ResourceKey, number>> = { ...def.costs }
  if (level > 0) {
    for (const key of Object.keys(def.costGrowth ?? {}) as ResourceKey[]) {
      costs[key] = (costs[key] ?? 0) + (def.costGrowth?.[key] ?? 0) * level
    }
  }
  if (def.id === 'kiln' && level === 0 && potteryUse === 'storage') {
    costs.materials = Math.max(0, (costs.materials ?? 0) - 1)
  }
  if (def.id === 'monument' && level === 0) {
    costs.materials = Math.max(0, (costs.materials ?? 0) - (options.monumentMaterialsDiscount ?? 0))
    costs.tools = Math.max(0, (costs.tools ?? 0) - (options.monumentToolsDiscount ?? 0))
  }
  return costs
}

export const BUILD_ORDER: BuildId[] = Object.values(BUILDINGS).map((def) => def.id)
