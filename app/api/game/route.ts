import { NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'
import { GameState, CharacterDef } from '../../../engine/GameState'
import { CharacterSystem } from '../../../engine/CharacterSystem'
import { PhaseManager } from '../../../engine/PhaseManager'
import { WerewolfRules } from '../../../engine/WerewolfRules'
import { TimelineRecorder } from '../../../engine/TimelineRecorder'
import { decideWerewolfTarget } from '../../../llm/NpcBehavior'

const SAVES_DIR = path.join(process.cwd(), 'data', 'saves')

async function readState(id: string): Promise<GameState | null> {
  try {
    const raw = await fs.readFile(path.join(SAVES_DIR, `${id}.json`), 'utf-8')
    return JSON.parse(raw) as GameState
  } catch {
    return null
  }
}

async function writeState(state: GameState): Promise<void> {
  await fs.mkdir(SAVES_DIR, { recursive: true })
  await fs.writeFile(
    path.join(SAVES_DIR, `${state.id}.json`),
    JSON.stringify(state, null, 2)
  )
}

// GET /api/game?id=xxx
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'missing id' }, { status: 400 })

  const state = await readState(id)
  if (!state) return NextResponse.json({ error: 'not found' }, { status: 404 })
  return NextResponse.json(state)
}

// POST /api/game
export async function POST(request: Request) {
  const body = await request.json() as {
    action: string; id?: string; playerCount?: number
    voterId?: string; targetId?: string
  }

  if (body.action === 'start') {
    const charPool = (await import('../../../scenarios/school/characters.json')).default as unknown as CharacterDef[]
    const count = body.playerCount ?? 8
    const drawn = CharacterSystem.drawCharacters(charPool, count)
    const players = CharacterSystem.assignRoles(drawn, 2)
    const id = `game-${Date.now()}`
    let state = PhaseManager.createInitialState(id)
    state = {
      ...state,
      players,
      alive: players.map(p => p.id),
    }
    const startEvent = {
      type: 'game_start', day: 1, phase: 'day' as const,
      desc: '游戏开始了。一个新同学转来了班里。',
    }
    state = TimelineRecorder.recordSystemEvent(state, startEvent)
    for (const player of players) {
      state = TimelineRecorder.recordToCharacterPerspective(state, startEvent, player.id)
    }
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
            type: 'death', target: targetId, day: state.day, phase: 'night' as const,
            desc: `${target.name}在今夜遇难。`,
          }
          state = TimelineRecorder.recordPublic(state, deathEvent)
          state = { ...state, players: WerewolfRules.eliminatePlayer(state.players, targetId) }
          state = { ...state, alive: state.alive.filter(id => id !== targetId) }
          for (const p of state.players.filter(pl => pl.alive)) {
            state = TimelineRecorder.recordToCharacterPerspective(state, deathEvent, p.id)
          }
        }
      }
      state = { ...state, result: WerewolfRules.checkResult(state.players) }
    }

    state = PhaseManager.advancePhase(state)
    const phaseEvent = {
      type: 'phase_change', day: state.day, phase: state.phase,
      desc: `进入第${state.day}天${state.phase === 'day' ? '白天' : '夜晚'}。`,
    }
    state = TimelineRecorder.recordSystemEvent(state, phaseEvent)
    await writeState(state)
    return NextResponse.json(state)
  }

  if (body.action === 'vote' && body.id && body.voterId && body.targetId) {
    let state = await readState(body.id)
    if (!state) return NextResponse.json({ error: 'not found' }, { status: 404 })
    state = { ...state, votes: { ...state.votes, [body.voterId]: body.targetId } }
    await writeState(state)
    return NextResponse.json(state)
  }

  return NextResponse.json({ error: 'unknown action' }, { status: 400 })
}
