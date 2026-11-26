import type { EventDefinition } from '../types'
import { grantResources } from '../stateOps'

export const ARRIVAL_EVENT: EventDefinition = {
  id: 'arrival',
  kind: 'opening',
  title: '人类到达美洲',
  label: '开篇',
  description: '迁徙的队伍穿过大陆桥，抵达这片河流与火山交织的土地。你们需要决定第一处落脚点。',
  canDefer: false,
  story: [
    {
      title: '跨越大陆桥',
      text: '冰川退去后，猎人与采集者沿着兽群踏出的道路南下。海风、河谷与火山在远方交汇。',
    },
    {
      title: '河流与火山',
      text: '你们抵达一片被河流切开的沃土。火山灰让土壤肥沃，河岸适合种植，山林提供石料与木材。',
    },
    {
      title: '第一处落脚点',
      text: '族长摊开记忆中的地形：向北追随兽群，还是沿海岸线定居？这个选择将决定第一批储粮与建材。',
    },
  ],
  choices: () => [
    {
      label: '追随兽群南下',
      description: '沿着兽群踏出的道路进入河谷，追逐更稳定的食物来源。',
      // TODO: tone 属性有作用吗？
      tone: 'primary',
      resultHint: '玉米 +5、建材 -2',
      resolve: (state) => ({
        state: grantResources(state, { corn: 5, materials: -2 }),
        result: '队伍追随兽群南下，获得玉米 +5、建材 -2。',
      }),
    },
    {
      label: '沿海岸线定居',
      description: '在海风与潮汐之间落脚，便于收集石料与贝壳。',
      tone: 'neutral',
      resultHint: '建材 +4、玉米 -2',
      resolve: (state) => ({
        state: grantResources(state, { materials: 4, corn: -2 }),
        result: '队伍沿海岸线定居，获得建材 +4、玉米 -2。',
      }),
    },
  ],
}
