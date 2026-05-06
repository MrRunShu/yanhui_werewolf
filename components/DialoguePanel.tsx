'use client'
import { useState, useRef, useEffect } from 'react'
import { GameState, GameEvent } from '../engine/GameState'

type Props = {
  gameState: GameState
  selectedTargetId: string | null
  onSelectTarget: (id: string | null) => void
  onAction: (input: string) => Promise<void>
  onAdvancePhase: () => Promise<void>
}

export default function DialoguePanel({
  gameState, selectedTargetId, onSelectTarget, onAction, onAdvancePhase
}: Props) {
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [gameState.timeline.public.length])

  const recentEvents = gameState.timeline.public.slice(-30)
  const selectedTarget = selectedTargetId
    ? gameState.players.find(p => p.id === selectedTargetId)
    : null

  async function handleSend() {
    if (!input.trim() || loading) return
    const msg = input.trim()
    setInput('')
    setLoading(true)
    try {
      await onAction(msg)
    } finally {
      setLoading(false)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  function renderEvent(event: GameEvent, i: number) {
    if (event.type === 'phase_change' || event.type === 'game_start') {
      return (
        <div key={i} style={{
          textAlign: 'center' as const, color: '#7c3aed', fontSize: 10,
          padding: '4px 0', borderTop: '1px solid #1f2937', borderBottom: '1px solid #1f2937',
        }}>
          {event.desc}
        </div>
      )
    }
    if (event.actor === 'protagonist') {
      return (
        <div key={i} style={{ color: '#60a5fa', fontSize: 11, lineHeight: 1.7 }}>
          <span style={{ fontWeight: 600, marginRight: 4 }}>你：</span>
          {event.desc.replace('你：', '')}
        </div>
      )
    }
    if (event.type === 'death_announcement') {
      return (
        <div key={i} style={{
          background: '#1a0808', border: '1px solid #dc2626',
          borderRadius: 4, padding: '8px 12px',
          color: '#f87171', fontSize: 11, lineHeight: 1.7,
        }}>
          ⚠ {event.desc}
        </div>
      )
    }
    if (event.type === 'dialogue' && event.actor && event.actor !== 'protagonist') {
      const npcName = gameState.players.find(p => p.id === event.actor)?.name ?? event.actor
      const replyText = event.desc.includes('：') ? event.desc.split('：').slice(1).join('：') : event.desc
      return (
        <div key={i} style={{ fontSize: 11, lineHeight: 1.8, color: '#d1d5db' }}>
          <span style={{ color: '#c4b5fd', fontWeight: 600, marginRight: 4 }}>{npcName}：</span>
          {replyText}
        </div>
      )
    }
    return (
      <div key={i} style={{ color: '#9ca3af', fontSize: 11, fontStyle: 'italic' as const, lineHeight: 1.7 }}>
        {event.desc}
      </div>
    )
  }

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column' as const, height: '100vh' }}>
      {/* Header */}
      <div style={{
        padding: '8px 16px', borderBottom: '1px solid #1f2937',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        background: '#0a0a14',
      }}>
        <span style={{ color: '#a78bfa', fontSize: 11, fontFamily: 'monospace' }}>
          {gameState.phase === 'night' ? '🌙 夜晚' : '🏫 白天'} · 第{gameState.day}天
        </span>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span style={{ color: '#6b7280', fontSize: 10 }}>
            存活 {gameState.alive.length}/{gameState.players.length}
          </span>
          <button
            onClick={onAdvancePhase}
            style={{
              background: '#1f1035', border: '1px solid #7c3aed',
              color: '#a78bfa', borderRadius: 4, padding: '4px 10px',
              fontSize: 10, cursor: 'pointer',
            }}
          >
            推进阶段 →
          </button>
        </div>
      </div>

      {/* Character selector */}
      <div style={{
        padding: '8px 12px', borderBottom: '1px solid #1f2937',
        display: 'flex', gap: 6, overflowX: 'auto' as const,
        background: '#0a0a14',
      }}>
        <button
          onClick={() => onSelectTarget(null)}
          style={{
            background: selectedTargetId === null ? '#1f1035' : 'transparent',
            border: selectedTargetId === null ? '1px solid #7c3aed' : '1px solid #374151',
            color: selectedTargetId === null ? '#a78bfa' : '#6b7280',
            borderRadius: 12, padding: '3px 10px', fontSize: 9, cursor: 'pointer', whiteSpace: 'nowrap' as const,
          }}
        >
          自由探索
        </button>
        {gameState.players.map(p => (
          <button
            key={p.id}
            onClick={() => p.alive && onSelectTarget(p.id)}
            style={{
              background: selectedTargetId === p.id ? '#1f1035' : 'transparent',
              border: selectedTargetId === p.id ? '1px solid #7c3aed'
                : p.alive ? '1px solid #374151' : '1px solid #1f2937',
              color: !p.alive ? '#374151' : selectedTargetId === p.id ? '#a78bfa' : '#9ca3af',
              borderRadius: 12, padding: '3px 10px', fontSize: 9,
              cursor: p.alive ? 'pointer' : 'default', whiteSpace: 'nowrap' as const,
            }}
          >
            {p.name}{!p.alive ? ' 💀' : ''}
          </button>
        ))}
      </div>

      {/* Dialogue body */}
      <div style={{ flex: 1, overflowY: 'auto' as const, padding: '16px 20px', display: 'flex', flexDirection: 'column' as const, gap: 14 }}>
        {selectedTarget && (
          <div style={{
            background: '#111827', border: '1px solid #7c3aed',
            borderRadius: 8, padding: 12, display: 'flex', gap: 12,
          }}>
            <div style={{ fontSize: 24 }}>{selectedTarget.gender === 'female' ? '👧' : '👦'}</div>
            <div>
              <div style={{ color: '#c4b5fd', fontSize: 13, fontWeight: 600 }}>{selectedTarget.name}</div>
              <div style={{ color: '#6b7280', fontSize: 10 }}>{selectedTarget.role}</div>
              <div style={{ display: 'flex', gap: 12, marginTop: 4 }}>
                <span style={{ color: '#9ca3af', fontSize: 9 }}>
                  好感度 {selectedTarget.relationships['protagonist']?.affinity ?? 30}/100
                </span>
                <span style={{ color: '#6b7280', fontSize: 9 }}>
                  {selectedTarget.personality.join(' · ')}
                </span>
              </div>
            </div>
          </div>
        )}
        {recentEvents.map((event, i) => renderEvent(event, i))}
        {loading && (
          <div style={{ color: '#6b7280', fontSize: 11, fontStyle: 'italic' as const }}>
            正在回应…
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div style={{
        padding: '10px 16px', borderTop: '1px solid #1f2937',
        background: '#0a0a14', display: 'flex', gap: 8,
      }}>
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={selectedTarget ? `对${selectedTarget.name}说或做什么…` : '输入你的行动…'}
          disabled={loading}
          style={{
            flex: 1, background: '#111827', border: '1px solid #374151',
            borderRadius: 4, padding: '8px 12px', color: '#d1d5db',
            fontSize: 11, outline: 'none',
          }}
        />
        <button
          onClick={handleSend}
          disabled={loading || !input.trim()}
          style={{
            background: '#7c3aed', border: 'none', borderRadius: 4,
            padding: '8px 16px', color: '#fff', fontSize: 11,
            cursor: loading || !input.trim() ? 'default' : 'pointer',
            opacity: loading || !input.trim() ? 0.5 : 1,
          }}
        >
          发送
        </button>
      </div>
    </div>
  )
}
