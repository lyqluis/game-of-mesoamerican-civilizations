import { BUILDINGS, isSanLorenzoCoreBuilt } from '../buildings'
import { DISASTERS, FAVOR_BANDS } from '../constants'
import { clamp, clampFavor, favorBand, resourceCaps } from '../formulas'
import type {
  FavorBand,
  FavorEventId,
  FavorEventKind,
  FavorEventLogEntry,
  GameState,
  ResourceKey,
} from '../types'

export interface FavorEventDefinition {
  id: FavorEventId
  name: string
  kind: FavorEventKind
  bands: FavorBand[]
  description: string
  available?: (state: GameState) => boolean
  apply: (state: GameState, rng: () => number) => { state: GameState; note: string }
}

export interface WeightSet {
  omen: number
  neutral: number
  premonition: number
  bad: number
}

type ProductionModifierInput = Partial<Record<'farm' | 'materials' | 'knowledge', number>>

export const FAVOR_BASE_WEIGHTS: Record<FavorBand, WeightSet> = {
  safe: { omen: 45, neutral: 25, premonition: 0, bad: 30 },
  warn: { omen: 25, neutral: 20, premonition: 15, bad: 40 },
  danger: { omen: 10, neutral: 15, premonition: 25, bad: 50 },
}

const KIND_LABELS: Record<FavorEventKind, string> = {
  omen: '吉兆',
  neutral: '中性',
  premonition: '预兆',
  bad: '凶兆',
  disaster: '灾害',
}

function addResources(state: GameState, delta: Partial<Record<ResourceKey, number>>): GameState {
  const caps = resourceCaps(state)
  const resources = { ...state.resources }
  for (const key of Object.keys(delta) as ResourceKey[]) {
    resources[key] = clamp(resources[key] + (delta[key] ?? 0), 0, caps[key])
  }
  const knowledgeGained = Math.max(0, resources.knowledge - state.resources.knowledge)
  return {
    ...state,
    resources,
    knowledgeEarned: state.knowledgeEarned + knowledgeGained,
  }
}

function addFavor(state: GameState, amount: number): GameState {
  return { ...state, favor: clampFavor(state, state.favor + amount) }
}

function addCivilization(state: GameState, amount: number): GameState {
  return { ...state, civilization: Math.max(0, state.civilization + amount) }
}

function percentLoss(
  state: GameState,
  key: ResourceKey,
  ratio: number,
): { state: GameState; amount: number } {
  const amount = Math.max(0, Math.ceil(state.resources[key] * ratio))
  return {
    state: {
      ...state,
      resources: {
        ...state.resources,
        [key]: Math.max(0, state.resources[key] - amount),
      },
    },
    amount,
  }
}

function addProgress(state: GameState, amount: number): GameState {
  if (state.queue.length === 0) return state
  const queue = state.queue.map((order) => ({ ...order }))
  const order = queue[0]
  if (!order) return state
  order.progress = clamp(order.progress + amount, 0, BUILDINGS[order.id].progress)
  return { ...state, queue }
}

function setProductionModifier(state: GameState, effect: ProductionModifierInput): GameState {
  return {
    ...state,
    tempEffects: {
      ...state.tempEffects,
      productionModifier: {
        farm: effect.farm ?? 0,
        materials: effect.materials ?? 0,
        knowledge: effect.knowledge ?? 0,
        turnsLeft: 1,
      },
    },
  }
}

function setPremonition(state: GameState): GameState {
  return {
    ...state,
    favorEvents: {
      ...state.favorEvents,
      premonitionTurns: 1,
    },
  }
}

function disasterLossMultiplier(state: GameState): number {
  const band = favorBand(state.favor)
  const base = band === 'safe' ? 0.5 : band === 'danger' ? 1.5 : 1
  const bonus =
    state.tempEffects.disasterLossBonus && state.tempEffects.disasterLossBonus.turnsLeft > 0
      ? state.tempEffects.disasterLossBonus.amount
      : 0
  return base + bonus
}

function disasterEvent(
  state: GameState,
  id: FavorEventId,
  note: string,
): { state: GameState; note: string } {
  return {
    state: {
      ...state,
      tempEffects: {
        ...state.tempEffects,
        disasterLossBonus: null,
      },
      disastersFaced: state.disastersFaced + 1,
      favorEvents: {
        ...state.favorEvents,
        lastKind: 'disaster',
        premonitionTurns: 0,
      },
    },
    note,
  }
}

const definitions: FavorEventDefinition[] = [
  {
    id: 'G1',
    name: '雨神微笑',
    kind: 'omen',
    bands: ['safe', 'warn', 'danger'],
    description: '细雨落在田垄上，萨满说这是雨神满意的信号。',
    apply: (state) => ({
      state: addResources(state, { corn: 5 }),
      note: '玉米 +5。',
    }),
  },
  {
    id: 'G2',
    name: '河岸冲来石料',
    kind: 'omen',
    bands: ['safe', 'warn'],
    description: '河水退去后，岸边留下了一层适合打制的石料。',
    apply: (state) => ({
      state: addResources(state, { materials: 4 }),
      note: '建材 +4。',
    }),
  },
  {
    id: 'G3',
    name: '萨满得梦',
    kind: 'omen',
    bands: ['safe', 'warn', 'danger'],
    description: '萨满在梦中看见星象排列，醒来后记下了新的解释。',
    apply: (state) => ({
      state: addFavor(addResources(state, { knowledge: 1 }), 2),
      note: '知识 +1，神恩 +2。',
    }),
  },
  {
    id: 'G4',
    name: '玉米双穗',
    kind: 'omen',
    bands: ['safe'],
    description: '田里出现了双穗玉米，农人相信这是丰产之年。',
    apply: (state) => ({
      state: setProductionModifier(addResources(state, { corn: 4 }), { farm: 0.1 }),
      note: '玉米 +4；下回合农业产出 +10%。',
    }),
  },
  {
    id: 'G5',
    name: '玉石碎料',
    kind: 'omen',
    bands: ['safe', 'warn', 'danger'],
    description: '工匠在河床发现一小块玉石，碎料被献入祭坛。',
    apply: (state) => ({
      state: addFavor(addResources(state, { materials: 2 }), 2),
      note: '建材 +2，神恩 +2。',
    }),
  },
  {
    id: 'G6',
    name: '工匠顺手',
    kind: 'omen',
    bands: ['safe', 'warn'],
    description: '工匠今天格外顺手，工程比预想中推进得更快。',
    apply: (state) => ({
      state: addProgress(state, 1),
      note: state.queue.length ? '当前队列项目进度 +1。' : '队列空闲，没有可推进的项目。',
    }),
  },
  {
    id: 'G7',
    name: '美洲豹路过',
    kind: 'omen',
    bands: ['safe'],
    description: '一只美洲豹在聚落外停留片刻，又隐入丛林。',
    apply: (state) => ({
      state: {
        ...addFavor(state, 3),
        flags: { ...state.flags, jaguarSeen: true },
      },
      note: '神恩 +3。',
    }),
  },
  {
    id: 'N1',
    name: '邻人馈赠',
    kind: 'neutral',
    bands: ['safe', 'warn', 'danger'],
    description: '邻近的采集队送来一篮玉米，换走了一块石料。',
    apply: (state) => ({
      state: addResources(state, { corn: 3, materials: -1 }),
      note: '玉米 +3，建材 -1。',
    }),
  },
  {
    id: 'N2',
    name: '萨满请求',
    kind: 'neutral',
    bands: ['safe', 'warn', 'danger'],
    description: '萨满请求更多时间研习，但仪式占用了他们的精力。',
    apply: (state) => ({
      state: setProductionModifier(addFavor(addResources(state, { knowledge: 1 }), 2), {
        knowledge: -0.1,
      }),
      note: '知识 +1，神恩 +2；下回合萨满知识产出 -10%。',
    }),
  },
  {
    id: 'N3',
    name: '沼泽改道',
    kind: 'neutral',
    bands: ['safe', 'warn', 'danger'],
    description: '沼泽改道露出新的石料，却淹没了部分低地玉米。',
    apply: (state) => ({
      state: addResources(state, { materials: 2, corn: -2 }),
      note: '建材 +2，玉米 -2。',
    }),
  },
  {
    id: 'N5',
    name: '工具交换',
    kind: 'neutral',
    bands: ['safe', 'warn', 'danger'],
    description: '远方来客用粮食换走了一把石斧。',
    apply: (state) => ({
      state: addResources(state, { tools: -1, corn: 4 }),
      note: '工具 -1，玉米 +4。',
    }),
  },
  {
    id: 'N6',
    name: '萨满分工争论',
    kind: 'neutral',
    bands: ['safe', 'warn', 'danger'],
    description: '萨满与农人为下一季的分工争论不休，劳动安排被打乱。',
    apply: (state) => ({
      state: {
        ...state,
        tempEffects: {
          ...state.tempEffects,
          laborPenalty: {
            farm: 1,
            gather: 0,
            workshop: 0,
            build: 0,
            priest: 1,
            turnsLeft: 1,
          },
        },
      },
      note: '下回合农业与萨满劳动各 -1（临时）。',
    }),
  },
  {
    id: 'N7',
    name: '旧祭坛修缮',
    kind: 'neutral',
    bands: ['safe', 'warn', 'danger'],
    description: '旧祭坛的石缝里长出了草，萨满要求修补。',
    apply: (state) => ({
      state: addFavor(addResources(state, { materials: -2 }), 2),
      note: '建材 -2，神恩 +2。',
    }),
  },
  {
    id: 'N8',
    name: '远方来客',
    kind: 'neutral',
    bands: ['safe', 'warn', 'danger'],
    description: '商队带来陌生的计数方式，也带走了一部分口粮。',
    apply: (state) => ({
      state: addResources(state, { knowledge: 1, corn: -1 }),
      note: '知识 +1，玉米 -1。',
    }),
  },
  {
    id: 'O1',
    name: '神怒低语',
    kind: 'premonition',
    bands: ['warn', 'danger'],
    description: '萨满听见神怒的低语，警告灾害正在靠近。',
    apply: (state) => {
      const reduction = Math.floor(state.sacrificeRatio * 10) * 0.05
      if (reduction >= 0.15) {
        return {
          state: {
            ...state,
            favorEvents: { ...state.favorEvents, premonitionTurns: 0 },
          },
          note: '本回合献祭抵消了这次预兆。',
        }
      }
      return {
        state: setPremonition(state),
        note: `下回合灾害概率提升；本回合献祭抵消了 ${Math.round(reduction * 100)}%。`,
      }
    },
  },
  {
    id: 'O3',
    name: '雨神沉默',
    kind: 'premonition',
    bands: ['warn', 'danger'],
    description: '雨神迟迟没有回应祈雨仪式，田地开始干裂。',
    apply: (state) => ({
      state: setProductionModifier(setPremonition(state), { farm: -0.1 }),
      note: '下回合玉米产出 -10%，灾害概率提升。',
    }),
  },
  {
    id: 'O4',
    name: '美洲豹夜吼',
    kind: 'premonition',
    bands: ['danger'],
    description: '夜里传来美洲豹的吼声，聚落人心不安。',
    apply: (state) => ({
      state: setPremonition({
        ...state,
        flags: { ...state.flags, jaguarSeen: true },
      }),
      note: '下回合灾害概率提升。',
    }),
  },
  {
    id: 'O5',
    name: '萨满不安',
    kind: 'premonition',
    bands: ['warn', 'danger'],
    description: '萨满无法集中精神，祭仪与记录都受到影响。',
    apply: (state) => ({
      state: setPremonition(setProductionModifier(addFavor(state, -2), { knowledge: -0.5 })),
      note: '神恩 -2；下回合知识产出 -50%，灾害概率提升。',
    }),
  },
  {
    id: 'O6',
    name: '地动',
    kind: 'premonition',
    bands: ['danger'],
    description: '大地轻轻震动，工地上的石料滚落。',
    apply: (state) => ({
      state: setPremonition(addProgress(state, -1)),
      note: '当前队列项目进度 -1；下回合灾害概率提升。',
    }),
  },
  {
    id: 'O7',
    name: '火山低鸣',
    kind: 'premonition',
    bands: ['danger'],
    description: '远处的火山传来低沉的轰鸣，灰云在山脊上聚集。',
    apply: (state) => ({
      state: setPremonition({
        ...state,
        tempEffects: {
          ...state.tempEffects,
          disasterLossBonus: { amount: 0.5, turnsLeft: 1 },
        },
      }),
      note: '下回合灾害概率提升；若触发灾害，损失倍率 +0.5。',
    }),
  },
  {
    id: 'B1',
    name: '工具开裂',
    kind: 'bad',
    bands: ['safe', 'warn', 'danger'],
    description: '一把关键的石斧裂开，工地不得不停下修补。',
    apply: (state) => ({
      state: addProgress(addResources(state, { tools: -1 }), -1),
      note: '工具 -1，建造进度 -1。',
    }),
  },
  {
    id: 'B2',
    name: '人心浮动',
    kind: 'bad',
    bands: ['safe', 'warn', 'danger'],
    description: '不安的情绪在聚落中扩散，献祭也难以立刻平息。',
    apply: (state) => ({
      state: addFavor(state, -3),
      note: '神恩 -3。',
    }),
  },
  {
    id: 'B3',
    name: '祭坛蒙尘',
    kind: 'bad',
    bands: ['safe', 'warn', 'danger'],
    description: '风沙覆盖祭坛，萨满说神意因此变得难以解读。',
    apply: (state) => ({
      state: {
        ...addFavor(state, -3),
        tempEffects: {
          ...state.tempEffects,
          ritualEfficiency: { amount: -0.1, turnsLeft: 1 },
        },
      },
      note: '神恩 -3；下回合献祭效率 E -0.1。',
    }),
  },
  {
    id: 'B4',
    name: '沼泽侵田',
    kind: 'bad',
    bands: ['danger'],
    description: '沼泽水漫过田垄，部分玉米根茎开始腐烂。',
    apply: (state) => ({
      state: setProductionModifier(addResources(state, { corn: -3 }), { farm: -0.1 }),
      note: '玉米 -3；下回合农业产出 -10%。',
    }),
  },
  {
    id: 'B5',
    name: '石料崩落',
    kind: 'bad',
    bands: ['danger'],
    description: '料场边坡崩塌，碎石掩埋了正在加工的石料。',
    apply: (state) => ({
      state: addProgress(addResources(state, { materials: -2 }), -1),
      note: '建材 -2；当前队列项目进度 -1。',
    }),
  },
  {
    id: 'B6',
    name: '萨满争执',
    kind: 'bad',
    bands: ['danger'],
    description: '萨满对仪轨的解释产生分歧，记录被搁置。',
    apply: (state) => ({
      state: addFavor(addResources(state, { knowledge: -3 }), -2),
      note: '知识 -3，神恩 -2。',
    }),
  },
  {
    id: 'D1',
    name: '雨神警告',
    kind: 'disaster',
    bands: ['warn', 'danger'],
    description: DISASTERS.rainWarning.description,
    apply: (state) => {
      const loss = favorBand(state.favor) === 'danger' ? 8 : 5
      return disasterEvent(addCivilization(state, -loss), 'D1', `雨神警告：文明点 -${loss}。`)
    },
  },
  {
    id: 'D2',
    name: '火山灰',
    kind: 'disaster',
    bands: ['warn', 'danger'],
    description: DISASTERS.volcanicAsh.description,
    apply: (state, rng) => {
      const key: ResourceKey = rng() < 0.5 ? 'corn' : 'materials'
      const loss = percentLoss(state, key, 0.2 * disasterLossMultiplier(state))
      return disasterEvent(
        loss.state,
        'D2',
        `火山灰覆盖${key === 'corn' ? '田地' : '料场'}：${key === 'corn' ? '玉米' : '建材'} -${loss.amount}。`,
      )
    },
  },
  {
    id: 'D3',
    name: '洪水',
    kind: 'disaster',
    bands: ['warn', 'danger'],
    description: DISASTERS.flood.description,
    apply: (state) => {
      const turns = favorBand(state.favor) === 'danger' ? 2 : 1
      return disasterEvent(
        {
          ...state,
          tempEffects: { ...state.tempEffects, queueStallTurns: turns },
        },
        'D3',
        `洪水冲乱工地：建造队列空转 ${turns} 回合。`,
      )
    },
  },
  {
    id: 'D4',
    name: '疫病',
    kind: 'disaster',
    bands: ['warn', 'danger'],
    description: DISASTERS.plague.description,
    apply: (state) =>
      disasterEvent(
        {
          ...addFavor(state, -10),
          population: Math.max(1, state.population - 1),
        },
        'D4',
        '疫病蔓延：神恩 -10，人口 -1。',
      ),
  },
  {
    id: 'D5',
    name: '玉米枯萎',
    kind: 'disaster',
    bands: ['danger'],
    description: '连片玉米枯萎，田地在短时间内失去了收成。',
    apply: (state) => {
      const loss = percentLoss(state, 'corn', 0.15 * disasterLossMultiplier(state))
      return disasterEvent(
        setProductionModifier(loss.state, { farm: -0.15 }),
        'D5',
        `玉米枯萎：玉米 -${loss.amount}；下回合农业产出 -15%。`,
      )
    },
  },
  {
    id: 'D6',
    name: '祭坛倾覆',
    kind: 'disaster',
    bands: ['danger'],
    description: '祭坛在震动中倾覆，萨满说这是极重的凶兆。',
    available: (state) => isSanLorenzoCoreBuilt(state.buildings),
    apply: (state) =>
      disasterEvent(
        {
          ...addFavor(state, -8),
          tempEffects: { ...state.tempEffects, altarDisabledTurns: 1 },
        },
        'D6',
        '祭坛倾覆：神恩 -8；祭坛效果下回合失效。',
      ),
  },
  {
    id: 'D7',
    name: '地裂',
    kind: 'disaster',
    bands: ['danger'],
    description: '地面裂开，巨石头像所在的台基受损。',
    available: (state) => state.buildings.monument >= 1,
    apply: (state) =>
      disasterEvent(
        {
          ...addCivilization(state, -5),
          tempEffects: { ...state.tempEffects, monumentDisabledTurns: 1 },
        },
        'D7',
        '地裂：文明点 -5；巨石头像效果下回合失效。',
      ),
  },
  {
    id: 'D8',
    name: '洪水冲走储备',
    kind: 'disaster',
    bands: ['danger'],
    description: '洪水漫过仓库，储备被冲走了一部分。',
    apply: (state) => {
      const materials = percentLoss(state, 'materials', 0.2 * disasterLossMultiplier(state))
      const corn = percentLoss(materials.state, 'corn', 0.1 * disasterLossMultiplier(state))
      return disasterEvent(
        corn.state,
        'D8',
        `洪水冲走储备：建材 -${materials.amount}，玉米 -${corn.amount}。`,
      )
    },
  },
]

export const FAVOR_EVENTS = Object.fromEntries(
  definitions.map((event) => [event.id, event]),
) as Record<FavorEventId, FavorEventDefinition>

function candidatesForKind(state: GameState, kind: FavorEventKind): FavorEventDefinition[] {
  const recent = new Set(state.favorEvents.recentIds)
  const band = favorBand(state.favor)
  const available = definitions.filter(
    (event) =>
      event.kind === kind &&
      event.bands.includes(band) &&
      (!event.available || event.available(state)),
  )
  const fresh = available.filter((event) => !recent.has(event.id))
  return fresh.length > 0 ? fresh : available
}

function weightsFor(band: FavorBand, kind: FavorEventKind): number {
  if (kind === 'disaster') return 1
  return FAVOR_BASE_WEIGHTS[band][kind as keyof WeightSet]
}

function pickKind(
  band: FavorBand,
  candidates: FavorEventKind[],
  rng: () => number,
): FavorEventKind {
  const total = candidates.reduce((sum, kind) => sum + weightsFor(band, kind), 0)
  let roll = rng() * total
  for (const kind of candidates) {
    roll -= weightsFor(band, kind)
    if (roll <= 0) return kind
  }
  return candidates[candidates.length - 1] ?? 'neutral'
}

function allowedKinds(
  state: GameState,
  band: FavorBand,
  forcedDisaster: boolean,
): FavorEventKind[] {
  if (forcedDisaster) return ['disaster']
  if (state.favorEvents.badStreak >= 2) return ['omen', 'neutral']
  return (Object.keys(FAVOR_BASE_WEIGHTS[band]) as FavorEventKind[]).filter(
    (kind) => FAVOR_BASE_WEIGHTS[band][kind as keyof WeightSet] > 0,
  )
}

export function drawFavorEvent(
  state: GameState,
  rng: () => number = Math.random,
): { state: GameState; entry: FavorEventLogEntry | null } {
  const band = favorBand(state.favor)
  const disasterRoll =
    band === 'safe' ? 0 : state.favorEvents.premonitionTurns > 0 ? 0.6 : FAVOR_BANDS[band].chance
  const forcedDisaster = disasterRoll > 0 && rng() < disasterRoll

  const allowed = allowedKinds(state, band, forcedDisaster).filter(
    (kind) => candidatesForKind(state, kind).length > 0,
  )
  const kinds = allowed.length > 0 ? allowed : (['neutral'] as FavorEventKind[])
  const kind = pickKind(band, kinds, rng)
  const candidates = candidatesForKind(state, kind)
  const definition =
    candidates.length > 0
      ? candidates[Math.min(candidates.length - 1, Math.floor(rng() * candidates.length))]!
      : FAVOR_EVENTS.N1
  const eventState: GameState = {
    ...state,
    tempEffects: {
      ...state.tempEffects,
      disasterLossBonus:
        definition.kind === 'disaster' ? state.tempEffects.disasterLossBonus : null,
    },
  }
  const applied = definition.apply(eventState, rng)
  const entry: FavorEventLogEntry = {
    turn: state.turn,
    eventId: definition.id,
    title: definition.name,
    kind: definition.kind,
    result: applied.note,
    civilizationDelta: Math.round(applied.state.civilization - state.civilization),
  }
  const nextKind = definition.kind
  const badStreak =
    nextKind === 'premonition' || nextKind === 'bad' || nextKind === 'disaster'
      ? state.favorEvents.badStreak + 1
      : 0
  const next: GameState = {
    ...applied.state,
    tempEffects: {
      ...applied.state.tempEffects,
      disasterLossBonus:
        nextKind === 'disaster' ? null : applied.state.tempEffects.disasterLossBonus,
    },
    omenCount: state.omenCount + (nextKind === 'omen' ? 1 : 0),
    favorEvents: {
      ...applied.state.favorEvents,
      log: [...state.favorEvents.log, entry],
      recentIds: [...state.favorEvents.recentIds, definition.id].slice(-2),
      lastKind: nextKind,
      badStreak,
      premonitionTurns: nextKind === 'premonition' ? applied.state.favorEvents.premonitionTurns : 0,
    },
  }
  return { state: next, entry }
}

export function favorKindLabel(kind: FavorEventKind): string {
  return KIND_LABELS[kind]
}

export function favorEventDescription(id: FavorEventId): string {
  return FAVOR_EVENTS[id].description
}
