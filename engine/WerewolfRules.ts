import { CharacterInstance } from './GameState'

export const WerewolfRules = {
  checkResult(players: CharacterInstance[]): 'ongoing' | 'villagers_win' | 'werewolves_win' {
    const alive = players.filter(p => p.alive)
    const wolves = alive.filter(p => p.werewolf).length
    const villagers = alive.filter(p => !p.werewolf).length

    if (wolves === 0) return 'villagers_win'
    if (wolves >= villagers) return 'werewolves_win'
    return 'ongoing'
  },

  tallyVotes(votes: Record<string, string>): string | null {
    const tally: Record<string, number> = {}
    for (const target of Object.values(votes)) {
      tally[target] = (tally[target] ?? 0) + 1
    }

    const entries = Object.entries(tally)
    if (entries.length === 0) return null

    entries.sort((a, b) => b[1] - a[1])
    if (entries.length > 1 && entries[0][1] === entries[1][1]) return null
    return entries[0][0]
  },

  eliminatePlayer(players: CharacterInstance[], targetId: string): CharacterInstance[] {
    return players.map(p => p.id === targetId ? { ...p, alive: false } : p)
  },
}
