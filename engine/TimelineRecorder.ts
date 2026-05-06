import { GameState, GameEvent } from './GameState'

export const TimelineRecorder = {
  recordEvent(state: GameState, event: GameEvent): GameState {
    const updatedPlayers = state.players.map(p =>
      event.knownBy.includes(p.id)
        ? { ...p, known: [...p.known, event] }
        : p
    )
    const isPublic = event.knownBy.includes('protagonist')
    return {
      ...state,
      events: [...state.events, event],
      players: updatedPlayers,
      timeline: isPublic
        ? { public: [...state.timeline.public, event] }
        : state.timeline,
    }
  },

  recordToAll(state: GameState, event: GameEvent): GameState {
    const allAliveIds = state.players.filter(p => p.alive).map(p => p.id)
    return TimelineRecorder.recordEvent(state, { ...event, knownBy: allAliveIds })
  },

  recordToWolves(state: GameState, event: GameEvent): GameState {
    const wolfIds = state.players.filter(p => p.werewolf && p.alive).map(p => p.id)
    return TimelineRecorder.recordEvent(state, { ...event, knownBy: wolfIds })
  },

  recordSystem(state: GameState, event: GameEvent): GameState {
    return { ...state, events: [...state.events, event] }
  },
}
