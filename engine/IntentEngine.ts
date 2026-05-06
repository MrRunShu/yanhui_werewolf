import { CharacterInstance, CharacterGoals, AnalysisChart, Intent, GameState } from './GameState'

const DOMINANT_PERSONALITIES = ['急躁', '强势', '聪明', '有组织力', '冲动']
const WOLF_PROB_THRESHOLD = 0.5

export const IntentEngine = {
  calculate(
    character: CharacterInstance,
    goals: CharacterGoals,
    chart: AnalysisChart,
    state: GameState
  ): Intent {
    const topGoal = goals.goals[0]
    if (!topGoal) return { action: 'stay_silent', urgency: 'low' }

    if (topGoal.type === 'eliminate' && topGoal.targetId) {
      return { action: 'accuse', target: topGoal.targetId, urgency: 'high', reason: '消灭目标' }
    }

    if (topGoal.type === 'protect' && topGoal.targetId) {
      const recentlyAccused = state.events.slice(-5).some(
        e => e.type === 'dialogue' && e.target === topGoal.targetId
      )
      if (recentlyAccused) {
        return { action: 'defend', target: topGoal.targetId, urgency: 'high', reason: '保护目标' }
      }
    }

    if (topGoal.type === 'faction_win') {
      const validTargets = chart.beliefs.filter(b => {
        const p = state.players.find(p => p.id === b.characterId)
        if (!p || !p.alive) return false
        if (character.werewolf && p.werewolf) return false
        return true
      })
      const highest = validTargets.sort((a, b) => b.wolfProbability - a.wolfProbability)[0]
      if (highest && highest.wolfProbability > WOLF_PROB_THRESHOLD) {
        return { action: 'accuse', target: highest.characterId, urgency: 'mid', reason: '狼人嫌疑高' }
      }
      return { action: 'probe', urgency: 'low' }
    }

    if (topGoal.type === 'survive') {
      return { action: 'deflect', urgency: 'mid' }
    }

    return { action: 'stay_silent', urgency: 'low' }
  },

  isFirstSpeaker(character: CharacterInstance, state: GameState): boolean {
    if (!character.personality.some(p => DOMINANT_PERSONALITIES.includes(p))) return false

    const aliveIds = state.players.filter(p => p.alive).map(p => p.id)
    const avgProbs = aliveIds.map(id => {
      const charCharts = state.analysisCharts.filter(c => c.ownerId !== id)
      const total = charCharts.reduce((sum, c) => {
        const belief = c.beliefs.find(b => b.characterId === id)
        return sum + (belief?.wolfProbability ?? 0.3)
      }, 0)
      return { id, avg: charCharts.length > 0 ? total / charCharts.length : 0.3 }
    }).sort((a, b) => a.avg - b.avg)

    return avgProbs[0]?.id === character.id
  },
}
