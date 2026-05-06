import { NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'
import { GameState, CharacterDef, makeEventId } from '../../../engine/GameState'
import { CharacterSystem } from '../../../engine/CharacterSystem'
import { PhaseManager } from '../../../engine/PhaseManager'
import { WerewolfRules } from '../../../engine/WerewolfRules'
import { TimelineRecorder } from '../../../engine/TimelineRecorder'
import { GoalSystem } from '../../../engine/GoalSystem'
import { AnalysisChartEngine } from '../../../engine/AnalysisChartEngine'
import { decideWerewolfTarget } from '../../../llm/NpcBehavior'

const SAVES_DIR = path.join(process.cwd(), 'data', 'saves')

async function readState(id: string): Promise<GameState | null> {
  try {
    const raw = await fs.readFile(path.join(SAVES_DIR, `${id}.json`), 'utf-8')
    return JSON.parse(raw) as GameState
  } catch { return null }
}

async function writeState(state: GameState): Promise<void> {
  await fs.mkdir(SAVES_DIR, { recursive: true })
  await fs.writeFile(path.join(SAVES_DIR, `${state.id}.json`), JSON.stringify(state, null, 2))
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'missing id' }, { status: 400 })
  const state = await readState(id)
  if (!state) return NextResponse.json({ error: 'not found' }, { status: 404 })
  return NextResponse.json(state)
}

export async function POST(request: Request) {
  const body = await request.json() as {
    action: string; id?: string; playerCount?: number
    voterId?: string; targetId?: string
  }

  if (body.action === 'start') {
    const charPool = (await import('../../../scenarios/school/characters.json')).default as unknown as CharacterDef[]
    const count = body.playerCount ?? 8
    const drawn = CharacterSystem.drawCharacters(charPool, count)
    const npcs = CharacterSystem.assignRoles(drawn, 2)
    const protagonist = CharacterSystem.createProtagonist()
    const players = [protagonist, ...npcs]

    const id = `game-${Date.now()}`
    let state = PhaseManager.createInitialState(id)
    state = {
      ...state,
      players,
      alive: players.map(p => p.id),
      analysisCharts: AnalysisChartEngine.createInitialCharts(players),
      characterGoals: GoalSystem.createInitialChartsAndGoals(players),
    }

    const startEvent = {
      id: makeEventId(), type: 'game_start' as const,
      day: 1, phase: 'day' as const,
      desc: '游戏开始了。一个新同学转来了班里。',
      knownBy: [] as string[],
    }
    state = TimelineRecorder.recordToAll(state, startEvent)
    await writeState(state)
    return NextResponse.json(state)
  }

  if (body.action === 'advance_phase' && body.id) {
    let state = await readState(body.id)
    if (!state) return NextResponse.json({ error: 'not found' }, { status: 404 })

    if (state.phase === 'night') {
      const wolves = state.players.filter(p => p.alive && p.werewolf)
      if (wolves.length > 0) {
        const targetId = await decideWerewolfTarget(wolves, state)
        const target = state.players.find(p => p.id === targetId)
        if (target) {
          const deathEvent = {
            id: makeEventId(), type: 'death_announcement' as const,
            target: targetId, day: state.day, phase: 'night' as const,
            desc: `${target.name}在今夜遇难。`, knownBy: [] as string[],
          }
          state = TimelineRecorder.recordToAll(state, deathEvent)
          state = { ...state, players: WerewolfRules.eliminatePlayer(state.players, targetId) }
          state = { ...state, alive: state.alive.filter(id => id !== targetId) }
          state = { ...state, characterGoals: GoalSystem.checkTriggers(state, deathEvent) }
        }
      }
      state = { ...state, result: WerewolfRules.checkResult(state.players) }
    }

    state = PhaseManager.advancePhase(state)
    const phaseEvent = {
      id: makeEventId(), type: 'phase_change' as const,
      day: state.day, phase: state.phase,
      desc: `进入第${state.day}天${state.phase === 'day' ? '白天' : '夜晚'}。`,
      knownBy: [] as string[],
    }
    state = TimelineRecorder.recordSystem(state, phaseEvent)
    await writeState(state)
    return NextResponse.json(state)
  }

  return NextResponse.json({ error: 'unknown action' }, { status: 400 })
}
