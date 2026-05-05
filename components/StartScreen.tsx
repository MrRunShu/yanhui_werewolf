'use client'
import { useState } from 'react'

type Props = { onStart: (playerCount: number) => void }

export default function StartScreen({ onStart }: Props) {
  const [playerCount, setPlayerCount] = useState(8)

  return (
    <div style={{
      height: '100vh', background: '#0d0d1a',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      flexDirection: 'column' as const, gap: 24,
    }}>
      <div style={{ textAlign: 'center' as const }}>
        <div style={{ color: '#7c3aed', fontSize: 11, letterSpacing: 3, textTransform: 'uppercase' as const, marginBottom: 8 }}>
          暗黑悬疑文字冒险
        </div>
        <h1 style={{ color: '#d1d5db', fontSize: 36, margin: 0, fontWeight: 700 }}>
          盐灰狼人杀
        </h1>
        <p style={{ color: '#6b7280', fontSize: 13, marginTop: 12 }}>
          你是刚转来的新同学。班里有人不是你以为的样子。
        </p>
      </div>
      <div style={{
        background: '#111827', border: '1px solid #1f2937',
        borderRadius: 8, padding: '24px 32px', display: 'flex',
        flexDirection: 'column' as const, gap: 16, minWidth: 280,
      }}>
        <div>
          <label style={{ color: '#9ca3af', fontSize: 11, display: 'block', marginBottom: 6 }}>
            场景角色数量（含狼人 2 名）
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            {[6, 8, 10].map(n => (
              <button
                key={n}
                onClick={() => setPlayerCount(n)}
                style={{
                  flex: 1,
                  background: playerCount === n ? '#1f1035' : 'transparent',
                  border: playerCount === n ? '1px solid #7c3aed' : '1px solid #374151',
                  color: playerCount === n ? '#a78bfa' : '#6b7280',
                  borderRadius: 4, padding: '6px 0', fontSize: 12, cursor: 'pointer',
                }}
              >
                {n} 人
              </button>
            ))}
          </div>
        </div>
        <button
          onClick={() => onStart(playerCount)}
          style={{
            background: '#7c3aed', border: 'none', borderRadius: 6,
            padding: '12px 0', color: '#fff', fontSize: 14,
            cursor: 'pointer', fontWeight: 600, letterSpacing: 1,
          }}
        >
          开始游戏
        </button>
      </div>
    </div>
  )
}
