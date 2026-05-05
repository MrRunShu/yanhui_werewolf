import { PhaseManager } from '../engine/PhaseManager'
import { GameState } from '../engine/GameState'

function makeState(phase: 'day' | 'night', day: number): GameState {
  return {
    id: 'test', scenario: 'school', phase, day,
    players: [], protagonist: { knownFacts: [] },
    events: [], timeline: { public: [], hidden: [] },
    clues: [], votes: {}, alive: [], result: 'ongoing',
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
  })

  describe('createInitialState', () => {
    it('creates state at day 1, day phase', () => {
      const state = PhaseManager.createInitialState('test-id')
      expect(state.day).toBe(1)
      expect(state.phase).toBe('day')
      expect(state.result).toBe('ongoing')
    })
  })
})
