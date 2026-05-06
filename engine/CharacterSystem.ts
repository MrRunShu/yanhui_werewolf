import { CharacterDef, CharacterInstance, RelationshipDef } from './GameState'

const PROTAGONIST_DEF: CharacterDef = {
  id: 'protagonist',
  name: '你',
  gender: 'male',
  role: '转学生',
  personality: ['好奇', '谨慎'],
  ability: { name: '观察', desc: '以旁观者视角观察一切' },
  secrets: [],
  relationships: {},
}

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
      known: [],
      discoveredSecrets: [],
    }))
  },

  createProtagonist(): CharacterInstance {
    return {
      ...PROTAGONIST_DEF,
      werewolf: false,
      alive: true,
      known: [],
      discoveredSecrets: [],
    }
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
