export type GameEvent = {
  type: string
  actor?: string
  target?: string
  day: number
  phase: 'day' | 'night'
  desc: string
  meta?: Record<string, unknown>
}

export type Clue = {
  id: string
  title: string
  desc: string
  discoveredAt: { day: number; phase: 'day' | 'night' }
}

export type AbilityDef = {
  name: string
  desc: string
}

export type RelationshipDef = {
  type: string
  affinity: number  // 0-100
}

export type CharacterDef = {
  id: string
  name: string
  gender: 'male' | 'female'
  role: string
  personality: string[]
  ability: AbilityDef
  secrets: string[]
  relationships: Record<string, RelationshipDef>
}

export type CharacterInstance = CharacterDef & {
  werewolf: boolean
  alive: boolean
  perspective: GameEvent[]
  discoveredSecrets: string[]
}

export type GameState = {
  id: string
  scenario: 'school'
  phase: 'day' | 'night'
  day: number
  players: CharacterInstance[]
  protagonist: {
    knownFacts: string[]
  }
  events: GameEvent[]
  timeline: {
    public: GameEvent[]
    hidden: GameEvent[]
  }
  clues: Clue[]
  votes: Record<string, string>
  alive: string[]
  result: 'ongoing' | 'villagers_win' | 'werewolves_win'
}
