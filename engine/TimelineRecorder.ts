import { GameState, GameEvent } from './GameState'

export const TimelineRecorder = {
  recordPublic(state: GameState, event: GameEvent): GameState {
    return {
      ...state,
      events: [...state.events, event],
      timeline: {
        ...state.timeline,
        public: [...state.timeline.public, event],
      },
    }
  },

  recordHidden(state: GameState, event: GameEvent): GameState {
    return {
      ...state,
      timeline: {
        ...state.timeline,
        hidden: [...state.timeline.hidden, event],
      },
    }
  },

  recordToCharacterPerspective(
    state: GameState,
    event: GameEvent,
    characterId: string
  ): GameState {
    return {
      ...state,
      players: state.players.map(p =>
        p.id === characterId
          ? { ...p, perspective: [...p.perspective, event] }
          : p
      ),
    }
  },

  recordSystemEvent(state: GameState, event: GameEvent): GameState {
    return {
      ...state,
      events: [...state.events, event],
    }
  },
}
