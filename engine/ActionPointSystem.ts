import { GameState } from './GameState'

export const ActionPointSystem = {
  canAct(state: GameState): boolean {
    return state.actionPoints > 0
  },

  deduct(state: GameState): GameState | null {
    if (state.actionPoints <= 0) return null
    return { ...state, actionPoints: state.actionPoints - 1 }
  },

  reset(state: GameState): GameState {
    return { ...state, actionPoints: 3 }
  },
}
