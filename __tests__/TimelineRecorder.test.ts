import { TimelineRecorder } from '../engine/TimelineRecorder'
import { GameState, GameEvent, makeEventId } from '../engine/GameState'

function makeEvent(type: string, knownBy: string[] = []): GameEvent {
  return {
    id: makeEventId(),
    type: type as GameEvent['type'],
    day: 1, phase: 'day',
    desc: `test ${type}`,
    knownBy,
  }
}

function makeMinimalState(): GameState {
  return {
    id: 'test', scenario: 'school', phase: 'day', day: 1,
    players: [], events: [], timeline: { public: [] },
    clues: [], votes: {}, alive: [], result: 'ongoing',
    actionPoints: 3, analysisCharts: [], characterGoals: [],
    voteRound: 0, ritualRule: '',
  }
}

describe('TimelineRecorder', () => {
  describe('recordEvent', () => {
    it('adds event to state.events', () => {
      const state = makeMinimalState()
      const event = makeEvent('dialogue', ['protagonist'])
      const next = TimelineRecorder.recordEvent(state, event)
      expect(next.events).toHaveLength(1)
    })

    it('adds to timeline.public when protagonist is in knownBy', () => {
      const state = makeMinimalState()
      const event = makeEvent('dialogue', ['protagonist', 'npc_a'])
      const next = TimelineRecorder.recordEvent(state, event)
      expect(next.timeline.public).toHaveLength(1)
    })

    it('does not add to timeline.public when protagonist not in knownBy', () => {
      const state = makeMinimalState()
      const event = makeEvent('wolf_dialogue', ['wolf_a', 'wolf_b'])
      const next = TimelineRecorder.recordEvent(state, event)
      expect(next.timeline.public).toHaveLength(0)
    })

    it('adds event to known of characters in knownBy', () => {
      const state = {
        ...makeMinimalState(),
        players: [{
          id: 'npc_a', name: 'A', gender: 'male' as const, role: '',
          personality: [], ability: { name: '', desc: '' },
          secrets: [], relationships: {}, werewolf: false, alive: true,
          known: [], discoveredSecrets: [],
        }],
      }
      const event = makeEvent('dialogue', ['npc_a'])
      const next = TimelineRecorder.recordEvent(state, event)
      expect(next.players[0].known).toHaveLength(1)
    })

    it('does not add event to known of characters not in knownBy', () => {
      const state = {
        ...makeMinimalState(),
        players: [{
          id: 'npc_a', name: 'A', gender: 'male' as const, role: '',
          personality: [], ability: { name: '', desc: '' },
          secrets: [], relationships: {}, werewolf: false, alive: true,
          known: [], discoveredSecrets: [],
        }],
      }
      const event = makeEvent('wolf_dialogue', ['wolf_x'])
      const next = TimelineRecorder.recordEvent(state, event)
      expect(next.players[0].known).toHaveLength(0)
    })
  })

  describe('recordToAll', () => {
    it('sets knownBy to all alive player ids', () => {
      const state = {
        ...makeMinimalState(),
        players: [
          {
            id: 'protagonist', name: '你', gender: 'male' as const, role: '',
            personality: [], ability: { name: '', desc: '' },
            secrets: [], relationships: {}, werewolf: false, alive: true,
            known: [], discoveredSecrets: [],
          },
          {
            id: 'npc_a', name: 'A', gender: 'male' as const, role: '',
            personality: [], ability: { name: '', desc: '' },
            secrets: [], relationships: {}, werewolf: false, alive: true,
            known: [], discoveredSecrets: [],
          },
        ],
      }
      const event = makeEvent('death_announcement', [])
      const next = TimelineRecorder.recordToAll(state, event)
      expect(next.timeline.public).toHaveLength(1)
      expect(next.players[0].known).toHaveLength(1)
      expect(next.players[1].known).toHaveLength(1)
    })
  })

  describe('recordToWolves', () => {
    it('sets knownBy to alive wolf ids only', () => {
      const state = {
        ...makeMinimalState(),
        players: [
          {
            id: 'wolf_a', name: 'W', gender: 'male' as const, role: '',
            personality: [], ability: { name: '', desc: '' },
            secrets: [], relationships: {}, werewolf: true, alive: true,
            known: [], discoveredSecrets: [],
          },
          {
            id: 'npc_a', name: 'A', gender: 'male' as const, role: '',
            personality: [], ability: { name: '', desc: '' },
            secrets: [], relationships: {}, werewolf: false, alive: true,
            known: [], discoveredSecrets: [],
          },
        ],
      }
      const event = makeEvent('wolf_meeting', [])
      const next = TimelineRecorder.recordToWolves(state, event)
      expect(next.players[0].known).toHaveLength(1)
      expect(next.players[1].known).toHaveLength(0)
      expect(next.timeline.public).toHaveLength(0)
    })
  })

  describe('recordSystem', () => {
    it('adds to events only, no player known updated', () => {
      const state = {
        ...makeMinimalState(),
        players: [{
          id: 'a', name: 'A', gender: 'male' as const, role: '',
          personality: [], ability: { name: '', desc: '' },
          secrets: [], relationships: {}, werewolf: false, alive: true,
          known: [], discoveredSecrets: [],
        }],
      }
      const event = makeEvent('phase_change', [])
      const next = TimelineRecorder.recordSystem(state, event)
      expect(next.events).toHaveLength(1)
      expect(next.players[0].known).toHaveLength(0)
    })
  })
})
