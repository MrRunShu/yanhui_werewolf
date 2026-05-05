import Anthropic from '@anthropic-ai/sdk'
import { CharacterInstance, GameState } from '../engine/GameState'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function decideWerewolfTarget(
  wolves: CharacterInstance[],
  state: GameState
): Promise<string> {
  const aliveVillagers = state.players.filter(p => p.alive && !p.werewolf)
  if (aliveVillagers.length === 0) return state.alive[0]

  const hiddenEvents = state.timeline.hidden
    .slice(-10)
    .map(e => `- ${e.desc}`)
    .join('\n')

  const systemPrompt = `
你是狼人阵营的一员。现在是第${state.day}夜，你们需要决定今晚要杀掉谁。
你们狼人团队：${wolves.map(w => w.name).join('、')}。
存活的好人玩家：${aliveVillagers.map(v => `${v.name}（${v.role}）`).join('、')}。
最近的暗线事件：
${hiddenEvents || '（暂无）'}

请用以下JSON格式回应（不要加其他文字）：
{"targetId": "角色id", "reason": "决策理由"}

可选的targetId有：${aliveVillagers.map(v => `"${v.id}"`).join(', ')}
`.trim()

  try {
    const message = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 200,
      system: systemPrompt,
      messages: [{ role: 'user', content: '你们决定今晚杀谁？' }],
    })
    const text = message.content[0].type === 'text' ? message.content[0].text : ''
    const parsed = JSON.parse(text) as { targetId: string }
    if (aliveVillagers.some(v => v.id === parsed.targetId)) {
      return parsed.targetId
    }
  } catch { /* fallthrough to random */ }

  return aliveVillagers[Math.floor(Math.random() * aliveVillagers.length)].id
}
