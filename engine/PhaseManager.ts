import { GameState } from './GameState'

export const PhaseManager = {
  advancePhase(state: GameState): GameState {
    if (state.phase === 'day') {
      return { ...state, phase: 'night', votes: {}, actionPoints: 3 }
    }
    return { ...state, phase: 'day', day: state.day + 1, votes: {}, actionPoints: 3 }
  },

  createInitialState(id: string): GameState {
    return {
      id,
      scenario: 'school',
      phase: 'day',
      day: 1,
      players: [],
      events: [],
      timeline: { public: [] },
      clues: [],
      votes: {},
      alive: [],
      result: 'ongoing',
      actionPoints: 3,
      analysisCharts: [],
      characterGoals: [],
      voteRound: 0,
      ritualRule: '',
    }
  },
}
