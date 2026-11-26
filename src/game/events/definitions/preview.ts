import type { EventDefinition } from '../types'

export const PREVIEW_EVENTS: EventDefinition[] = [
  {
    id: 'mayaWriting',
    kind: 'preview',
    title: '玛雅书写系统',
    label: '跨时代预告',
    description: '远方的商队谈起一种用点与杠记录日期的书写传统。萨满们听得入了神。',
    canDefer: true,
    choices: () => [
      {
        label: '知道了',
        description: '萨满把点与杠的计数法记在树皮纸上，留待后人。',
        tone: 'neutral',
        resultHint: '无即时变化',
        resolve: (state) => ({
          state,
          result: '萨满记下了点与杠的计数传统。',
        }),
      },
    ],
  },
]
