import { CharacterInstance, CharacterGoals, Goal, GameState, GameEvent } from './GameState'

export const GoalSystem = {
  createInitialGoals(character: CharacterInstance): CharacterGoals {
    const goals: Goal[] = [
      { type: 'survive', priority: 5 },
      { type: 'faction_win', priority: 7 },
    ]

    for (const [targetId, rel] of Object.entries(character.relationships)) {
      if (rel.affinity >= 65) {
        goals.push({ type: 'protect', targetId, priority: 6 })
      }
    }

    return {
      ownerId: character.id,
      goals: goals.sort((a, b) => b.priority - a.priority),
      history: [],
    }
  },

  checkTriggers(state: GameState, event: GameEvent): CharacterGoals[] {
    if (event.type !== 'death_announcement') return state.characterGoals

    const deadId = event.target
    if (!deadId) return state.characterGoals

    return state.characterGoals.map(cg => {
      const protectGoal = cg.goals.find(g => g.type === 'protect' && g.targetId === deadId)
      if (!protectGoal) return cg

      const before = cg.goals
      const newGoals = cg.goals
        .filter(g => !(g.type === 'protect' && g.targetId === deadId))
        .map(g => g.type === 'faction_win' ? { ...g, priority: Math.max(g.priority, 9) } : g)
        .sort((a, b) => b.priority - a.priority)

      return {
        ...cg,
        goals: newGoals,
        history: [...cg.history, {
          changedAt: { day: event.day, phase: event.phase },
          trigger: `${deadId} 死亡`,
          before,
          after: newGoals,
        }],
      }
    })
  },

  createInitialChartsAndGoals(players: CharacterInstance[]): CharacterGoals[] {
    return players.map(p => GoalSystem.createInitialGoals(p))
  },
}
