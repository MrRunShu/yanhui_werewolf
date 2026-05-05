import { GameState } from './GameState'

export const PhaseManager = {
  advancePhase(state: GameState): GameState {
    if (state.phase === 'day') {
      return { ...state, phase: 'night', votes: {} }
    }
    return { ...state, phase: 'day', day: state.day + 1, votes: {} }
  },

  createInitialState(id: string): GameState {
    return {
      id,
      scenario: 'school',
      phase: 'day',
      day: 1,
      players: [],
      protagonist: { knownFacts: [] },
      events: [],
      timeline: { public: [], hidden: [] },
      clues: [],
      votes: {},
      alive: [],
      result: 'ongoing',
    }
  },
}
