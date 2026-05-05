import { Clue } from '../engine/GameState'

type Props = { clues: Clue[] }

export default function ClueBoard({ clues }: Props) {
  return (
    <div style={{
      width: 200, minWidth: 200,
      background: '#0a0a14',
      borderLeft: '1px solid #1f2937',
      display: 'flex', flexDirection: 'column' as const,
      height: '100vh',
    }}>
      <div style={{
        padding: '10px 12px', borderBottom: '1px solid #1f2937',
        color: '#7c3aed', fontSize: 10,
        textTransform: 'uppercase' as const, letterSpacing: 1, fontFamily: 'monospace',
      }}>
        🔍 线索板
      </div>
      <div style={{ flex: 1, overflowY: 'auto' as const, padding: 10, display: 'flex', flexDirection: 'column' as const, gap: 8 }}>
        {clues.length === 0 && (
          <div style={{ color: '#374151', fontSize: 10, textAlign: 'center' as const, marginTop: 20 }}>
            尚未发现线索
          </div>
        )}
        {clues.map(clue => (
          <div key={clue.id} style={{
            background: '#111827', border: '1px solid #374151',
            borderRadius: 4, padding: '8px 10px',
          }}>
            <div style={{ color: '#fbbf24', fontSize: 10, fontWeight: 600, marginBottom: 4 }}>
              {clue.title}
            </div>
            <div style={{ color: '#9ca3af', fontSize: 9, lineHeight: 1.5 }}>
              {clue.desc}
            </div>
            <div style={{ color: '#4b5563', fontSize: 8, marginTop: 4 }}>
              第{clue.discoveredAt.day}天{clue.discoveredAt.phase === 'day' ? '白天' : '夜晚'}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
