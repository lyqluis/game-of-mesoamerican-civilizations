import { CIVILIZATION_TARGET } from '../constants'
import type { GameState } from '../types'

export function applyLaVentaPenalty(state: GameState): GameState {
  if (
    !state.flags.laVentaPenalty ||
    state.disastersFaced < 1 ||
    state.flags.laVentaPenaltyApplied
  ) {
    return state
  }
  return {
    ...state,
    civilization: Math.max(0, state.civilization - 3),
    flags: { ...state.flags, laVentaPenaltyApplied: true },
  }
}

export function enterMaya(state: GameState): GameState {
  if (state.status !== 'playing') return state
  if (!state.mainChain.completed.includes('firstDate')) return state
  const gateOpen = state.flags.mayaGateDeferred || state.currentEvent?.id === 'mayaGate'
  if (!gateOpen && state.civilization < CIVILIZATION_TARGET) return state

  const next: GameState = {
    ...state,
    status: 'eraEnd',
    eraSuccess: true,
    eraFailureReason: null,
    currentEvent: null,
    pendingEvents: [],
    flags: { ...state.flags, mayaGateDeferred: false },
  }
  return applyLaVentaPenalty(next)
}
