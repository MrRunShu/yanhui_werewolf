import { IntentEngine } from '../engine/IntentEngine'
import { CharacterInstance, CharacterGoals, AnalysisChart, GameState } from '../engine/GameState'

function makeChar(id: string, werewolf: boolean, personality: string[] = []): CharacterInstance {
  return {
    id, name: id, gender: 'male', role: '', werewolf, alive: true,
    personality, ability: { name: '', desc: '' },
    secrets: [], relationships: {}, known: [], discoveredSecrets: [],
  }
}

function makeGoals(ownerId: string, goalTypes: Array<{ type: string; priority: number; targetId?: string }>): CharacterGoals {
  return {
    ownerId,
    goals: goalTypes.map(g => ({ type: g.type as 'survive' | 'faction_win' | 'protect' | 'eliminate', priority: g.priority, targetId: g.targetId })),
    history: [],
  }
}

function makeChart(ownerId: string, beliefs: Array<{ id: string; prob: number }>): AnalysisChart {
  return {
    ownerId,
    beliefs: beliefs.map(b => ({
      characterId: b.id, wolfProbability: b.prob,
      suspicionReasons: [], trustLevel: 1 - b.prob,
    })),
    behaviorExpectations: [],
    lastUpdated: { day: 1, phase: 'day' },
  }
}

function makeState(players: CharacterInstance[], analysisCharts: AnalysisChart[] = []): GameState {
  return {
    id: 'test', scenario: 'school', phase: 'day', day: 1,
    players, events: [], timeline: { public: [] },
    clues: [], votes: {}, alive: players.filter(p => p.alive).map(p => p.id),
    result: 'ongoing', actionPoints: 3, analysisCharts,
    characterGoals: [], voteRound: 0, ritualRule: '',
  }
}

describe('IntentEngine', () => {
  describe('calculate', () => {
    it('returns accuse when top goal is eliminate with target', () => {
      const char = makeChar('a', false)
      const goals = makeGoals('a', [{ type: 'eliminate', priority: 9, targetId: 'b' }])
      const chart = makeChart('a', [{ id: 'b', prob: 0.3 }])
      const intent = IntentEngine.calculate(char, goals, chart, makeState([char, makeChar('b', false)]))
      expect(intent.action).toBe('accuse')
      expect(intent.target).toBe('b')
    })

    it('returns accuse for highest wolfProbability when faction_win is top goal', () => {
      const char = makeChar('a', false)
      const goals = makeGoals('a', [{ type: 'faction_win', priority: 7 }])
      const chart = makeChart('a', [{ id: 'b', prob: 0.8 }, { id: 'c', prob: 0.2 }])
      const state = makeState([char, makeChar('b', false), makeChar('c', false)])
      const intent = IntentEngine.calculate(char, goals, chart, state)
      expect(intent.action).toBe('accuse')
      expect(intent.target).toBe('b')
    })

    it('returns probe or stay_silent when no high suspect', () => {
      const char = makeChar('a', false)
      const goals = makeGoals('a', [{ type: 'faction_win', priority: 7 }])
      const chart = makeChart('a', [{ id: 'b', prob: 0.3 }])
      const intent = IntentEngine.calculate(char, goals, chart, makeState([char, makeChar('b', false)]))
      expect(['probe', 'stay_silent']).toContain(intent.action)
    })

    it('wolves do not accuse their teammates', () => {
      const wolf1 = makeChar('wolf1', true)
      const wolf2 = makeChar('wolf2', true)
      const goals = makeGoals('wolf1', [{ type: 'faction_win', priority: 7 }])
      const chart = makeChart('wolf1', [{ id: 'wolf2', prob: 0.0 }, { id: 'villager', prob: 0.6 }])
      const state = makeState([wolf1, wolf2, makeChar('villager', false)])
      const intent = IntentEngine.calculate(wolf1, goals, chart, state)
      expect(intent.target).not.toBe('wolf2')
    })
  })

  describe('isFirstSpeaker', () => {
    it('returns true for dominant personality + lowest avg wolf prob', () => {
      const char = makeChar('a', false, ['急躁'])
      const others = [makeChar('b', false), makeChar('c', false)]
      const charts = [
        makeChart('b', [{ id: 'a', prob: 0.1 }, { id: 'c', prob: 0.5 }]),
        makeChart('c', [{ id: 'a', prob: 0.1 }, { id: 'b', prob: 0.4 }]),
      ]
      const state = makeState([char, ...others], charts)
      expect(IntentEngine.isFirstSpeaker(char, state)).toBe(true)
    })

    it('returns false for non-dominant personality', () => {
      const char = makeChar('a', false, ['内敛'])
      const state = makeState([char])
      expect(IntentEngine.isFirstSpeaker(char, state)).toBe(false)
    })
  })
})
