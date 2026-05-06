import { AnalysisChartEngine } from '../engine/AnalysisChartEngine'
import { CharacterInstance, GameEvent, makeEventId } from '../engine/GameState'

function makeChar(id: string, werewolf: boolean, personality: string[] = [], alive = true): CharacterInstance {
  return {
    id, name: id, gender: 'male', role: '', werewolf, alive,
    personality, ability: { name: '', desc: '' },
    secrets: [], relationships: {}, known: [], discoveredSecrets: [],
  }
}

describe('AnalysisChartEngine', () => {
  describe('createInitialChart', () => {
    it('creates a chart for each other player', () => {
      const players = [makeChar('a', false), makeChar('b', false), makeChar('c', true)]
      const chart = AnalysisChartEngine.createInitialChart('a', players)
      expect(chart.ownerId).toBe('a')
      expect(chart.beliefs).toHaveLength(2)
    })

    it('sets initial wolfProbability to 0.3', () => {
      const players = [makeChar('a', false), makeChar('b', true)]
      const chart = AnalysisChartEngine.createInitialChart('a', players)
      expect(chart.beliefs[0].wolfProbability).toBe(0.3)
    })

    it('wolves know their teammates (wolfProbability = 0.0 for ally)', () => {
      const players = [makeChar('wolf1', true), makeChar('wolf2', true), makeChar('v', false)]
      const chart = AnalysisChartEngine.createInitialChart('wolf1', players)
      const allyStat = chart.beliefs.find(b => b.characterId === 'wolf2')!
      expect(allyStat.wolfProbability).toBe(0.0)
    })
  })

  describe('addBehaviorExpectation', () => {
    it('adds expectation to chart', () => {
      const players = [makeChar('a', false), makeChar('b', false)]
      let chart = AnalysisChartEngine.createInitialChart('a', players)
      chart = AnalysisChartEngine.addBehaviorExpectation(chart, 'b', 'death_announcement', 'stay_silent')
      expect(chart.behaviorExpectations).toHaveLength(1)
    })
  })

  describe('markSilenceAsAnomaly', () => {
    it('increases wolfProbability for character who did not react', () => {
      const players = [makeChar('a', false), makeChar('b', false)]
      let chart = AnalysisChartEngine.createInitialChart('a', players)
      chart = AnalysisChartEngine.addBehaviorExpectation(chart, 'b', 'death_announcement', 'stay_silent')
      chart = AnalysisChartEngine.markSilenceAsAnomaly(chart, 'b', 'death_announcement')
      const belief = chart.beliefs.find(b => b.characterId === 'b')!
      expect(belief.wolfProbability).toBeGreaterThan(0.3)
    })

    it('marks expectation as triggered', () => {
      const players = [makeChar('a', false), makeChar('b', false)]
      let chart = AnalysisChartEngine.createInitialChart('a', players)
      chart = AnalysisChartEngine.addBehaviorExpectation(chart, 'b', 'death_announcement', 'accuse')
      chart = AnalysisChartEngine.markSilenceAsAnomaly(chart, 'b', 'death_announcement')
      expect(chart.behaviorExpectations[0].triggered).toBe(true)
    })
  })

  describe('updateBelief', () => {
    it('clamps wolfProbability between 0 and 1', () => {
      const players = [makeChar('a', false), makeChar('b', false)]
      let chart = AnalysisChartEngine.createInitialChart('a', players)
      chart = AnalysisChartEngine.updateBelief(chart, 'b', 2.0, 'test reason')
      expect(chart.beliefs.find(b => b.characterId === 'b')!.wolfProbability).toBe(1.0)
    })

    it('adds suspicion reason', () => {
      const players = [makeChar('a', false), makeChar('b', false)]
      let chart = AnalysisChartEngine.createInitialChart('a', players)
      chart = AnalysisChartEngine.updateBelief(chart, 'b', 0.1, '异常沉默')
      expect(chart.beliefs.find(b => b.characterId === 'b')!.suspicionReasons).toContain('异常沉默')
    })
  })
})
