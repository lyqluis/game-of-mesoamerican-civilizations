import type {
  ChallengeId,
  DisasterId,
  FavorBand,
  LaborKey,
  MonumentRoute,
  ResourceKey,
  StructuralUpgradeId,
} from './types'

export const SAVE_VERSION = 6
export const SAVE_KEY = 'mesoamerica.olmec.save.v6'
export const TOTAL_TURNS = 20
export const CIVILIZATION_TARGET = 30
export const CARRY_FORESHADOW_AT = 20
export const BASE_FAVOR_CAP = 100
export const ALTAR_FAVOR_CAP_BONUS = 5
export const KILN_SOFT_CAP: Record<'default' | 'storage' | 'tools', number> = {
  default: 3,
  storage: 2,
  tools: 4,
}

export const BASE_RESOURCE_CAPS: Record<ResourceKey, number> = {
  corn: 50,
  materials: 40,
  tools: 10,
  knowledge: 40,
}

export const RESOURCE_LABELS: Record<ResourceKey, string> = {
  corn: '玉米',
  materials: '建材',
  tools: '工具',
  knowledge: '知识',
}

export const RESOURCE_ICONS: Record<ResourceKey, string> = {
  corn: '🌽',
  materials: '🪨',
  tools: '🪓',
  knowledge: '🌀',
}

export const LABOR_LABELS: Record<LaborKey, string> = {
  farm: '农业',
  gather: '采集',
  workshop: '工具作坊',
  build: '建造',
  priest: '萨满',
}

export const LABOR_ICONS: Record<LaborKey, string> = {
  farm: '🌱',
  gather: '⛏️',
  workshop: '🔨',
  build: '🧱',
  priest: '🛕',
}

export const LABOR_HINTS: Record<LaborKey, string> = {
  farm: '产出玉米，供养人口',
  gather: '产出建材，供建造与加工',
  workshop: '每 2 劳动消耗 1 建材产 1 工具；陶窑建成且工具作坊≥2 时额外 +1 工具',
  build: '按队列顺序推进建造进度',
  priest: '产出知识，购买知识轨道',
}

export const INITIAL_RESOURCES = {
  corn: 2,
  materials: 4,
  tools: 1,
  knowledge: 0,
}

export const INITIAL_POPULATION = 10
export const INITIAL_HOUSING = 12
export const INITIAL_FAVOR = 60
export const INITIAL_LABOR = {
  farm: 4,
  gather: 2,
  workshop: 2,
  build: 1,
  priest: 1,
}

export const FAVOR_BANDS: Record<FavorBand, { label: string; chance: number }> = {
  safe: { label: '安全', chance: 0 },
  warn: { label: '警戒', chance: 0 },
  danger: { label: '危险', chance: 0.12 },
}

export interface MonumentDefinition {
  id: MonumentRoute
  name: string
  description: string
  narrative: string
  icon: string
  production: { corn: number; materials: number; build: number }
  conversion: 'corn' | 'materials' | 'tools'
}

export const MONUMENTS: Record<MonumentRoute, MonumentDefinition> = {
  ruler: {
    id: 'ruler',
    name: '统治者像',
    description: '权威集中，工程效率提升，工具供奉更受认可。',
    narrative: '巨大的头冠与扁平的鼻梁，宣告统治者的意志。',
    icon: '👑',
    production: { corn: 0, materials: 0, build: 0.25 },
    conversion: 'tools',
  },
  ballplayer: {
    id: 'ballplayer',
    name: '球赛球员像',
    description: '丰产与生命，玉米产出与玉米供奉提升。',
    narrative: '戴着头盔的球员，象征球场与丰产的循环。',
    icon: '⚽',
    production: { corn: 0.15, materials: 0, build: 0 },
    conversion: 'corn',
  },
  trophy: {
    id: 'trophy',
    name: '战利品像',
    description: '征服与战利，建材产出与建材供奉提升。',
    narrative: '被献祭的敌手面孔，凝固为石料的胜利。',
    icon: '🦅',
    production: { corn: 0, materials: 0.2, build: 0 },
    conversion: 'materials',
  },
}

export interface StructuralUpgradeDefinition {
  id: StructuralUpgradeId
  name: string
  requirement: string
  points: number
}

export const STRUCTURAL_UPGRADES: StructuralUpgradeDefinition[] = [
  {
    id: 'populationChain',
    name: '人口链打通',
    requirement: '住房 I 完成且人口 ≥ 12',
    points: 3,
  },
  {
    id: 'agricultureChain',
    name: '农业效率链打通',
    requirement: '农田 I 完成且玉米产出 ≥ 8/回合',
    points: 3,
  },
  {
    id: 'toolChain',
    name: '工具链突破',
    requirement: '工具作坊运行且工具库存 ≥ 3',
    points: 3,
  },
]

export interface ChallengeDefinition {
  id: ChallengeId
  name: string
  requirement: string
  points: number
}

export const CHALLENGES: ChallengeDefinition[] = [
  {
    id: 'highSacrifice',
    name: '高 E 献祭',
    requirement: '在 E ≥ 1.2 的回合完成献祭且触发一次吉兆',
    points: 2,
  },
  {
    id: 'reserveDepth',
    name: '储备深度',
    requirement: '主线完成时玉米 ≥ 20 且建材 ≥ 15',
    points: 2,
  },
  {
    id: 'knowledgeFirst',
    name: '知识先行',
    requirement: '购买历法雏形前累计知识 ≥ 10',
    points: 2,
  },
]

export interface DisasterDefinition {
  id: DisasterId
  name: string
  description: string
  icon: string
}

export const DISASTERS: Record<DisasterId, DisasterDefinition> = {
  rainWarning: {
    id: 'rainWarning',
    name: '雨神警告',
    description: '萨满说雨神发怒了，已有的文明点被扣减。',
    icon: '🌧️',
  },
  volcanicAsh: {
    id: 'volcanicAsh',
    name: '火山灰',
    description: '火山灰覆盖田地与料场，损失一部分玉米或建材。',
    icon: '🌋',
  },
  flood: {
    id: 'flood',
    name: '洪水',
    description: '洪水冲乱了工地，建造队列空转一回合。',
    icon: '🌊',
  },
  plague: {
    id: 'plague',
    name: '疫病',
    description: '疫病在聚落中蔓延，神恩与人口都受到影响。',
    icon: '🦠',
  },
}
