import { PhaseManager } from '../engine/PhaseManager'
import { GameState } from '../engine/GameState'

function makeState(phase: 'day' | 'night', day: number): GameState {
  return {
    id: 'test', scenario: 'school', phase, day,
    players: [], events: [], timeline: { public: [] },
    clues: [], votes: {}, alive: [], result: 'ongoing',
    actionPoints: 3, analysisCharts: [], characterGoals: [],
    voteRound: 0, ritualRule: '',
  }
}

describe('PhaseManager', () => {
  describe('advancePhase', () => {
    it('transitions day -> night on same day', () => {
      const state = makeState('day', 1)
      const next = PhaseManager.advancePhase(state)
      expect(next.phase).toBe('night')
      expect(next.day).toBe(1)
    })

    it('transitions night -> day and increments day counter', () => {
      const state = makeState('night', 1)
      const next = PhaseManager.advancePhase(state)
      expect(next.phase).toBe('day')
      expect(next.day).toBe(2)
    })

    it('resets votes on phase transition', () => {
      const state = { ...makeState('day', 1), votes: { a: 'b', c: 'b' } }
      const next = PhaseManager.advancePhase(state)
      expect(next.votes).toEqual({})
    })

    it('resets actionPoints to 3 on phase advance', () => {
      const state = { ...makeState('day', 1), actionPoints: 0 }
      const next = PhaseManager.advancePhase(state)
      expect(next.actionPoints).toBe(3)
    })
  })

  describe('createInitialState', () => {
    it('creates state at day 1, day phase', () => {
      const state = PhaseManager.createInitialState('test-id')
      expect(state.day).toBe(1)
      expect(state.phase).toBe('day')
      expect(state.result).toBe('ongoing')
    })

    it('initializes actionPoints, voteRound, and ritualRule', () => {
      const state = PhaseManager.createInitialState('test-id')
      expect(state.actionPoints).toBe(3)
      expect(state.voteRound).toBe(0)
      expect(state.ritualRule).toBe('')
    })
  })
})
