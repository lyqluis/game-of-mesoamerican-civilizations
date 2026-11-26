import { BUILDINGS, isSanLorenzoBuilt } from './buildings'
import type { EventId, GameState, TechId } from './types'

export interface TechDefinition {
  id: TechId
  name: string
  type: 'parameter' | 'rule'
  cost: number
  description: string
  requirement: string
  effect: string
  sideEvent: EventId | null
}

export const TECHS: Record<TechId, TechDefinition> = {
  cornDomestication: {
    id: 'cornDomestication',
    name: '玉米驯化',
    type: 'parameter',
    cost: 0,
    description: '挑选饱满的玉米穗留种，农田产量提高。',
    requirement: '无',
    effect: '农业基础系数 1.5→1.65；玉米上限 +5；购买时玉米 +3',
    sideEvent: 'cornDomestication',
  },
  pottery: {
    id: 'pottery',
    name: '陶器烧制',
    type: 'parameter',
    cost: 2,
    description: '陶器让储存与加工更稳定，也让固定窑场成为可能。',
    requirement: '无',
    effect: '工具作坊 W≥2 时额外 +0.5 工具/回合（小数累计，满 1 入库，不耗建材）；解锁陶窑建造项目',
    sideEvent: 'pottery',
  },
  rubber: {
    id: 'rubber',
    name: '橡胶工艺',
    type: 'rule', // ? TODO:（已按 3.11 确认：规则节点）
    cost: 2,
    description: '掌握橡胶树汁液的采集与凝固，制成弹性胶球，供球赛与仪式使用',
    requirement: '无',
    effect: '巨石头像建材 -2；购买时工具 +3',
    sideEvent: 'rubber',
  },
  jaguarArt: {
    id: 'jaguarArt',
    name: '豹型艺术',
    type: 'rule', // ? TODO:（已按 3.11 确认：规则节点）
    cost: 2,
    description: '从丛林中的美洲豹获得灵感的雕塑艺术，赋予其神圣意义',
    requirement: '出现过美洲豹事件',
    effect: '献祭总价值 ×1.15；购买时神恩 +2',
    // TODO: ?提升祭献效率 （已按 3.11 解决：献祭总价值 ×1.15；购买时神恩 +2）
    sideEvent: 'jaguarTotem',
  },
  calendarSeed: {
    id: 'calendarSeed',
    name: '历法雏形',
    type: 'rule',
    cost: 5,
    description: '萨满开始记录天象，把太阳与祭祀周期纳入历法。',
    // requirement: '圣洛伦佐建筑群建成 + 神恩 ≥ 50', // （已按 3.11 启用）
    requirement: '圣洛伦佐建筑群建成 + 神恩 ≥ 50', // TODO?
    effect: '萨满知识 +0.5/回合；玉米消耗 +1/回合；E≥1.2 时献祭额外 +1 神恩',
    sideEvent: 'calendarOmen',
  },
  monumentTransport: {
    id: 'monumentTransport',
    name: '巨石运输与雕刻',
    type: 'rule',
    cost: 3,
    description: '组织木橇、河道浮运与玄武岩雕刻，让巨石头像真正立起来。',
    requirement: '巨石头像进度 ≥ 3 或已建成',
    effect:
      '巨石头像建材 -4、工具 -1、进度 +1（一次性）；路线效果 +20%；已建成时返还建材 2 + 工具 1',
    sideEvent: null,
  },
}

export const TECH_ORDER: TechId[] = [
  'cornDomestication',
  'pottery',
  'rubber',
  'jaguarArt',
  'calendarSeed',
  'monumentTransport',
]

export function monumentProgress(state: GameState): number {
  if (state.buildings.monument >= 1) return BUILDINGS.monument.progress
  return state.queue.find((order) => order.id === 'monument')?.progress ?? 0
}

export function techRequirementMet(state: GameState, id: TechId): boolean {
  switch (id) {
    case 'cornDomestication':
    case 'pottery':
    case 'rubber':
      return true
    case 'jaguarArt':
      return state.flags.jaguarSeen
    case 'calendarSeed':
      return isSanLorenzoBuilt(state.buildings) && state.favor >= 50
    case 'monumentTransport':
      return state.buildings.monument >= 1 || monumentProgress(state) >= 3
  }
}

export function techRequirementLabel(state: GameState, id: TechId): string {
  if (id === 'calendarSeed') {
    if (!isSanLorenzoBuilt(state.buildings)) return '需要圣洛伦佐建筑群四段建成'
    if (state.favor < 50) return '需要神恩 ≥ 50'
  }
  if (id === 'jaguarArt' && !state.flags.jaguarSeen) return '需出现过美洲豹事件'
  if (id === 'monumentTransport' && state.buildings.monument < 1 && monumentProgress(state) < 3) {
    return '需要巨石头像进度 ≥ 3 或已建成'
  }
  return TECHS[id].requirement
}
