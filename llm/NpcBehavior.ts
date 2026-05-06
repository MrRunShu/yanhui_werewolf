import Anthropic from '@anthropic-ai/sdk'
import { CharacterInstance, GameState } from '../engine/GameState'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function decideWerewolfTarget(
  wolves: CharacterInstance[],
  state: GameState
): Promise<string> {
  const aliveTargets = state.players.filter(p => p.alive && p.id !== 'protagonist')
  if (aliveTargets.length === 0) return state.alive[0]

  const wolfKnown = wolves[0]?.known.slice(-10).map(e => `- ${e.desc}`).join('\n') || '（暂无）'

  const systemPrompt = `你是狼人阵营。现在是第${state.day}夜，决定今晚目标。
狼人团队：${wolves.map(w => w.name).join('、')}。
存活角色：${aliveTargets.map(v => `${v.name}(${v.id})${v.werewolf ? '[狼]' : ''}`).join('、')}。
最近已知事件：
${wolfKnown}

注意：目标可以是任意存活角色，包括不稳定的狼队友。
用以下JSON回应（不要加其他文字）：
{"targetId":"角色id","reason":"决策理由"}
可选targetId：${aliveTargets.map(v => `"${v.id}"`).join(', ')}`

  try {
    const message = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 200,
      system: systemPrompt,
      messages: [{ role: 'user', content: '你们决定今晚的目标？' }],
    })
    const text = message.content[0].type === 'text' ? message.content[0].text : ''
    const parsed = JSON.parse(text) as { targetId: string }
    if (aliveTargets.some(v => v.id === parsed.targetId)) {
      return parsed.targetId
    }
  } catch { /* fallthrough */ }

  return aliveTargets[Math.floor(Math.random() * aliveTargets.length)].id
}
