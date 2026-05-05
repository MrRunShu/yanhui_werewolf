import { TimelineRecorder } from '../engine/TimelineRecorder'
import { GameState, GameEvent } from '../engine/GameState'

function makeEvent(type: string, actor?: string, target?: string): GameEvent {
  return { type, actor, target, day: 1, phase: 'day', desc: `test ${type}` }
}

function makeMinimalState(): GameState {
  return {
    id: 'test', scenario: 'school', phase: 'day', day: 1,
    players: [], protagonist: { knownFacts: [] },
    events: [], timeline: { public: [], hidden: [] },
    clues: [], votes: {}, alive: [], result: 'ongoing',
  }
}

describe('TimelineRecorder', () => {
  describe('recordPublic', () => {
    it('adds event to timeline.public and events', () => {
      const state = makeMinimalState()
      const event = makeEvent('dialogue', 'protagonist', 'lin_xiao_hong')
      const next = TimelineRecorder.recordPublic(state, event)
      expect(next.timeline.public).toHaveLength(1)
      expect(next.events).toHaveLength(1)
      expect(next.timeline.hidden).toHaveLength(0)
    })
  })

  describe('recordHidden', () => {
    it('adds event to timeline.hidden only', () => {
      const state = makeMinimalState()
      const event = makeEvent('werewolf_plan', 'zhang_wei')
      const next = TimelineRecorder.recordHidden(state, event)
      expect(next.timeline.hidden).toHaveLength(1)
      expect(next.timeline.public).toHaveLength(0)
      expect(next.events).toHaveLength(0)
    })
  })

  describe('recordToCharacterPerspective', () => {
    it('adds event to the target character perspective', () => {
      const state = makeMinimalState()
      state.players = [{
        id: 'lin_xiao_hong', name: '林小红', gender: 'female', role: '文艺委员',
        personality: [], ability: { name: '', desc: '' }, secrets: [],
        relationships: {}, werewolf: false, alive: true,
        perspective: [], discoveredSecrets: [],
      }]
      const event = makeEvent('observed', undefined, 'lin_xiao_hong')
      const next = TimelineRecorder.recordToCharacterPerspective(state, event, 'lin_xiao_hong')
      expect(next.players[0].perspective).toHaveLength(1)
    })

    it('does not modify other characters', () => {
      const state = makeMinimalState()
      state.players = [
        {
          id: 'a', name: 'A', gender: 'male', role: '', personality: [],
          ability: { name: '', desc: '' }, secrets: [], relationships: {},
          werewolf: false, alive: true, perspective: [], discoveredSecrets: [],
        },
        {
          id: 'b', name: 'B', gender: 'male', role: '', personality: [],
          ability: { name: '', desc: '' }, secrets: [], relationships: {},
          werewolf: false, alive: true, perspective: [], discoveredSecrets: [],
        },
      ]
      const event = makeEvent('observed', undefined, 'a')
      const next = TimelineRecorder.recordToCharacterPerspective(state, event, 'a')
      expect(next.players[1].perspective).toHaveLength(0)
    })
  })

  describe('recordSystemEvent', () => {
    it('adds to events only (not timeline)', () => {
      const state = makeMinimalState()
      const event = makeEvent('death', undefined, 'zhang_wei')
      const next = TimelineRecorder.recordSystemEvent(state, event)
      expect(next.events).toHaveLength(1)
      expect(next.timeline.public).toHaveLength(0)
      expect(next.timeline.hidden).toHaveLength(0)
    })
  })
})
