import { NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'
import { GameState, makeEventId } from '../../../engine/GameState'
import { VoteMeetingManager } from '../../../engine/VoteMeetingManager'
import { WerewolfRules } from '../../../engine/WerewolfRules'
import { TimelineRecorder } from '../../../engine/TimelineRecorder'
import { GoalSystem } from '../../../engine/GoalSystem'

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

// POST /api/vote-meeting
// body: { action: 'start' | 'cast_vote' | 'set_delegate' | 'tally', gameId: string, voterId?: string, targetId?: string, delegateId?: string }
export async function POST(request: Request) {
  const body = await request.json() as {
    action: string; gameId: string
    voterId?: string; targetId?: string; delegateId?: string
  }

  let state = await readState(body.gameId)
  if (!state) return NextResponse.json({ error: 'not found' }, { status: 404 })

  if (body.action === 'start') {
    state = VoteMeetingManager.startMeeting(state)
    await writeState(state)
    return NextResponse.json(state)
  }

  if (body.action === 'set_delegate' && body.delegateId) {
    state = VoteMeetingManager.setDelegate(state, body.delegateId)
    const delegateEvent = {
      id: makeEventId(), type: 'vote_delegate' as const,
      actor: 'protagonist', target: body.delegateId,
      day: state.day, phase: state.phase,
      desc: `你将投票委托给了${state.players.find(p => p.id === body.delegateId)?.name ?? body.delegateId}。`,
      knownBy: state.players.filter(p => p.alive).map(p => p.id),
    }
    state = TimelineRecorder.recordEvent(state, delegateEvent)
    await writeState(state)
    return NextResponse.json(state)
  }

  if (body.action === 'cast_vote' && body.voterId && body.targetId) {
    state = { ...state, votes: { ...state.votes, [body.voterId]: body.targetId } }
    await writeState(state)
    return NextResponse.json(state)
  }

  if (body.action === 'tally') {
    const { eliminated, tiebreak } = VoteMeetingManager.tallyVotes(state.votes)

    if (tiebreak && state.voteRound === 1) {
      state = VoteMeetingManager.advanceRound(state)
      await writeState(state)
      return NextResponse.json({ state, tiebreak: true, tieRound: true })
    }

    if (eliminated) {
      const target = state.players.find(p => p.id === eliminated)
      const elimEvent = {
        id: makeEventId(), type: 'eliminate' as const,
        target: eliminated, day: state.day, phase: state.phase,
        desc: `${target?.name ?? eliminated}被投票放逐了。`,
        knownBy: state.players.filter(p => p.alive).map(p => p.id),
      }
      state = TimelineRecorder.recordToAll(state, elimEvent)
      state = { ...state, players: WerewolfRules.eliminatePlayer(state.players, eliminated) }
      state = { ...state, alive: state.alive.filter(id => id !== eliminated) }
      state = { ...state, characterGoals: GoalSystem.checkTriggers(state, elimEvent) }
      state = { ...state, result: WerewolfRules.checkResult(state.players) }
    }

    state = VoteMeetingManager.endMeeting(state)
    await writeState(state)
    return NextResponse.json({ state, eliminated, tiebreak })
  }

  return NextResponse.json({ error: 'unknown action' }, { status: 400 })
}
