'use client'
import { useState } from 'react'
import { GameState } from '../engine/GameState'
import StartScreen from '../components/StartScreen'
import TimelinePanel from '../components/TimelinePanel'
import DialoguePanel from '../components/DialoguePanel'
import ClueBoard from '../components/ClueBoard'
import GameOverScreen from '../components/GameOverScreen'

export default function GamePage() {
  const [gameState, setGameState] = useState<GameState | null>(null)
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null)

  async function handleStart(playerCount: number) {
    const res = await fetch('/api/game', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'start', playerCount }),
    })
    const state = await res.json() as GameState
    setGameState(state)
  }

  async function handleAction(input: string) {
    if (!gameState) return
    const res = await fetch('/api/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gameId: gameState.id, input, targetId: selectedTargetId }),
    })
    const data = await res.json() as { state?: GameState; npcReply?: string; error?: string }
    if (data.state) setGameState(data.state)
  }

  async function handleAdvancePhase() {
    if (!gameState) return
    const res = await fetch('/api/game', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'advance_phase', id: gameState.id }),
    })
    const state = await res.json() as GameState
    setGameState(state)
  }

  if (!gameState) return <StartScreen onStart={handleStart} />
  if (gameState.result !== 'ongoing') {
    return <GameOverScreen result={gameState.result} onRestart={() => setGameState(null)} />
  }

  return (
    <div style={{ display: 'flex', height: '100vh' }}>
      <TimelinePanel events={gameState.timeline.public} day={gameState.day} phase={gameState.phase} />
      <DialoguePanel
        gameState={gameState}
        selectedTargetId={selectedTargetId}
        onSelectTarget={setSelectedTargetId}
        onAction={handleAction}
        onAdvancePhase={handleAdvancePhase}
      />
      <ClueBoard clues={gameState.clues} />
    </div>
  )
}
