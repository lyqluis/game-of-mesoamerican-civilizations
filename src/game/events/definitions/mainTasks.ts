import { isSanLorenzoBuilt } from '../../buildings'
import { canAfford, clamp, clampFavor, hasTech } from '../../formulas'
import type { GameState, MainNodeId } from '../../types'
import type { MainTaskDefinition } from '../types'
import { addBuildProgress, grantResources, missingLabel, spendResources } from '../stateOps'

export function monumentMaterialsDiscount(state: GameState): number {
  return (hasTech(state, 'rubber') ? 2 : 0) + (hasTech(state, 'monumentTransport') ? 4 : 0)
}

export function monumentToolsDiscount(state: GameState): number {
  return hasTech(state, 'monumentTransport') ? 1 : 0
}

function addPremonition(state: GameState): GameState {
  return {
    ...state,
    favorEvents: {
      ...state.favorEvents,
      premonitionTurns: 1,
    },
  }
}

export type MainNodeStatus = 'completed' | 'ready' | 'available' | 'locked'

function mainTask(id: MainNodeId): MainTaskDefinition | undefined {
  return MAIN_TASKS.find((item) => item.id === id)
}

export function missingMainPrerequisites(state: GameState, id: MainNodeId): MainNodeId[] {
  const node = mainTask(id)
  if (!node) return []
  return node.requires.filter((required) => !state.mainChain.completed.includes(required))
}

export function mainNodePrerequisitesMet(state: GameState, id: MainNodeId): boolean {
  return missingMainPrerequisites(state, id).length === 0
}

export function isMainNodeAvailable(state: GameState, id: MainNodeId): boolean {
  if (state.mainChain.completed.includes(id)) return false
  return mainNodePrerequisitesMet(state, id)
}

export function availableMainNodes(state: GameState): MainNodeId[] {
  return MAIN_TASKS.filter((node) => isMainNodeAvailable(state, node.id)).map((node) => node.id)
}

export function mainNodesReady(state: GameState): MainNodeId[] {
  return availableMainNodes(state).filter((id) => {
    const node = mainTask(id)
    return !!node && state.turn >= node.earliestTurn && node.isReady(state)
  })
}

export function mainNodeReady(state: GameState): MainNodeId | null {
  return mainNodesReady(state)[0] ?? null
}

export function nextMainNode(state: GameState): MainNodeId | null {
  return availableMainNodes(state)[0] ?? null
}

export function mainNodeStatus(state: GameState, id: MainNodeId): MainNodeStatus {
  if (state.mainChain.completed.includes(id)) return 'completed'
  if (!mainNodePrerequisitesMet(state, id)) return 'locked'
  const node = mainTask(id)
  if (node && state.turn >= node.earliestTurn && node.isReady(state)) return 'ready'
  return 'available'
}

export function triggerForMainNode(state: GameState, id: MainNodeId): boolean {
  const node = mainTask(id)
  if (!node || !mainNodePrerequisitesMet(state, id)) return false
  return node.isReady(state)
}

export function completionQuality(state: GameState): number {
  const base = state.favor >= 60 ? 1 : state.favor >= 50 ? 0.8 : state.favor >= 40 ? 0.6 : 0.5
  let quality = base
  if (state.omenCount >= 1) quality += 0.05
  if (state.disastersFaced >= 2) quality -= 0.1
  if (state.mainChain.completed.includes('sanLorenzo')) quality += 0.05
  if (state.mainChain.choices.termination === 'B') quality += 0.1
  if (state.mainChain.choices.termination === 'C') quality -= 0.1
  return clamp(quality, 0.5, 1)
}

export function mainNodePoints(state: GameState, id: MainNodeId): number {
  const node = MAIN_TASKS.find((item) => item.id === id)
  if (!node) return 0
  if (id === 'laVenta') return Math.max(5, Math.round(10 * completionQuality(state)))
  return node.civilization
}

export function mainNodeTitle(id: MainNodeId): string {
  return MAIN_TASKS.find((node) => node.id === id)?.title ?? id
}

export function completeMainNode(state: GameState, id: MainNodeId): GameState {
  if (state.mainChain.completed.includes(id)) return state
  const completed = [...state.mainChain.completed, id]
  const points = mainNodePoints(state, id)
  let next: GameState = {
    ...state,
    civilization: state.civilization + points,
    mainChain: {
      ...state.mainChain,
      step: completed.length,
      completed,
      quality: id === 'laVenta' ? completionQuality(state) : state.mainChain.quality,
    },
  }
  if (id === 'firstDate') {
    next = {
      ...next,
      mainChain: {
        ...next.mainChain,
        completedAtTurn: next.turn,
        completionResources: {
          corn: next.resources.corn,
          materials: next.resources.materials,
        },
      },
    }
  }
  return next
}

export const MAIN_TASKS: MainTaskDefinition[] = [
  {
    id: 'settlement',
    kind: 'main',
    type: '门槛',
    requires: [],
    title: '最初的文明',
    label: '主线',
    description: '人口增长到十二人，第一批固定住所沿河岸成形。',
    earliestTurn: 3,
    civilization: 2,
    trigger: '人口 ≥ 12 且 住房 I 完成',
    canDefer: true,
    isReady: (state) => state.population >= 12 && state.buildings.housing >= 1,
    choices: () => [
      {
        label: '见证定居',
        description: '人口与住房已经齐备，聚落由此固定。',
        tone: 'primary',
        resultHint: '文明点 +2',
        resolve: (state) => {
          const next = completeMainNode(state, 'settlement')
          return {
            state: next,
            result: `聚落固定下来，文明点 +${next.civilization - state.civilization}。`,
          }
        },
      },
    ],
  },
  {
    id: 'surplus',
    kind: 'main',
    type: '门槛',
    requires: ['settlement'],
    title: '农业盈余',
    label: '主线 · 门槛',
    description: '玉米储备足以支撑更多人口与工程，定居点第一次拥有真正的余粮。',
    earliestTurn: 6,
    civilization: 1,
    trigger: '玉米储备 ≥ 25 且 连续 2 回合无食物缺口',
    canDefer: true,
    isReady: (state) => state.resources.corn >= 25 && state.flags.noFoodShortageStreak >= 2,
    choices: () => [
      {
        label: '确认盈余',
        description: '粮仓足以支撑下一阶段的扩张。',
        tone: 'primary',
        resultHint: '文明点 +1',
        resolve: (state) => {
          const next = completeMainNode(state, 'surplus')
          return {
            state: next,
            result: `农业盈余得到确认，文明点 +${next.civilization - state.civilization}。`,
          }
        },
      },
    ],
  },
  {
    id: 'sanLorenzo',
    kind: 'main',
    type: '门槛',
    requires: ['settlement'],
    title: '圣洛伦佐',
    label: '主线',
    description:
      '天然高台被改造成圣山：平整台地、铺设排水与铺石广场，点起火塘、立下第一块石碑，最后雕成巨石头像。',
    history: {
      title: '圣洛伦佐',
      text: `🗺️ 奥尔梅克文明的“第一首都”
        圣洛伦佐遗址位于今墨西哥韦拉克鲁斯州南部，靠近奇基托河（Río Chiquito）。它不仅仅是一个单一遗址，而是一个由圣洛伦佐（San Lorenzo）、特诺奇蒂特兰（Tenochtitlan）和波特雷罗努埃沃（Potrero Nuevo） 三个地点构成的遗址群。该地区被认为是奥尔梅克文明的核心地带，而圣洛伦佐则是这个文明最早的大型中心城市，甚至可能是中美洲最古老的文明社群之一。

        📜 跌宕起伏的兴衰史
        圣洛伦佐的历史跨越了多个世纪，其发展脉络清晰地勾勒出奥尔梅克文明的早期轨迹：
        早期定居（约公元前1600年起）：该地区进入巴里期定居阶段，集约种植玉米、豆类与南瓜，并逐步营建人工台地。更早的零散活动可追溯至公元前1800年前后，但不属于圣洛伦索的城市阶段。
        鼎盛时期（约公元前1400年—前1200年）：这是圣洛伦佐作为奥尔梅克文明主要中心的黄金时代。在此期间，它发展成为当时中美洲规模最大、人口最稠密的城市，估计可容纳5,500至13,000人。其影响力覆盖了周边的科札高克斯地区。
        区域影响与衰落（约公元前1200年—前900年）：前1200—前1000年仍维持区域影响；前1000年起，内部动荡或王权更迭、河道改道与贸易优势丧失，导致大量巨石纪念碑被系统性毁坏并刻意掩埋；前900年前后政治中心东移拉文塔。另有研究认为，玉米农业生产力提高也挑战了圣洛伦佐原有的政治经济基础。

        🏛️ 鬼斧神工的遗址布局
        圣洛伦佐的宏大规模和精巧设计，展现了奥尔梅克人惊人的组织与工程能力。
        巨型人工台基：整个遗址的核心是一个经人工堆筑而成的巨大土台，高约7米（亦有说法称高约50米），核心区面积达55公顷。为了建造这个台基，奥尔梅克人搬运了50万至200万公吨的土方。
        “凸”字形仪式广场：高精度激光雷达（LiDAR）扫描揭示，台基顶部有一个几乎精确指向正北的“凸”字形广场，其东西两侧各有10个对称的人工土台，彰显了严谨的规划性。
        精巧的排水系统：遗址地下铺设了石制排水系统，其精细程度表明它可能兼具实用的排水功能和重要的仪式意义。
        无墙的城市：与许多古代文明的中心不同，圣洛伦佐没有外墙防御结构，这或许反映了其在当时该地区的强势地位，无需担忧外部威胁。

        🗿 文明的象征：巨石头像
        圣洛伦佐最闻名于世的，莫过于那些神秘的巨型玄武岩头像。这些头像通常高1.35米至3.4米，重达数吨至20多吨，最大的甚至接近25吨。头像刻画的是戴着独特头盔的奥尔梅克统治者面容，具有平脸、厚唇等特征，可能带有美洲豹的面部元素。
        这些巨型玄武岩并非本地所产，而是需要从约100公里外的图斯特拉山（Sierra de los Tuxtlas） 搬运而来，这本身就是一项体现强大组织能力的工程壮举。许多头像被发现时是被有意埋葬的，其背后的仪式或政治含义至今仍是学者们探讨的谜题。`,
    },
    earliestTurn: 5,
    civilization: 5,
    trigger: '圣洛伦佐建筑群四段全部完成',
    canDefer: false,
    isReady: (state) => isSanLorenzoBuilt(state.buildings),
    choices: () => [
      {
        label: '确认建成',
        description: '现在圣洛伦佐成为了我们的新的城市中心',
        tone: 'primary',
        resultHint: '神恩 +3、工具 +1、文明点 +5；节点 5 完成质量 +5%；巨石头像已建成，返还建材 +1',
        resolve: (state) => {
          let next: GameState = {
            ...state,
            favor: clampFavor(state, state.favor + 3),
          }
          next = grantResources(next, { tools: 1 })
          const monumentRefund = state.buildings.monument >= 1
          if (monumentRefund) next = grantResources(next, { materials: 1 })
          next = completeMainNode(next, 'sanLorenzo')
          const gained = next.civilization - state.civilization
          return {
            state: next,
            result: `圣洛伦佐建筑群四段建成，祭坛 I 已在第三段生效；神恩 +3，工具 +1${
              monumentRefund ? '，巨石头像返还建材 +1' : ''
            }，文明点 +${gained}。节点 5 完成质量 +5%。`,
          }
        },
      },
    ],
  },
  // NOTE: 在圣洛伦佐建筑群完成后的第一个回合就跳出来
  // TODO: 变为类似于guidiance event的引导事件，引导出建造拉文塔
  {
    id: 'termination',
    kind: 'main',
    type: '抉择',
    requires: ['sanLorenzo'],
    title: '砸碎与埋葬',
    label: '主线',
    description: '巨石头像落成后，河道改道与权力裂痕同时到来。你要决定如何处置这场仪式性终止。',
    history: {
      title: '仪式性终止',
      text: '前1000–前900年，圣洛伦索发生剧烈社会动荡，大量巨石纪念碑遭到系统性毁坏并被刻意掩埋。部分学者认为与内部起义或王权更迭有关；同时河道改道导致农业与贸易优势丧失，政治中心向东转移。',
    },
    earliestTurn: 9,
    civilization: 1,
    trigger: '巨石头像完成',
    canDefer: true,
    isReady: (state) => state.buildings.monument >= 1,
    choices: () => {
      const repairCost = { materials: 4, tools: 2 }
      const ritualCost = { materials: 2, corn: 2 }
      return [
        {
          label: '镇压叛乱，疏浚河道，修复纪念碑',
          description: '保住旧圣像并试图挽回河运与商路，但动荡短期延续。',
          tone: 'primary',
          cost: repairCost,
          resultHint: '建造进度 +2、文明点 +1；下回合灾害概率提高到 60%（安全档除外）',
          disabledReason: (state) => missingLabel(state, repairCost),
          resolve: (state) => {
            if (!canAfford(state.resources, repairCost)) return { state, result: '' }
            let next = spendResources(state, repairCost)
            next = addBuildProgress(next, 2)
            next = addPremonition(next)
            next = {
              ...next,
              mainChain: {
                ...next.mainChain,
                choices: { ...next.mainChain.choices, termination: 'A' as const },
              },
            }
            next = completeMainNode(next, 'termination')
            return {
              state: next,
              result: `镇压叛乱并疏浚河道，纪念碑得到修复，建造进度 +2，巨石头像路线保留；下回合灾害概率提升，文明点 +${next.civilization - state.civilization}。`,
            }
          },
        },
        {
          label: '主持仪式性终止，东迁拉文塔',
          description: '亲手埋葬旧圣像，把合法性转向东方。',
          tone: 'neutral',
          cost: ritualCost,
          resultHint: '神恩 +8、文明点 +1；巨石头像路线失效；圣山完成质量 +10%',
          disabledReason: (state) => missingLabel(state, ritualCost),
          resolve: (state) => {
            if (!canAfford(state.resources, ritualCost)) return { state, result: '' }
            let next = spendResources(state, ritualCost)
            next = {
              ...next,
              favor: clampFavor(next, next.favor + 8),
              flags: { ...next.flags, monumentRouteDisabled: true },
              mainChain: {
                ...next.mainChain,
                choices: { ...next.mainChain.choices, termination: 'B' as const },
              },
            }
            next = completeMainNode(next, 'termination')
            return {
              state: next,
              result: `仪式性终止完成，东迁拉文塔，神恩 +8，巨石头像路线本时代失效，圣山完成质量提高，文明点 +${next.civilization - state.civilization}。`,
            }
          },
        },
        {
          label: '放任暴力与河道改道',
          description: '旧中心随河运一起崩解。',
          tone: 'danger',
          resultHint:
            '神恩 -5、文明点 +1；路线失效；下回合灾害概率提高到 60%（安全档除外）；圣山完成质量 -10%',
          resolve: (state) => {
            let next: GameState = {
              ...state,
              favor: clampFavor(state, state.favor - 5),
              flags: { ...state.flags, monumentRouteDisabled: true },
              mainChain: {
                ...state.mainChain,
                choices: { ...state.mainChain.choices, termination: 'C' as const },
              },
            }
            next = addPremonition(next)
            next = completeMainNode(next, 'termination')
            return {
              state: next,
              result: `放任暴力与河道改道，神恩 -5，巨石头像路线本时代失效；下回合灾害概率提升，文明点 +${next.civilization - state.civilization}。`,
            }
          },
        },
      ]
    },
  },
  // title: '圣山升起',
  {
    id: 'laVenta',
    kind: 'milestone',
    type: '里程碑',
    requires: ['termination', 'sanLorenzo'],
    title: '圣山升起',
    label: '主线 · 里程碑',
    description: '拉文塔的大金字塔已经落成。玉人祭祀坑与铺地石马赛克将决定这里的完成质量。',
    history: {
      title: '拉文塔的圣山',
      text: '拉文塔位于塔巴斯科州沼泽高地，约前900–前500年取代圣洛伦索成为新的核心。奥尔梅克人在此建造中美洲最早的大型土筑金字塔（高约34米），并发展出复杂的玉器祭祀坑与仪式性铺地石马赛克。4号祭祀坑深7米、分28层，16尊玉人呈半圆围绕中心个体；卡斯卡哈尔石板（约前900年，学界有争议）是已知最早的符号系统之一。',
    },
    earliestTurn: 10,
    civilization: 10,
    trigger: '拉文塔大金字塔建成（按完成质量结算）',
    canDefer: true,
    isReady: (state) => state.buildings.laVentaPyramid >= 1,
    choices: () => {
      const cost = { materials: 4, corn: 3, tools: 1 }
      return [
        {
          label: '集中扩建大金字塔与玉器祭祀坑',
          description: '把玉人与蛇纹石填入祭祀坑，让圣山成为天地冥三界的轴心。',
          tone: 'primary',
          cost,
          resultHint: '巨石头像效果 ×1.5；路线已失效则建造进度 +3；神恩 -5；文明点 +5~10',
          disabledReason: (state) => {
            const missing = missingLabel(state, cost)
            if (missing) return missing
            return state.favor < 5 ? '神恩不足' : ''
          },
          resolve: (state) => {
            if (!canAfford(state.resources, cost) || state.favor < 5) {
              return { state, result: '' }
            }
            let next = spendResources(state, cost)
            next = {
              ...next,
              favor: clampFavor(next, next.favor - 5),
              mainChain: {
                ...next.mainChain,
                choices: { ...next.mainChain.choices, laVenta: 'A' as const },
              },
            }
            if (state.flags.monumentRouteDisabled) {
              next = addBuildProgress(next, 3)
            } else {
              next = { ...next, flags: { ...next.flags, monumentEmpowered: true } }
            }
            next = completeMainNode(next, 'laVenta')
            const quality = Math.round((next.mainChain.quality ?? 0) * 100)
            const gained = next.civilization - state.civilization
            return {
              state: next,
              result: state.flags.monumentRouteDisabled
                ? `工程转向现有队列，建造进度 +3，完成质量 ${quality}%，文明点 +${gained}。`
                : `金字塔与玉器祭祀坑完成，巨石头像效果 ×1.5，完成质量 ${quality}%，文明点 +${gained}。`,
            }
          },
        },
        {
          label: '缩小规模，优先民生与玉器祭祀',
          description: '把资源留给住房、工匠与玉器祭祀。',
          tone: 'neutral',
          resultHint: '住房 +2、神恩 +3；文明点 +5~10',
          resolve: (state) => {
            let next: GameState = {
              ...state,
              housing: state.housing + 2,
              favor: clampFavor(state, state.favor + 3),
              mainChain: {
                ...state.mainChain,
                choices: { ...state.mainChain.choices, laVenta: 'B' as const },
              },
            }
            next = completeMainNode(next, 'laVenta')
            const quality = Math.round((next.mainChain.quality ?? 0) * 100)
            return {
              state: next,
              result: `缩小工程规模，住房 +2，神恩 +3，完成质量 ${quality}%，文明点 +${next.civilization - state.civilization}。`,
            }
          },
        },
        {
          label: '放弃大工程',
          description: '不再追加投入，把资源留给聚落；若本时代发生灾害，进入玛雅时将受罚。',
          tone: 'danger',
          resultHint: '文明点 +5~10；进入玛雅时若本时代发生过灾害，文明点 -3',
          resolve: (state) => {
            let next: GameState = {
              ...state,
              flags: { ...state.flags, laVentaPenalty: true },
              mainChain: {
                ...state.mainChain,
                choices: { ...state.mainChain.choices, laVenta: 'C' as const },
              },
            }
            next = completeMainNode(next, 'laVenta')
            const quality = Math.round((next.mainChain.quality ?? 0) * 100)
            return {
              state: next,
              result: `圣山以现有规模封顶，完成质量 ${quality}%，文明点 +${next.civilization - state.civilization}。进入玛雅时若本时代发生过灾害，额外 -3。`,
            }
          },
        },
      ]
    },
  },
  // title: '分散的继承者',
  {
    id: 'theater',
    kind: 'main',
    type: '抉择',
    requires: ['laVenta'],
    title: '分散的继承者',
    label: '主线',
    description:
      '拉文塔的圣山也迎来毁弃；纪念碑被推倒，人口向西迁移。你要带走圣物、留下商路，还是只带一把玉斧？',
    history: {
      title: '特雷斯萨波特斯与晚期转型',
      text: '前500–前400年，拉文塔遭遇与圣洛伦索相似的命运：纪念碑被毁、遗址被弃。人口向西迁移至特雷斯萨波特斯等晚期聚落；社会结构去中心化，巨石雕刻传统式微，文化形态向后奥尔梅克（Epi-Olmec）过渡。',
    },
    earliestTurn: 12,
    civilization: 1,
    trigger: '圣山升起完成 且 建材 ≥ 6',
    canDefer: true,
    isReady: (state) => state.resources.materials >= 6,
    choices: () => {
      const hoardCost = { materials: 6, corn: 3, tools: 1 }
      const axeCost = { materials: 2 }
      return [
        {
          label: '西迁特雷斯萨波特斯，带走圣物',
          description: '把玉人、蛇纹石与旧祭仪一起迁往新中心，用神圣记忆维持合法性。',
          tone: 'primary',
          cost: hoardCost,
          resultHint: '神恩 +8、文明点 +1；献祭效率 +0.1（本回合及之后 2 回合）',
          disabledReason: (state) => missingLabel(state, hoardCost),
          resolve: (state) => {
            if (!canAfford(state.resources, hoardCost)) return { state, result: '' }
            let next = spendResources(state, hoardCost)
            next = {
              ...next,
              favor: clampFavor(next, next.favor + 8),
              tempEffects: {
                ...next.tempEffects,
                ritualEfficiency: { amount: 0.1, turnsLeft: 3 },
              },
              mainChain: {
                ...next.mainChain,
                choices: { ...next.mainChain.choices, theater: 'A' as const },
              },
            }
            next = completeMainNode(next, 'theater')
            return {
              state: next,
              result: `迁往特雷斯萨波特斯，带走玉人与蛇纹石，神恩 +8，本回合与接下来2回合 E +0.1，文明点 +${next.civilization - state.civilization}。`,
            }
          },
        },
        {
          label: '留在拉文塔，让玉料继续流通',
          description: '不迁都，让商路与玉料维持旧圣山的余温。',
          tone: 'neutral',
          resultHint: '建材 +4、知识 +2、神恩 -2、文明点 +1',
          resolve: (state) => {
            let next = grantResources(state, { materials: 4, knowledge: 2 })
            next = {
              ...next,
              favor: clampFavor(next, next.favor - 2),
              mainChain: {
                ...next.mainChain,
                choices: { ...next.mainChain.choices, theater: 'B' as const },
              },
            }
            next = completeMainNode(next, 'theater')
            return {
              state: next,
              result: `留在拉文塔，玉料继续流通，建材 +4，知识 +2，神恩 -2，文明点 +${next.civilization - state.civilization}。`,
            }
          },
        },
        {
          label: '只带象征性玉斧西行',
          description: '轻装上路，把主要资源留给后续建设。',
          tone: 'danger',
          cost: axeCost,
          resultHint: '神恩 +3、建造进度 +1、文明点 +1',
          disabledReason: (state) => missingLabel(state, axeCost),
          resolve: (state) => {
            if (!canAfford(state.resources, axeCost)) return { state, result: '' }
            let next = spendResources(state, axeCost)
            next = {
              ...next,
              favor: clampFavor(next, next.favor + 3),
              mainChain: {
                ...next.mainChain,
                choices: { ...next.mainChain.choices, theater: 'C' as const },
              },
            }
            next = addBuildProgress(next, 1)
            next = completeMainNode(next, 'theater')
            return {
              state: next,
              result: `只带象征性玉斧西行，神恩 +3，建造进度 +1，文明点 +${next.civilization - state.civilization}。`,
            }
          },
        },
      ]
    },
  },
  // title: '刻下日期的人',
  {
    id: 'firstDate',
    kind: 'milestone',
    type: '里程碑',
    requires: ['theater', 'surplus'],
    title: '刻下日期的人',
    label: '主线 · 里程碑',
    description:
      '奥尔梅克作为独立核心文明落幕，但长计历、零的符号与象形文字雏形被后继者继承。特雷斯萨波特斯的石面等待第一个日期。',
    history: {
      title: 'C 号石碑',
      text: '约前400–前1世纪，奥尔梅克作为独立文化核心逐渐解体；长计历、零的符号与象形文字雏形被后继者继承。特雷斯萨波特斯C号石碑约刻于前31年，是现存最早带有明确长计历日期的中美洲文物之一；其日期释读为7.16.6.16.18（学界有争议），直接孕育古典期玛雅文明。',
    },
    earliestTurn: 14,
    civilization: 2,
    trigger: '分散的继承者、农业盈余完成 且 历法雏形已购买',
    canDefer: true,
    isReady: (state) => state.techs.includes('calendarSeed'),
    choices: () => {
      const dynastyCost = { knowledge: 3 }
      const ritualCost = { knowledge: 5 }
      return [
        {
          label: '刻下王朝纪年',
          description: '把统治者的名字与年份刻进石面，留下王朝记忆。',
          tone: 'primary',
          cost: dynastyCost,
          resultHint: '神恩 +5、文明点 +2；记录王朝记忆',
          disabledReason: (state) => missingLabel(state, dynastyCost),
          resolve: (state) => {
            if (!canAfford(state.resources, dynastyCost)) return { state, result: '' }
            let next = spendResources(state, dynastyCost)
            next = {
              ...next,
              favor: clampFavor(next, next.favor + 5),
              mainChain: {
                ...next.mainChain,
                choices: { ...next.mainChain.choices, firstDate: 'A' as const },
              },
            }
            next = completeMainNode(next, 'firstDate')
            return {
              state: next,
              result: `石面刻下王朝纪年，神恩 +5，王朝记忆留存，文明点 +${next.civilization - state.civilization}。`,
            }
          },
        },
        {
          label: '刻下长计历与零的符号',
          description: '把长计历、零的符号与祭祀周期刻进石面，让后来的人知道这里有人统治过。',
          tone: 'neutral',
          cost: ritualCost,
          resultHint: '神恩 +8、文明点 +2；记录历法记忆',
          disabledReason: (state) => missingLabel(state, ritualCost),
          resolve: (state) => {
            if (!canAfford(state.resources, ritualCost)) return { state, result: '' }
            let next = spendResources(state, ritualCost)
            next = {
              ...next,
              favor: clampFavor(next, next.favor + 8),
              mainChain: {
                ...next.mainChain,
                choices: { ...next.mainChain.choices, firstDate: 'B' as const },
              },
            }
            next = completeMainNode(next, 'firstDate')
            return {
              state: next,
              result: `石面刻下长计历与零的符号，神恩 +8，历法记忆留存，文明点 +${next.civilization - state.civilization}。`,
            }
          },
        },
        {
          label: '让石面留白',
          description: '不刻下任何名字，把解释权留给后来者。',
          tone: 'danger',
          resultHint: '神恩 -3、文明点 +2；记录无名记忆',
          resolve: (state) => {
            let next: GameState = {
              ...state,
              favor: clampFavor(state, state.favor - 3),
              mainChain: {
                ...state.mainChain,
                choices: { ...state.mainChain.choices, firstDate: 'C' as const },
              },
            }
            next = completeMainNode(next, 'firstDate')
            return {
              state: next,
              result: `石面保持留白，神恩 -3，无名记忆留存，文明点 +${next.civilization - state.civilization}。`,
            }
          },
        },
      ]
    },
  },
]

export const MAIN_NODES = MAIN_TASKS
export const MAIN_NODE_ORDER: MainNodeId[] = MAIN_TASKS.map((node) => node.id)
