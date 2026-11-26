import type { GameState } from '../../types'
import { addBuildProgress, addFavor, grantResources, spendResources } from '../stateOps'
import type { DailyEventDefinition } from '../types'

function always(): boolean {
  return true
}

export const DAILY_EVENTS: DailyEventDefinition[] = [
  {
    id: 'grainAllocation',
    kind: 'daily',
    title: '粮食分配',
    label: '日常',
    description: '秋收后，邻里有人来借粮。族里的粮仓能撑多久，取决于今天怎么分。',
    canDefer: false,
    repeatable: true,
    weight: 1.2,
    when: (state) => state.resources.corn >= 3,
    choices: () => [
      {
        label: '接济邻里',
        description: '把余粮分给附近的村落。',
        tone: 'primary',
        resultHint: '玉米 -3，神恩 +3',
        resolve: (state) => ({
          state: addFavor(spendResources(state, { corn: 3 }), 3),
          result: '族人把余粮分给邻里，神恩 +3。',
        }),
      },
      {
        label: '留作储粮',
        description: '把粮食留在仓里，先顾自己。',
        tone: 'neutral',
        resultHint: '玉米 +2，神恩 -1',
        resolve: (state) => ({
          state: addFavor(grantResources(state, { corn: 2 }), -1),
          result: '粮食留在了仓里，神恩 -1。',
        }),
      },
    ],
  },
  {
    id: 'potterVisit',
    kind: 'daily',
    title: '陶匠来访',
    label: '日常',
    description: '远道而来的陶匠带来新的烧制技法，也带来可以交换的器具。',
    canDefer: false,
    repeatable: true,
    weight: 1,
    when: (state) => state.resources.materials >= 2 && state.resources.corn >= 2,
    choices: () => [
      {
        label: '交流技法',
        description: '用建材换取陶匠的技法与见闻。',
        tone: 'primary',
        resultHint: '建材 -2，知识 +2',
        resolve: (state) => ({
          state: grantResources(spendResources(state, { materials: 2 }), { knowledge: 2 }),
          result: '陶匠留下技法，知识 +2。',
        }),
      },
      {
        label: '交换工具',
        description: '用玉米换几件趁手的工具。',
        tone: 'neutral',
        resultHint: '玉米 -2，工具 +2',
        resolve: (state) => ({
          state: grantResources(spendResources(state, { corn: 2 }), { tools: 2 }),
          result: '陶匠交出工具，工具 +2。',
        }),
      },
    ],
  },
  {
    id: 'riverRepair',
    kind: 'daily',
    title: '河岸修补',
    label: '日常',
    description: '河水冲刷岸边的田地，族人商量是修补堤岸，还是另找石料。',
    canDefer: false,
    repeatable: true,
    weight: 1,
    when: (state) => state.resources.materials >= 3 && state.resources.corn >= 1,
    choices: () => [
      {
        label: '加固河堤',
        description: '把建材用在最容易被冲垮的一段。',
        tone: 'primary',
        resultHint: '建材 -3，神恩 +3',
        resolve: (state) => ({
          state: addFavor(spendResources(state, { materials: 3 }), 3),
          result: '河堤加固，族人安心，神恩 +3。',
        }),
      },
      {
        label: '采集石料',
        description: '先派人去河里捞石料，再考虑修堤。',
        tone: 'neutral',
        resultHint: '玉米 -1，建材 +2',
        resolve: (state) => ({
          state: grantResources(spendResources(state, { corn: 1 }), { materials: 2 }),
          result: '族人从河床采回石料，建材 +2。',
        }),
      },
    ],
  },
  {
    id: 'stoneAllocation',
    kind: 'daily',
    title: '石料分配',
    label: '日常',
    description: '采石场送来一批石料。工地等着它，祭坛也等着它。',
    canDefer: false,
    repeatable: true,
    weight: 1,
    when: (state) => state.queue.length > 0 && state.resources.materials >= 2,
    choices: () => [
      {
        label: '推进队列',
        description: '把石料直接送进当前工地。',
        tone: 'primary',
        resultHint: '建造进度 +2，神恩 -2',
        resolve: (state) => ({
          state: addFavor(addBuildProgress(state, 2), -2),
          result: '石料送进工地，建造进度 +2，神恩 -2。',
        }),
      },
      {
        label: '修整祭坛',
        description: '先修祭坛，让仪式照常进行。',
        tone: 'neutral',
        resultHint: '建材 -2，神恩 +2',
        resolve: (state) => ({
          state: addFavor(spendResources(state, { materials: 2 }), 2),
          result: '祭坛得到修整，神恩 +2。',
        }),
      },
    ],
  },
  {
    id: 'nightSong',
    kind: 'daily',
    title: '夜间歌谣',
    label: '日常',
    description: '夜里有人唱起旧歌。有人需要安慰，也有人想把歌记下来。',
    canDefer: false,
    repeatable: true,
    weight: 0.8,
    when: always,
    choices: () => [
      {
        label: '安抚人心',
        description: '让歌声继续到深夜，安抚疲惫的族人。',
        tone: 'primary',
        resultHint: '神恩 +3',
        resolve: (state) => ({
          state: addFavor(state, 3),
          result: '歌声安抚了人心，神恩 +3。',
        }),
      },
      {
        label: '记录歌谣',
        description: '请萨满把歌词记下来，留给后来的人。',
        tone: 'neutral',
        resultHint: '知识 +2',
        resolve: (state) => ({
          state: grantResources(state, { knowledge: 2 }),
          result: '歌谣被记录下来，知识 +2。',
        }),
      },
    ],
  },
  {
    id: 'workshopDispute',
    kind: 'daily',
    title: '作坊争论',
    label: '日常',
    description: '工具作坊里，工匠们为工具该归谁用争执起来。',
    canDefer: false,
    repeatable: true,
    weight: 0.8,
    when: (state) => state.resources.materials >= 2 && state.resources.tools >= 1,
    choices: () => [
      {
        label: '支持作坊',
        description: '把建材拨给作坊，让他们多打几件工具。',
        tone: 'primary',
        resultHint: '建材 -2，工具 +2',
        resolve: (state) => ({
          state: grantResources(spendResources(state, { materials: 2 }), { tools: 2 }),
          result: '作坊得到建材，工具 +2。',
        }),
      },
      {
        label: '公平分配',
        description: '把现有工具收归公用，按需分配。',
        tone: 'neutral',
        resultHint: '工具 -1，神恩 +2',
        resolve: (state) => ({
          state: addFavor(spendResources(state, { tools: 1 }), 2),
          result: '工具收归公用，神恩 +2。',
        }),
      },
    ],
  },
]

export function dailyCandidates(state: GameState): DailyEventDefinition[] {
  return DAILY_EVENTS.filter((event) => !event.when || event.when(state))
}
