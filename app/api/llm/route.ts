import Anthropic from '@anthropic-ai/sdk'
import { NextResponse } from 'next/server'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { systemPrompt, userMessage, maxTokens = 300 } = body as {
      systemPrompt: string
      userMessage: string
      maxTokens?: number
    }

    const message = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: maxTokens,
      system: systemPrompt,
      messages: [{ role: 'user', content: userMessage }],
    })

    const text = message.content[0].type === 'text' ? message.content[0].text : ''
    return NextResponse.json({ text })
  } catch (err) {
    console.error('[LLM route error]', err)
    return NextResponse.json({ error: 'LLM call failed' }, { status: 500 })
  }
}
