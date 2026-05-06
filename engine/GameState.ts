export type GameEvent = {
  id: string
  type: 'kill' | 'dialogue' | 'clue_found' | 'wolf_meeting' |
        'ritual' | 'vote' | 'vote_delegate' | 'eliminate' |
        'phase_change' | 'game_start' | 'death_announcement' |
        'key_choice' | 'thinking_log' | 'wolf_dialogue' |
        'background_dialogue'
  actor?: string
  target?: string
  day: number
  phase: 'day' | 'night'
  desc: string
  knownBy: string[]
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
  affinity: number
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
  known: GameEvent[]
  discoveredSecrets: string[]
}

export type BeliefEntry = {
  characterId: string
  wolfProbability: number
  suspicionReasons: string[]
  trustLevel: number
}

export type BehaviorExpectation = {
  characterId: string
  triggerEventType: string
  expectedIntent: string
  triggered: boolean
}

export type AnalysisChart = {
  ownerId: string
  beliefs: BeliefEntry[]
  behaviorExpectations: BehaviorExpectation[]
  lastUpdated: { day: number; phase: 'day' | 'night' }
}

export type Intent = {
  action: 'accuse' | 'defend' | 'deflect' | 'stay_silent' | 'rally' | 'probe'
  target?: string
  reason?: string
  urgency: 'low' | 'mid' | 'high'
}

export type Goal = {
  type: 'survive' | 'faction_win' | 'protect' | 'eliminate'
  targetId?: string
  priority: number
}

export type GoalChangeRecord = {
  changedAt: { day: number; phase: 'day' | 'night' }
  trigger: string
  before: Goal[]
  after: Goal[]
}

export type CharacterGoals = {
  ownerId: string
  goals: Goal[]
  history: GoalChangeRecord[]
}

export type GameState = {
  id: string
  scenario: 'school'
  phase: 'day' | 'night'
  day: number
  players: CharacterInstance[]
  events: GameEvent[]
  timeline: {
    public: GameEvent[]
  }
  clues: Clue[]
  votes: Record<string, string>
  alive: string[]
  result: 'ongoing' | 'villagers_win' | 'werewolves_win'
  actionPoints: number
  analysisCharts: AnalysisChart[]
  characterGoals: CharacterGoals[]
  voteDelegate?: string
  voteRound: number
  ritualRule: string
}

export function makeEventId(): string {
  return `evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}
