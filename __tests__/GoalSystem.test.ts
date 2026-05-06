import { GoalSystem } from '../engine/GoalSystem'
import { CharacterInstance, GameState, GameEvent, makeEventId } from '../engine/GameState'

function makeChar(id: string, werewolf: boolean, relationships: Record<string, { type: string; affinity: number }> = {}): CharacterInstance {
  return {
    id, name: id, gender: 'male', role: '', werewolf, alive: true,
    personality: [], ability: { name: '', desc: '' },
    secrets: [], relationships, known: [], discoveredSecrets: [],
  }
}

function makeState(players: CharacterInstance[]): GameState {
  return {
    id: 'test', scenario: 'school', phase: 'day', day: 1,
    players, events: [], timeline: { public: [] },
    clues: [], votes: {}, alive: players.map(p => p.id), result: 'ongoing',
    actionPoints: 3, analysisCharts: [], characterGoals: [],
    voteRound: 0, ritualRule: '',
  }
}

describe('GoalSystem', () => {
  describe('createInitialGoals', () => {
    it('always includes survive and faction_win', () => {
      const goals = GoalSystem.createInitialGoals(makeChar('a', false))
      const types = goals.goals.map(g => g.type)
      expect(types).toContain('survive')
      expect(types).toContain('faction_win')
    })

    it('adds protect goal for high-affinity relationships (>=65)', () => {
      const char = makeChar('a', false, {
        'b': { type: '恋人', affinity: 80 },
        'c': { type: '普通', affinity: 30 },
      })
      const goals = GoalSystem.createInitialGoals(char)
      const protectGoals = goals.goals.filter(g => g.type === 'protect')
      expect(protectGoals).toHaveLength(1)
      expect(protectGoals[0].targetId).toBe('b')
    })

    it('goals are sorted by priority descending', () => {
      const goals = GoalSystem.createInitialGoals(makeChar('a', false))
      const priorities = goals.goals.map(g => g.priority)
      expect(priorities).toEqual([...priorities].sort((a, b) => b - a))
    })

    it('initializes empty history', () => {
      const goals = GoalSystem.createInitialGoals(makeChar('a', false))
      expect(goals.history).toHaveLength(0)
    })
  })

  describe('checkTriggers', () => {
    it('removes protect goal when protected target dies', () => {
      const char = makeChar('a', false, { 'b': { type: '恋人', affinity: 80 } })
      const charGoals = GoalSystem.createInitialGoals(char)
      const state = {
        ...makeState([char, makeChar('b', false)]),
        characterGoals: [charGoals],
      }
      const deathEvent: GameEvent = {
        id: makeEventId(), type: 'death_announcement',
        target: 'b', day: 1, phase: 'day', desc: 'b died', knownBy: ['a'],
      }
      const next = GoalSystem.checkTriggers(state, deathEvent)
      const aGoals = next.find(g => g.ownerId === 'a')!
      expect(aGoals.goals.filter(g => g.type === 'protect' && g.targetId === 'b')).toHaveLength(0)
    })

    it('records history entry when goal changes', () => {
      const char = makeChar('a', false, { 'b': { type: '恋人', affinity: 80 } })
      const charGoals = GoalSystem.createInitialGoals(char)
      const state = {
        ...makeState([char, makeChar('b', false)]),
        characterGoals: [charGoals],
      }
      const deathEvent: GameEvent = {
        id: makeEventId(), type: 'death_announcement',
        target: 'b', day: 1, phase: 'day', desc: 'b died', knownBy: ['a'],
      }
      const next = GoalSystem.checkTriggers(state, deathEvent)
      const aGoals = next.find(g => g.ownerId === 'a')!
      expect(aGoals.history).toHaveLength(1)
    })

    it('does not change goals when event is unrelated', () => {
      const char = makeChar('a', false)
      const charGoals = GoalSystem.createInitialGoals(char)
      const state = { ...makeState([char]), characterGoals: [charGoals] }
      const otherEvent: GameEvent = {
        id: makeEventId(), type: 'dialogue',
        day: 1, phase: 'day', desc: 'talk', knownBy: ['a'],
      }
      const next = GoalSystem.checkTriggers(state, otherEvent)
      expect(next[0].history).toHaveLength(0)
    })
  })
})
