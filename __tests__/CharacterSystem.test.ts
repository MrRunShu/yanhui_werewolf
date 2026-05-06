import { CharacterSystem } from '../engine/CharacterSystem'
import characters from '../scenarios/school/characters.json'
import { CharacterDef } from '../engine/GameState'

const pool = characters as unknown as CharacterDef[]

describe('CharacterSystem', () => {
  describe('drawCharacters', () => {
    it('draws the requested number of characters', () => {
      const drawn = CharacterSystem.drawCharacters(pool, 6)
      expect(drawn).toHaveLength(6)
    })

    it('does not draw duplicate characters', () => {
      const drawn = CharacterSystem.drawCharacters(pool, 8)
      const ids = drawn.map(c => c.id)
      expect(new Set(ids).size).toBe(8)
    })

    it('throws if requesting more than pool size', () => {
      expect(() => CharacterSystem.drawCharacters(pool, 999)).toThrow()
    })
  })

  describe('assignRoles', () => {
    it('assigns exactly the specified number of werewolves', () => {
      const drawn = CharacterSystem.drawCharacters(pool, 6)
      const assigned = CharacterSystem.assignRoles(drawn, 2)
      const wolves = assigned.filter(c => c.werewolf)
      expect(wolves).toHaveLength(2)
    })

    it('assigns all characters as alive initially', () => {
      const drawn = CharacterSystem.drawCharacters(pool, 6)
      const assigned = CharacterSystem.assignRoles(drawn, 2)
      expect(assigned.every(c => c.alive)).toBe(true)
    })

    it('initializes known and discoveredSecrets as empty arrays', () => {
      const drawn = CharacterSystem.drawCharacters(pool, 6)
      const assigned = CharacterSystem.assignRoles(drawn, 2)
      expect(assigned.every(c => c.known.length === 0)).toBe(true)
      expect(assigned.every(c => c.discoveredSecrets.length === 0)).toBe(true)
    })
  })

  describe('createProtagonist', () => {
    it('creates protagonist with id protagonist', () => {
      const p = CharacterSystem.createProtagonist()
      expect(p.id).toBe('protagonist')
      expect(p.werewolf).toBe(false)
      expect(p.alive).toBe(true)
      expect(p.known).toHaveLength(0)
    })
  })

  describe('getRelationship', () => {
    it('returns relationship if it exists', () => {
      const drawn = CharacterSystem.drawCharacters(pool, 10)
      const assigned = CharacterSystem.assignRoles(drawn, 2)
      const rel = CharacterSystem.getRelationship(assigned, 'lin_xiao_hong', 'zhang_wei')
      expect(rel).toBeDefined()
      expect(rel?.type).toBe('暗恋')
    })

    it('returns null if relationship does not exist', () => {
      const drawn = CharacterSystem.drawCharacters(pool, 10)
      const assigned = CharacterSystem.assignRoles(drawn, 2)
      const rel = CharacterSystem.getRelationship(assigned, 'lin_xiao_hong', 'he_yu')
      expect(rel).toBeNull()
    })
  })
})
