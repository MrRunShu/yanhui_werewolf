import { WerewolfRules } from '../engine/WerewolfRules'
import { CharacterInstance } from '../engine/GameState'

function makePlayer(id: string, werewolf: boolean, alive = true): CharacterInstance {
  return {
    id, name: id, gender: 'male', role: '村民', werewolf, alive,
    personality: [], ability: { name: '', desc: '' },
    secrets: [], relationships: {}, perspective: [], discoveredSecrets: [],
  }
}

describe('WerewolfRules', () => {
  describe('checkResult', () => {
    it('returns villagers_win when no werewolves remain', () => {
      const players = [
        makePlayer('a', false), makePlayer('b', false),
        makePlayer('c', true, false),
      ]
      expect(WerewolfRules.checkResult(players)).toBe('villagers_win')
    })

    it('returns werewolves_win when werewolves >= villagers', () => {
      const players = [
        makePlayer('a', false), makePlayer('b', true),
      ]
      expect(WerewolfRules.checkResult(players)).toBe('werewolves_win')
    })

    it('returns werewolves_win when werewolves outnumber villagers', () => {
      const players = [
        makePlayer('a', false), makePlayer('b', true), makePlayer('c', true),
      ]
      expect(WerewolfRules.checkResult(players)).toBe('werewolves_win')
    })

    it('returns ongoing when villagers outnumber werewolves', () => {
      const players = [
        makePlayer('a', false), makePlayer('b', false), makePlayer('c', true),
      ]
      expect(WerewolfRules.checkResult(players)).toBe('ongoing')
    })
  })

  describe('tallyVotes', () => {
    it('returns the id with the most votes', () => {
      const votes = { a: 'c', b: 'c', c: 'a' }
      expect(WerewolfRules.tallyVotes(votes)).toBe('c')
    })

    it('returns null on a tie', () => {
      const votes = { a: 'b', b: 'a' }
      expect(WerewolfRules.tallyVotes(votes)).toBeNull()
    })

    it('returns null when votes is empty', () => {
      expect(WerewolfRules.tallyVotes({})).toBeNull()
    })
  })

  describe('eliminatePlayer', () => {
    it('sets alive to false for the target', () => {
      const players = [makePlayer('a', false), makePlayer('b', true)]
      const result = WerewolfRules.eliminatePlayer(players, 'b')
      expect(result.find(p => p.id === 'b')?.alive).toBe(false)
    })

    it('does not affect other players', () => {
      const players = [makePlayer('a', false), makePlayer('b', true)]
      const result = WerewolfRules.eliminatePlayer(players, 'b')
      expect(result.find(p => p.id === 'a')?.alive).toBe(true)
    })
  })
})
