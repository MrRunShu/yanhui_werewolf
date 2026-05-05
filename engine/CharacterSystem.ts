import { CharacterDef, CharacterInstance, RelationshipDef } from './GameState'

export const CharacterSystem = {
  drawCharacters(pool: CharacterDef[], count: number): CharacterDef[] {
    if (count > pool.length) {
      throw new Error(`Cannot draw ${count} characters from pool of ${pool.length}`)
    }
    const shuffled = [...pool].sort(() => Math.random() - 0.5)
    return shuffled.slice(0, count)
  },

  assignRoles(characters: CharacterDef[], werewolfCount: number): CharacterInstance[] {
    const indices = Array.from({ length: characters.length }, (_, i) => i)
      .sort(() => Math.random() - 0.5)
    const werewolfIndices = new Set(indices.slice(0, werewolfCount))

    return characters.map((char, i) => ({
      ...char,
      werewolf: werewolfIndices.has(i),
      alive: true,
      perspective: [],
      discoveredSecrets: [],
    }))
  },

  getRelationship(
    players: CharacterInstance[],
    fromId: string,
    toId: string
  ): RelationshipDef | null {
    const from = players.find(p => p.id === fromId)
    if (!from) return null
    return from.relationships[toId] ?? null
  },
}
