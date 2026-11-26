import type { EventDefinition } from '../types'
import { addBuildProgress, addFavor, grantResources } from '../stateOps'

export const TECH_EVENTS: EventDefinition[] = [
  {
    id: 'cornDomestication',
    kind: 'tech',
    title: '玉米驯化',
    label: '科技',
    description: '萨满与农人争论：应该把种子集中交给最肥的田，还是分散到不同的地块？',
    history: {
      title: '从类蜀黍到玉米',
      text: `玉米的驯化在美洲中部和南美洲有若干起源地。在美洲中部，玉米驯化大约发生于公元前4000年，地点在墨西哥南部的巴尔萨斯河小流域。这里的一些野生类蜀黍很可能就是现代玉米的“祖先”，其中亲缘关系最近的是墨西哥类蜀黍和大刍草。最早的玉米遗存发现于吉拉纳基兹（Guilá Naquitz）洞穴，碳14测年结果为公元前4250年。
        玉米被驯化后很快传播到生长条件适宜的地方，而玉米农业也成为中美洲定居生活的基础。墨西哥南部特瓦坎河谷的居民欣然接受了来自巴尔萨斯的新品种玉米种子。远古时代玉米棒的长度只有3厘米多一点，而这里发现了更大个头的干玉米棒。可见几千年来人们的主动选择对于玉米尺寸造成了巨大影响。旱期对玉米的利用可能主要集中于其富含糖分的茎秆和尚未成熟的玉米粒，或制作成玉米粥，或发酵为可携带的饮料。
        玉米、豆类和南瓜作为中美洲地区最为重要的三种植物，都在公元前8000—前6000年的墨西哥被人们所驯化。这三种作物可以在同一块土地上种植，在生长条件、营养和经济用途上互为补充，构成了中美洲地区特有的“共生三姊妹”。`,
      caveat: '游戏将漫长的驯化过程压缩为一次科技升级，为玩法抽象。',
    },
    canDefer: true,
    choices: () => [
      {
        label: '集中选育',
        description: '把最好的种子交给最肥的田，换取更高的农田产出。',
        tone: 'primary',
        resultHint: '农业基础系数 1.5→1.8；神恩 -2',
        resolve: (state) => ({
          state: {
            ...addFavor(state, -2),
            flags: { ...state.flags, cornDomesticationSpecialized: true },
          },
          result: '集中选育：农业基础系数提升至 1.8，神恩 -2。',
        }),
      },
      {
        label: '多样种植',
        description: '让不同地块各自试种，记录差异。',
        tone: 'neutral',
        resultHint: '玉米 +5、知识 +1、神恩 +2',
        resolve: (state) => ({
          state: addFavor(grantResources(state, { corn: 5, knowledge: 1 }), 2),
          result: '多样种植：玉米 +5，知识 +1，神恩 +2。',
        }),
      },
    ],
  },
  {
    id: 'pottery',
    kind: 'tech',
    title: '陶器广泛使用',
    label: '科技',
    description: '陶器开始进入储藏、生活和祭祀。你需要在储存与工具两个方向之间做出选择。',
    history: {
      title: '陶器广泛使用',
      text: '约公元前2000年—前1200年，整个中美地区开始广泛使用陶器',
    },
    canDefer: true,
    choices: () => [
      // TODO: 替换选项 （已按 3.11 核对，当前选项保留）
      {
        label: '陶器用于储存',
        description: '把陶器集中用于粮仓与储藏，提高玉米库存上限。',
        tone: 'primary',
        resultHint: '玉米上限 +10；陶窑首次建材 -1，工具加成上限 2',
        resolve: (state) => ({
          state: { ...state, potteryUse: 'storage' },
          result: '陶器用于储存：玉米上限 +10；陶窑首次建材 -1，工具加成上限 2。',
        }),
      },
      {
        label: '陶器用于工具',
        description: '把陶器用于工具与窑场，换取更高的工具产出上限。',
        tone: 'neutral',
        resultHint: '神恩 +2；陶窑工具加成上限 4',
        resolve: (state) => ({
          state: { ...addFavor(state, 2), potteryUse: 'tools' },
          result: '陶器用于工具：神恩 +2；陶窑工具加成上限 4。',
        }),
      },
    ],
  },
  {
    id: 'rubber',
    kind: 'tech',
    title: '胶球与滚木',
    label: '科技',
    description: '胶球让仪式与交换都有了新的可能。先决定这批橡胶的用途。',
    history: {
      title: '橡胶',
      text: `橡胶是现代全球经济中至关重要的工业材料，而中美地区居民使用橡胶产品的历史比世界其他地区早了至少3000年。作为一种有机质材料，橡胶在大多数考古遗址中很难保存，在饱水环境中保存情况相对较为完好。在奥尔梅克文化的中心圣洛伦佐附近的埃尔马纳蒂遗址，发现了橡胶球，它们是献给圣泉的祭品，年代在距今3000年前。
        中美地区人民将橡胶用在日常生活、休闲娱乐和宗教仪式等各个方面。阿兹特克人留下的文献中记载了橡胶的多种药用方法，玛雅人用橡胶来给武器装柄，还用它制作防水衣物。中美地区人民还赋予了橡胶精神内涵，将橡胶树分泌出的汁液与流淌着的血液联系起来，运动中的橡胶球则代表着所有运动。`,
    },
    canDefer: true,
    choices: () => [
      {
        label: '献给球赛',
        description: '把胶球用于仪式球赛，让神恩随弹跳升高。',
        tone: 'primary',
        resultHint: '神恩 +4',
        resolve: (state) => ({
          state: addFavor(state, 4),
          result: '胶球开赛：神恩 +4。',
        }),
      },
      {
        label: '用于工程',
        description: '把胶球垫在木橇下，帮助巨石与建材移动。',
        tone: 'neutral',
        resultHint: '建材 +2；建造队列非空时首项进度 +1，为空时改为建材 +3',
        resolve: (state) => {
          const withMaterials = grantResources(state, { materials: 2 })
          if (state.queue.length === 0) {
            return {
              state: grantResources(withMaterials, { materials: 1 }),
              result: '胶球垫石：建材 +3。',
            }
          }
          return {
            state: addBuildProgress(withMaterials, 1),
            result: '胶球垫石：建材 +2，队列首项进度 +1。',
          }
        },
      },
    ],
  },
  {
    id: 'jaguarTotem',
    kind: 'tech',
    title: '豹纹与图腾',
    label: '科技',
    description: '美洲豹的形态可以成为萨满的灵体，也可以成为石上的守护者。',
    history: {
      title: '美洲豹',
      // TODO: insert image
      text: `美洲豹是中美地区体型最大的野生猫科动物，体重可超过40公斤，身长接近两米。黄褐色皮毛上分布着黑色玫瑰状斑纹，也有少见的纯黑个体。它们擅长夜间伏击，能够从树上突然跃下，也是少数善于游泳的大型猫科动物。美洲豹可以猎杀鹿、猴子甚至其他豹猫科动物，几乎是中美地区最令人畏怖的掠食者。
        最早赋予美洲豹神圣意义的，是奥尔梅克人。许多奥尔梅克雕像都表现出“一人豹混合”的特征：宽阔鼻翼、翻起的上唇、露出的獠牙，象征萨满在仪式中从人转化为美洲豹灵体。
        展出的圣洛伦佐52号纪念碑正体现了这种“变形”状态：人物盘腿而坐，面部同时具有人类与豹的特征，暗示萨满借由仪式获得了森林之王的力量。著名的拉斯·利马斯1号纪念碑描绘一位年轻统治者怀抱具有显著超自然特征的“美洲豹婴儿”，可能与传承和献祭观念有关。
      `,
    },
    canDefer: true,
    choices: () => [
      {
        label: '萨满化身',
        description: '让萨满在仪式中模仿美洲豹，借森林之王的力量稳定人心。',
        tone: 'primary',
        resultHint: '神恩 +3',
        resolve: (state) => ({
          state: addFavor(state, 3),
          result: '萨满化身：神恩 +3。',
        }),
      },
      {
        label: '雕刻图腾',
        description: '把豹的形象刻进木石，让工匠在制作中学习新的技法。',
        tone: 'neutral',
        resultHint: '知识 +2；工具 +1',
        resolve: (state) => ({
          state: grantResources(state, { knowledge: 2, tools: 1 }),
          result: '豹纹图腾：知识 +2，工具 +1。',
        }),
      },
    ],
  },
  {
    id: 'calendarOmen',
    kind: 'tech',
    title: '第一笔天象',
    label: '科技',
    description: '萨满在石板上刻下第一笔日月运行，历法开始成为可传承的知识。',
    canDefer: true,
    choices: () => [
      {
        label: '记录星象',
        description: '把观测结果刻在石板上，供后来的萨满研读。',
        tone: 'primary',
        resultHint: '知识 +2',
        resolve: (state) => ({
          state: grantResources(state, { knowledge: 2 }),
          result: '记录星象：知识 +2。',
        }),
      },
      {
        label: '举行观测仪式',
        description: '在祭坛前举行观测仪式，把天象解释为神意。',
        tone: 'neutral',
        resultHint: '神恩 +4',
        resolve: (state) => ({
          state: addFavor(state, 4),
          result: '观测仪式：神恩 +4。',
        }),
      },
    ],
  },
]
