import { VoteMeetingManager } from '../engine/VoteMeetingManager'
import { CharacterInstance, GameState } from '../engine/GameState'

function makeChar(id: string, personality: string[] = [], alive = true): CharacterInstance {
  return {
    id, name: id, gender: 'male', role: '', werewolf: false, alive,
    personality, ability: { name: '', desc: '' },
    secrets: [], relationships: {}, known: [], discoveredSecrets: [],
  }
}

function makeState(players: CharacterInstance[], votes: Record<string, string> = {}): GameState {
  return {
    id: 'test', scenario: 'school', phase: 'day', day: 1,
    players, events: [], timeline: { public: [] },
    clues: [], votes, alive: players.filter(p => p.alive).map(p => p.id),
    result: 'ongoing', actionPoints: 3, analysisCharts: [], characterGoals: [],
    voteRound: 0, ritualRule: '',
  }
}

describe('VoteMeetingManager', () => {
  describe('startMeeting', () => {
    it('sets voteRound to 1 and clears votes', () => {
      const state = makeState([], { a: 'b' })
      const next = VoteMeetingManager.startMeeting(state)
      expect(next.voteRound).toBe(1)
      expect(next.votes).toEqual({})
    })
  })

  describe('endMeeting', () => {
    it('resets voteRound to 0 and clears delegate', () => {
      const state = { ...makeState([]), voteRound: 3, voteDelegate: 'a' }
      const next = VoteMeetingManager.endMeeting(state)
      expect(next.voteRound).toBe(0)
      expect(next.voteDelegate).toBeUndefined()
    })
  })

  describe('setDelegate', () => {
    it('sets voteDelegate', () => {
      const state = makeState([makeChar('a')])
      const next = VoteMeetingManager.setDelegate(state, 'a')
      expect(next.voteDelegate).toBe('a')
    })
  })

  describe('tallyVotes', () => {
    it('returns eliminated id on clear winner', () => {
      const result = VoteMeetingManager.tallyVotes({ a: 'c', b: 'c', c: 'a' })
      expect(result).toEqual({ eliminated: 'c', tiebreak: false })
    })

    it('returns tiebreak true on tie', () => {
      const result = VoteMeetingManager.tallyVotes({ a: 'b', b: 'a' })
      expect(result).toEqual({ eliminated: null, tiebreak: true })
    })

    it('returns eliminated null when votes empty', () => {
      const result = VoteMeetingManager.tallyVotes({})
      expect(result).toEqual({ eliminated: null, tiebreak: false })
    })
  })

  describe('getTiedCandidates', () => {
    it('returns ids with equal highest votes', () => {
      const tied = VoteMeetingManager.getTiedCandidates({ a: 'b', c: 'b', d: 'e', f: 'e' })
      expect(tied.sort()).toEqual(['b', 'e'])
    })
  })
})
