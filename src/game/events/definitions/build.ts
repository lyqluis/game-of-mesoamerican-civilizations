import type { EventDefinition } from '../types'
import { addFavor, grantResources } from '../stateOps'

export const BUILD_EVENTS: EventDefinition[] = [
  {
    id: 'priestMural',
    kind: 'build',
    title: '萨满屋的壁画',
    label: '建造支线',
    description: '萨满屋落成后，墙面留着一大片空白。画什么，将决定这座建筑记住什么。',
    canDefer: true,
    choices: () => [
      {
        label: '画下历法与星象',
        description: '让墙面成为知识的载体。',
        tone: 'primary',
        resultHint: '知识 +3',
        resolve: (state) => ({
          state: grantResources(state, { knowledge: 3 }),
          result: '壁画记录历法，知识 +3。',
        }),
      },
      {
        label: '画下神祇与祭仪',
        description: '让墙面成为信仰的宣言。',
        tone: 'neutral',
        resultHint: '神恩 +4',
        resolve: (state) => ({
          state: addFavor(state, 4),
          result: '壁画记录祭仪，神恩 +4。',
        }),
      },
    ],
  },
]
