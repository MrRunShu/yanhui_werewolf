import Anthropic from '@anthropic-ai/sdk'
import { CharacterInstance, GameState } from '../engine/GameState'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

type DialogueResult = {
  npcReply: string
  affinityDelta: number
  discoveredSecret?: string
}

export async function callDialogueAgent(
  npc: CharacterInstance,
  playerMessage: string,
  state: GameState
): Promise<DialogueResult> {
  const relationship = npc.relationships['protagonist'] ??
    { type: '陌生人', affinity: 30 }

  const systemPrompt = `
你正在扮演游戏角色「${npc.name}」，${npc.role}。
性格特点：${npc.personality.join('、')}。
你与玩家（新转来的同学）的关系：${relationship.type}，好感度约${relationship.affinity}/100。
你是${npc.werewolf ? '狼人阵营，绝不能主动暴露身份，可以撒谎或转移话题' : '好人阵营，可以透露信息但要符合你的性格和戒备程度'}。
你目前所知道的事情：
${npc.perspective.map(e => `- ${e.desc}`).join('\n') || '（暂时没有特别的信息）'}
当前是第${state.day}天${state.phase === 'day' ? '白天' : '夜晚'}。

请用以下JSON格式回应（不要加任何其他文字）：
{
  "reply": "你的对话内容，不超过3句话，符合性格",
  "affinityDelta": 0,
  "revealedSecret": null
}
其中 affinityDelta 是对话后好感度变化（-10到10的整数），revealedSecret 是若这次对话中你透露了秘密则填写秘密内容（字符串），否则填null。
`.trim()

  const message = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 400,
    system: systemPrompt,
    messages: [{ role: 'user', content: playerMessage }],
  })

  const text = message.content[0].type === 'text' ? message.content[0].text : ''

  try {
    const parsed = JSON.parse(text) as {
      reply: string
      affinityDelta: number
      revealedSecret: string | null
    }
    return {
      npcReply: parsed.reply,
      affinityDelta: parsed.affinityDelta ?? 0,
      discoveredSecret: parsed.revealedSecret ?? undefined,
    }
  } catch {
    return { npcReply: text, affinityDelta: 0 }
  }
}
