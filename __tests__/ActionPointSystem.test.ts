import { ActionPointSystem } from '../engine/ActionPointSystem'
import { GameState } from '../engine/GameState'

function makeState(actionPoints: number): GameState {
  return {
    id: 'test', scenario: 'school', phase: 'day', day: 1,
    players: [], events: [], timeline: { public: [] },
    clues: [], votes: {}, alive: [], result: 'ongoing',
    actionPoints, analysisCharts: [], characterGoals: [],
    voteRound: 0, ritualRule: '',
  }
}

describe('ActionPointSystem', () => {
  describe('canAct', () => {
    it('returns true when actionPoints > 0', () => {
      expect(ActionPointSystem.canAct(makeState(3))).toBe(true)
      expect(ActionPointSystem.canAct(makeState(1))).toBe(true)
    })
    it('returns false when actionPoints === 0', () => {
      expect(ActionPointSystem.canAct(makeState(0))).toBe(false)
    })
  })

  describe('deduct', () => {
    it('returns state with actionPoints - 1', () => {
      const next = ActionPointSystem.deduct(makeState(3))
      expect(next?.actionPoints).toBe(2)
    })
    it('returns null when actionPoints === 0', () => {
      expect(ActionPointSystem.deduct(makeState(0))).toBeNull()
    })
  })

  describe('reset', () => {
    it('resets actionPoints to 3', () => {
      const next = ActionPointSystem.reset(makeState(0))
      expect(next.actionPoints).toBe(3)
    })
  })
})
