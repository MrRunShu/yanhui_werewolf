import { GameState } from './GameState'

export const VoteMeetingManager = {
  startMeeting(state: GameState): GameState {
    return { ...state, voteRound: 1, votes: {} }
  },

  endMeeting(state: GameState): GameState {
    const { voteDelegate: _, ...rest } = state
    return { ...rest, voteRound: 0, votes: {} }
  },

  advanceRound(state: GameState): GameState {
    return { ...state, voteRound: state.voteRound + 1, votes: {} }
  },

  setDelegate(state: GameState, delegateId: string): GameState {
    return { ...state, voteDelegate: delegateId }
  },

  tallyVotes(votes: Record<string, string>): { eliminated: string | null; tiebreak: boolean } {
    const tally: Record<string, number> = {}
    for (const targetId of Object.values(votes)) {
      tally[targetId] = (tally[targetId] ?? 0) + 1
    }
    const entries = Object.entries(tally).sort((a, b) => b[1] - a[1])
    if (entries.length === 0) return { eliminated: null, tiebreak: false }
    if (entries.length > 1 && entries[0][1] === entries[1][1]) {
      return { eliminated: null, tiebreak: true }
    }
    return { eliminated: entries[0][0], tiebreak: false }
  },

  getTiedCandidates(votes: Record<string, string>): string[] {
    const tally: Record<string, number> = {}
    for (const targetId of Object.values(votes)) {
      tally[targetId] = (tally[targetId] ?? 0) + 1
    }
    const entries = Object.entries(tally).sort((a, b) => b[1] - a[1])
    if (entries.length < 2 || entries[0][1] !== entries[1][1]) return []
    const maxVotes = entries[0][1]
    return entries.filter(([, v]) => v === maxVotes).map(([k]) => k)
  },
}
