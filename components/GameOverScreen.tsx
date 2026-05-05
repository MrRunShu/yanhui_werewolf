type Props = {
  result: 'villagers_win' | 'werewolves_win'
  onRestart: () => void
}

export default function GameOverScreen({ result, onRestart }: Props) {
  const isWin = result === 'villagers_win'
  return (
    <div style={{
      height: '100vh', background: '#0d0d1a',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      flexDirection: 'column' as const, gap: 20,
    }}>
      <div style={{ fontSize: 48 }}>{isWin ? '🎉' : '💀'}</div>
      <h2 style={{ color: isWin ? '#a78bfa' : '#f87171', fontSize: 28, margin: 0 }}>
        {isWin ? '好人阵营胜利' : '狼人阵营胜利'}
      </h2>
      <p style={{ color: '#6b7280', fontSize: 13, margin: 0 }}>
        {isWin ? '你成功揭露了所有狼人的身份。' : '狼人的数量已与好人持平，黑暗笼罩了班级。'}
      </p>
      <button
        onClick={onRestart}
        style={{
          background: '#1f1035', border: '1px solid #7c3aed',
          color: '#a78bfa', borderRadius: 6, padding: '10px 24px',
          fontSize: 13, cursor: 'pointer', marginTop: 12,
        }}
      >
        再来一局
      </button>
    </div>
  )
}
