import { NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'
import { GameState, Clue, makeEventId } from '../../../engine/GameState'
import { TimelineRecorder } from '../../../engine/TimelineRecorder'
import { ActionPointSystem } from '../../../engine/ActionPointSystem'
import { callDialogueAgent } from '../../../llm/DialogueAgent'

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

export async function POST(request: Request) {
  let body: { gameId: string; input: string; targetId?: string }
  try { body = await request.json() }
  catch { return NextResponse.json({ error: 'invalid request' }, { status: 400 }) }

  try { return await handleAction(body) }
  catch (err) {
    console.error('action error:', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}

async function handleAction(body: { gameId: string; input: string; targetId?: string }) {
  let state = await readState(body.gameId)
  if (!state) return NextResponse.json({ error: 'game not found' }, { status: 404 })
  if (state.result !== 'ongoing') return NextResponse.json({ error: 'game already ended' }, { status: 400 })

  if (!ActionPointSystem.canAct(state)) {
    return NextResponse.json({ error: 'no action points remaining', actionPoints: 0 }, { status: 400 })
  }

  const afterDeduct = ActionPointSystem.deduct(state)
  if (!afterDeduct) return NextResponse.json({ error: 'no action points' }, { status: 400 })
  state = afterDeduct

  const targetId = body.targetId
  const target = targetId ? state.players.find(p => p.id === targetId) : null

  const actionEvent = {
    id: makeEventId(), type: 'dialogue' as const,
    actor: 'protagonist', target: targetId,
    day: state.day, phase: state.phase,
    desc: `你：${body.input}`,
    knownBy: ['protagonist', ...(targetId ? [targetId] : [])],
  }
  state = TimelineRecorder.recordEvent(state, actionEvent)

  let npcReply = ''
  if (target && target.alive) {
    const result = await callDialogueAgent(target, body.input, state)
    npcReply = result.npcReply

    const currentAffinity = target.relationships['protagonist']?.affinity ?? 30
    state = {
      ...state,
      players: state.players.map(p =>
        p.id === target.id
          ? {
              ...p,
              relationships: {
                ...p.relationships,
                protagonist: {
                  type: p.relationships['protagonist']?.type ?? '陌生人',
                  affinity: Math.min(100, Math.max(0, currentAffinity + result.affinityDelta)),
                },
              },
            }
          : p
      ),
    }

    if (result.discoveredSecret) {
      const newClue: Clue = {
        id: `clue-${Date.now()}`,
        title: `${target.name}的秘密`,
        desc: result.discoveredSecret,
        discoveredAt: { day: state.day, phase: state.phase },
      }
      state = { ...state, clues: [...state.clues, newClue] }
    }

    const replyEvent = {
      id: makeEventId(), type: 'dialogue' as const,
      actor: target.id, target: 'protagonist',
      day: state.day, phase: state.phase,
      desc: `${target.name}：${npcReply}`,
      knownBy: ['protagonist', target.id],
    }
    state = TimelineRecorder.recordEvent(state, replyEvent)
  }

  await writeState(state)
  return NextResponse.json({ state, npcReply })
}
