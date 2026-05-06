import { CharacterInstance, AnalysisChart, BeliefEntry, BehaviorExpectation } from './GameState'

export const AnalysisChartEngine = {
  createInitialChart(ownerId: string, allPlayers: CharacterInstance[]): AnalysisChart {
    const owner = allPlayers.find(p => p.id === ownerId)
    const beliefs: BeliefEntry[] = allPlayers
      .filter(p => p.id !== ownerId)
      .map(p => ({
        characterId: p.id,
        wolfProbability: owner?.werewolf && p.werewolf ? 0.0 : 0.3,
        suspicionReasons: [],
        trustLevel: 0.7,
      }))

    return {
      ownerId,
      beliefs,
      behaviorExpectations: [],
      lastUpdated: { day: 0, phase: 'day' },
    }
  },

  updateBelief(chart: AnalysisChart, targetId: string, delta: number, reason: string): AnalysisChart {
    return {
      ...chart,
      beliefs: chart.beliefs.map(b => {
        if (b.characterId !== targetId) return b
        const newProb = Math.min(1.0, Math.max(0.0, b.wolfProbability + delta))
        return {
          ...b,
          wolfProbability: newProb,
          suspicionReasons: reason ? [...b.suspicionReasons, reason] : b.suspicionReasons,
        }
      }),
    }
  },

  addBehaviorExpectation(
    chart: AnalysisChart,
    characterId: string,
    triggerEventType: string,
    expectedIntent: string
  ): AnalysisChart {
    const expectation: BehaviorExpectation = {
      characterId, triggerEventType, expectedIntent, triggered: false,
    }
    return { ...chart, behaviorExpectations: [...chart.behaviorExpectations, expectation] }
  },

  markSilenceAsAnomaly(chart: AnalysisChart, characterId: string, eventType: string): AnalysisChart {
    let updated = {
      ...chart,
      behaviorExpectations: chart.behaviorExpectations.map(e =>
        e.characterId === characterId && e.triggerEventType === eventType
          ? { ...e, triggered: true }
          : e
      ),
    }
    return AnalysisChartEngine.updateBelief(updated, characterId, 0.25, '应有反应却沉默')
  },

  createInitialCharts(players: CharacterInstance[]): AnalysisChart[] {
    return players.map(p => AnalysisChartEngine.createInitialChart(p.id, players))
  },

  getBeliefOf(chart: AnalysisChart, targetId: string): BeliefEntry | undefined {
    return chart.beliefs.find(b => b.characterId === targetId)
  },
}
