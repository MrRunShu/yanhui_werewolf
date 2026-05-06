import Anthropic from '@anthropic-ai/sdk'
import { CharacterInstance, GameState, Intent } from '../engine/GameState'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

type DialogueResult = {
  npcReply: string
  affinityDelta: number
  discoveredSecret?: string
}

export async function callDialogueAgent(
  npc: CharacterInstance,
  playerMessage: string,
  state: GameState,
  intent?: Intent
): Promise<DialogueResult> {
  const relationship = npc.relationships['protagonist'] ?? { type: '陌生人', affinity: 30 }
  const recentKnown = npc.known.slice(-5).map(e => `- ${e.desc}`).join('\n') || '（暂时没有特别的信息）'

  const intentDesc = intent
    ? `你这一轮的意图：${intent.action}${intent.target ? `（针对 ${intent.target}）` : ''}${intent.reason ? `——${intent.reason}` : ''}`
    : '你的意图：正常对话'

  const systemPrompt = `你是「${npc.name}」，${npc.role}。性格：${npc.personality.join('、')}。
你与对话者的关系：${relationship.type}，好感度约${relationship.affinity}/100。
你是${npc.werewolf ? '狼人阵营，绝不主动暴露身份' : '好人阵营'}。
你知道的事情：
${recentKnown}
当前：第${state.day}天${state.phase === 'day' ? '白天' : '夜晚'}。
${intentDesc}

用以下JSON回应（不要加其他文字）：
{"reply":"2句话以内，符合性格和意图","affinityDelta":0,"revealedSecret":null}`

  try {
    const message = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 300,
      system: systemPrompt,
      messages: [{ role: 'user', content: playerMessage }],
    })
    const text = message.content[0].type === 'text' ? message.content[0].text : ''
    const parsed = JSON.parse(text) as { reply: string; affinityDelta: number; revealedSecret: string | null }
    return {
      npcReply: parsed.reply,
      affinityDelta: parsed.affinityDelta ?? 0,
      discoveredSecret: parsed.revealedSecret ?? undefined,
    }
  } catch {
    return { npcReply: '（沉默）', affinityDelta: 0 }
  }
}
