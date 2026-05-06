import { GameEvent } from '../engine/GameState'

type Props = {
  events: GameEvent[]
  day: number
  phase: 'day' | 'night'
}

function dotColor(event: GameEvent): string {
  if (event.actor === 'protagonist') return '#7c3aed'
  if (event.type === 'death_announcement') return '#dc2626'
  return '#374151'
}

export default function TimelinePanel({ events, day, phase }: Props) {
  const groupedByDay: Record<number, GameEvent[]> = {}
  for (const e of events) {
    if (!groupedByDay[e.day]) groupedByDay[e.day] = []
    groupedByDay[e.day].push(e)
  }

  return (
    <div style={{
      width: 220, minWidth: 220,
      background: '#0a0a14',
      borderRight: '1px solid #1f2937',
      display: 'flex', flexDirection: 'column',
      height: '100vh',
    }}>
      <div style={{
        padding: '10px 12px',
        borderBottom: '1px solid #1f2937',
        color: '#7c3aed', fontSize: 10,
        textTransform: 'uppercase' as const, letterSpacing: 1,
        fontFamily: 'monospace',
      }}>
        📋 时间记录
      </div>
      <div style={{ flex: 1, overflowY: 'auto' as const, padding: 10, display: 'flex', flexDirection: 'column' as const, gap: 8 }}>
        {Object.entries(groupedByDay).map(([d, dayEvents]) => (
          <div key={d}>
            <div style={{
              fontSize: 9, color: '#a78bfa',
              textTransform: 'uppercase' as const, letterSpacing: 0.8,
              paddingBottom: 4, borderBottom: '1px solid #1f2937',
              marginBottom: 6,
            }}>
              第{d}天
            </div>
            {dayEvents.map((event, i) => (
              <div key={i} style={{ display: 'flex', gap: 6, alignItems: 'flex-start', marginBottom: 6 }}>
                <div style={{
                  width: 6, height: 6, borderRadius: '50%',
                  background: dotColor(event),
                  marginTop: 4, flexShrink: 0,
                  border: event.actor !== 'protagonist' && event.type !== 'death_announcement' ? '1px solid #6b7280' : 'none',
                }} />
                <div style={{ fontSize: 9, lineHeight: 1.6, color: '#9ca3af' }}>
                  {event.actor === 'protagonist'
                    ? <span style={{ color: '#c4b5fd' }}>{event.desc}</span>
                    : event.type === 'death_announcement'
                    ? <span style={{ color: '#f87171' }}>{event.desc}</span>
                    : <span style={{ color: '#6b7280' }}>{event.desc}</span>
                  }
                </div>
              </div>
            ))}
          </div>
        ))}
        <div style={{ fontSize: 9, color: '#a78bfa', marginTop: 4 }}>
          ← 第{day}天{phase === 'day' ? '白天' : '夜晚'}
        </div>
      </div>
    </div>
  )
}
