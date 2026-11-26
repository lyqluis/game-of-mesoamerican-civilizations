import type { GameState } from '../../types'
import type { EventDefinition } from '../types'
import { enterMaya } from '../progress'

function deferMayaGate(state: GameState) {
  return {
    state: {
      ...state,
      flags: { ...state.flags, mayaGateDeferred: true },
    },
    result: '你决定留在奥尔梅克继续经营，可随时从事件记录进入玛雅。',
    choiceLabel: '稍后进入',
    status: 'deferred' as const,
    triggerType: 'gate' as const,
  }
}

export const GATE_EVENTS: EventDefinition[] = [
  {
    id: 'mayaGate',
    kind: 'gate',
    title: '玛雅之门',
    label: '时代门槛',
    description:
      '主线工程已经完成，文明点也达到了门槛。萨满们请你决定：现在就踏入玛雅时代，还是留在奥尔梅克继续经营？',
    canDefer: false,
    choices: () => [
      {
        label: '进入玛雅',
        description: '结束奥尔梅克时代，开启下一段历史。',
        tone: 'primary',
        resultHint: '立即进入玛雅时代',
        resolve: (state) => ({
          state: enterMaya(state),
          result: '奥尔梅克时代结束，玛雅时代开启。',
          triggerType: 'gate',
        }),
      },
      {
        label: '稍后进入',
        description: '留在奥尔梅克继续经营，事件记录会保留进入按钮。',
        tone: 'neutral',
        resultHint: '继续经营，稍后可随时进入',
        resolve: deferMayaGate,
      },
    ],
    defer: deferMayaGate,
  },
]
