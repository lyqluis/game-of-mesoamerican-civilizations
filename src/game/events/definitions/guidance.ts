import { isSanLorenzoBuilt } from '../../buildings'
import { CIVILIZATION_TARGET } from '../../constants'
import { computeProduction, favorBand } from '../../formulas'
import type { GameState, GuidanceId } from '../../types'
import type { EventChoiceDefinition, EventDefinition } from '../types'
import { isMainNodeAvailable } from './mainTasks'

type ActiveGuidanceId = GuidanceId

export interface GuidanceButtonSpec {
  label?: string
  description?: string
  tone?: EventChoiceDefinition['tone']
  resultHint?: string
}

interface GuidanceSpec {
  label?: string
  title: string
  description: string
  when: (state: GameState) => boolean
  button?: GuidanceButtonSpec
}

const DEFAULT_GUIDANCE_BUTTON = {
  label: '知道了',
  // description: "按建议调整当前经营。",
  tone: 'primary',
  // resultHint: "无即时变化",
} as const

export function createGuidanceChoices(button: GuidanceButtonSpec = {}): EventChoiceDefinition[] {
  return [
    {
      label: button.label ?? DEFAULT_GUIDANCE_BUTTON.label,
      description: button.description ?? '',
      tone: button.tone ?? DEFAULT_GUIDANCE_BUTTON.tone,
      resultHint: button.resultHint ?? '',
      resolve: (state: GameState) => ({
        state,
        result: '已了解当前建议。',
      }),
    },
  ]
}

function guidance(id: GuidanceId, spec: GuidanceSpec): EventDefinition {
  return {
    id,
    kind: 'guidance',
    label: spec.label ?? '提示',
    title: spec.title,
    description: spec.description,
    canDefer: false,
    guidance: true,
    when: spec.when,
    choices: () => createGuidanceChoices(spec.button),
  }
}

// TODO: 把 specs 抽成单一数据源并重构类型依赖
// 频繁改动, 目前增加/修改事件key需要同步修改types.ts里的GuidanceId
const GUIDANCE_SPECS = {
  //   when: (state) => state.turn >= 5,  // 第五回合提醒
  workerArrangement: {
    title: '分配劳动力',
    description: '我们的文明需要资源！\n通过安排劳动力来获取资源，从而更好的发展的部落',
    when: (state) => state.turn >= 1 && state.resolvedEvents.includes('arrival'),
  },
  favorIntro: {
    title: '取悦神明',
    description:
      '神明的目光正落在我们的部落！\n用献祭滑条把一部分产出献给神明，神恩越高，灾害越少；神恩太低，灾祸就会降临。',
    when: (state) => state.turn >= 1 && state.resolvedEvents.includes('arrival'),
  },
  foodCrisis: {
    title: '先有玉米，再有国家',
    description: `我们的粮食看起来不是很充足，需要提供更多的劳动力来手粮食；
      驯化完的野生玉米可以得到更高的粮食产量`,
    when: (state) => {
      // const production = computeProduction(state)
      // return state.labor.farm === 0 || production.corn < state.population * 0.4
      return state.turn >= 1 && state.resolvedEvents.includes('arrival')
    },
  },
  favorDanger: {
    title: '神恩已进入危险档',
    description: '神恩跌入危险档后，灾害更容易扣文明点。先提高献祭比例，把神恩拉回警戒或安全档。',
    when: (state) => favorBand(state.favor) === 'danger',
  },
  housingFull: {
    title: '需要更多的人口',
    description: '人口已经达到住房容量，建造更多的住房才能继续增加人口和劳动力。',
    when: (state) => state.population >= state.housing,
  },
  toolShortage: {
    title: '工具要断了',
    description: '工具不足会让效率加成失效。给工具作坊分配至少 2 点劳动力，并检查建材是否够加工。',
    when: (state) => {
      const production = computeProduction(state)
      return production.toolShortage || (state.labor.workshop === 0 && state.resources.tools < 2)
    },
  },
  queueIdle: {
    title: '建造队列空着',
    description: '建造队列是空的。住房、农田或采集升级都能把资源转成长期产能，别让建造劳动力闲置。',
    when: (state) => state.turn >= 2 && state.queue.length === 0,
  },
  surplusMissing: {
    title: '农业盈余还差储备',
    description: '「农业盈余」需要玉米储备达到 25，并保持连续 2 回合无食物缺口。',
    when: (state) =>
      isMainNodeAvailable(state, 'surplus') &&
      (state.resources.corn < 25 || state.flags.noFoodShortageStreak < 2),
  },
  // settlementMissing: {
  //   title: '需要更多定居条件',
  //   description: '「最初的文明」需要住房 I 与至少十二人口。先建住房 I，再观察人口增长。',
  //   when: (state) =>
  //     afterArrival(state) &&
  //     isMainNodeAvailable(state, 'settlement') &&
  //     (state.buildings.housing < 1 || state.population < 12),
  // },
  // cornDomesticationReady: {
  //   title: '可以驯化玉米了',
  //   description: '知识已经足够点亮「玉米驯化」。它会提高农田产量与玉米上限，是稳定粮食的关键一步。',
  //   when: (state) =>
  //     afterArrival(state) &&
  //     !state.techs.includes('cornDomestication') &&
  //     state.resources.knowledge >= 0,
  // },
  sanLorenzoMissing: {
    title: '需要城市中心',
    description: `族人们占领了一片天然高地，决定把它改造成第一个城市中心，同时也是一个仪式中心。
      族人们决定把这个未来的中心称为【圣洛伦佐】。四段营建全部完成后节点结算；祭坛 I 在第三段完成时生效。`,
    when: (state) =>
      isMainNodeAvailable(state, 'sanLorenzo') && !isSanLorenzoBuilt(state.buildings),
  },
  laVentaMissing: {
    title: '新的圣山',
    description:
      '新都中间是一大片平地。祭司说必须堆一座金字塔山，方向要对准银河，用来连接天、地、冥三界。\n→ 建造拉文塔大金字塔（建材16+玉米8+工具4+知识5），再处理玉器祭祀。',
    when: (state) => isMainNodeAvailable(state, 'laVenta') && state.buildings.laVentaPyramid < 1,
  },
  jadeCacheMissing: {
    title: '为迁徙留出建材',
    description:
      '拉文塔的圣山也迎来毁弃，族人准备西迁特雷斯萨波特斯。出发与重建都需要建材。\n→ 在迁徙前留出至少 6 建材。',
    when: (state) => isMainNodeAvailable(state, 'theater') && state.resources.materials < 6,
  },
  firstDateMissing: {
    title: '石面还缺历法',
    description:
      '旧中心衰落了。特雷斯萨波特斯的 C 号石碑正面还空着，石匠问你要刻什么。先完成圣洛伦佐四段、保证神恩 ≥ 50，攒够 6 知识购买历法雏形，再刻下长计历与零的符号。',
    when: (state) =>
      isMainNodeAvailable(state, 'firstDate') && !state.techs.includes('calendarSeed'),
  },
  pointsAfterMain: {
    title: '主线完成，还缺点数',
    description:
      '主线已经完成，但文明点还没到 30。剩下的点数只能从挑战目标里拿：翻看时代目标面板，看哪几条还差得少。',
    when: (state) =>
      state.mainChain.completed.includes('firstDate') && state.civilization < CIVILIZATION_TARGET,
  },
  lateGame: {
    title: '剩余回合不多了',
    description:
      '第 16 回合后，优先推进任一可用的主线节点；若没有可用节点，先检查任务前置与经营条件。',
    when: (state) => state.turn >= 16 && !state.mainChain.completed.includes('firstDate'),
  },
} satisfies Partial<Record<ActiveGuidanceId, GuidanceSpec>>

export const GUIDANCE_EVENTS: EventDefinition[] = Object.entries(GUIDANCE_SPECS).map(([id, spec]) =>
  guidance(id as ActiveGuidanceId, spec),
)
