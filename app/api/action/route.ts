import { NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'
import { GameState, Clue } from '../../../engine/GameState'
import { TimelineRecorder } from '../../../engine/TimelineRecorder'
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
  await fs.writeFile(
    path.join(SAVES_DIR, `${state.id}.json`),
    JSON.stringify(state, null, 2)
  )
}

function parseActionType(input: string): string {
  const lower = input.toLowerCase()
  if (lower.includes('查看') && lower.includes('关系')) return 'inspect_relation'
  if (lower.includes('检查') || lower.includes('调查')) return 'investigate'
  if (lower.includes('给') || lower.includes('出示')) return 'use_item'
  return 'dialogue'
}

// POST /api/action  body: { gameId: string, input: string, targetId?: string }
export async function POST(request: Request) {
  let body: { gameId: string; input: string; targetId?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid request' }, { status: 400 })
  }
  try {
    return await handleAction(body)
  } catch (err) {
    console.error('action error:', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}

async function handleAction(body: { gameId: string; input: string; targetId?: string }) {

  let state = await readState(body.gameId)
  if (!state) return NextResponse.json({ error: 'game not found' }, { status: 404 })
  if (state.result !== 'ongoing') {
    return NextResponse.json({ error: 'game already ended' }, { status: 400 })
  }

  const actionType = parseActionType(body.input)
  const targetId = body.targetId
  const target = targetId ? state.players.find(p => p.id === targetId) : null

  const actionEvent = {
    type: actionType, actor: 'protagonist', target: targetId,
    day: state.day, phase: state.phase,
    desc: `你：${body.input}`,
  }
  state = TimelineRecorder.recordPublic(state, actionEvent)

  let npcReply = ''
  if (actionType === 'dialogue' && target && target.alive) {
    const result = await callDialogueAgent(target, body.input, state)
    npcReply = result.npcReply

    const currentAffinity = target.relationships['protagonist']?.affinity ?? 30
    const updatedRelationship = {
      type: target.relationships['protagonist']?.type ?? '陌生人',
      affinity: Math.min(100, Math.max(0, currentAffinity + result.affinityDelta)),
    }
    state = {
      ...state,
      players: state.players.map(p =>
        p.id === target.id
          ? { ...p, relationships: { ...p.relationships, protagonist: updatedRelationship } }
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
      state = {
        ...state,
        players: state.players.map(p =>
          p.id === target.id
            ? { ...p, discoveredSecrets: [...p.discoveredSecrets, result.discoveredSecret!] }
            : p
        ),
      }
    }

    const replyEvent = {
      type: 'dialogue', actor: target.id, target: 'protagonist',
      day: state.day, phase: state.phase,
      desc: `${target.name}：${npcReply}`,
    }
    state = TimelineRecorder.recordPublic(state, replyEvent)
    state = TimelineRecorder.recordToCharacterPerspective(state, replyEvent, target.id)
  }

  await writeState(state)
  return NextResponse.json({ state, npcReply })
}
