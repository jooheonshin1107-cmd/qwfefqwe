import { GoogleGenAI } from '@google/genai'

const MODELS = ['gemini-4-hydrogen', 'gemini-4-neon', 'gemini-4-carbon']
const LEVELS: Record<string, string> = { Low: 'low', Medium: 'medium', High: 'high', Max: 'xhigh' }

const MODES: Record<string, string> = {
  plan: 'Outline the steps before anything else.',
  debug: 'Find the root cause before proposing a fix.',
  multi: 'Split the goal into independent tasks and work through each.',
  ask: 'Answer the question without rewriting the user’s work.',
}

export async function POST(req: Request) {
  if (!process.env.GEMINI_API_KEY) return new Response('Add GEMINI_API_KEY to .env.local', { status: 500 })
  const { text, files, mode, web, model, effort, previousId } = await req.json()
  const input = [...files, ...(text ? [{ type: 'text', text }] : [])]
  const id = MODELS.includes(model) ? model : MODELS[0]
  let level = LEVELS[effort] ?? 'medium'
  if (id === 'gemini-4-carbon' && level === 'xhigh') level = 'high' // Carbon stops at high
  const ai = new GoogleGenAI({})
  const encoder = new TextEncoder()

  const body = new ReadableStream({
    async start(controller) {
      const send = (o: object) => { if (!req.signal.aborted) controller.enqueue(encoder.encode(JSON.stringify(o) + '\n')) }
      try {
        const stream: any = await ai.interactions.create({
          model: id,
          input,
          stream: true,
          previous_interaction_id: previousId,
          system_instruction: MODES[mode],
          tools: web ? [{ type: 'google_search' }] : undefined,
          generation_config: { thinking_level: level, thinking_summaries: 'auto' },
        } as any)
        for await (const e of stream) {
          if (req.signal.aborted) break
          if (e.event_type === 'step.delta') {
            if (e.delta.type === 'thought_summary') send({ thought: e.delta.content?.text ?? '' })
            else if (e.delta.type === 'text') send({ answer: e.delta.text })
          } else if (e.event_type === 'interaction.completed') send({ id: e.interaction.id })
          else if (e.event_type === 'error') send({ error: e.error?.message ?? 'Gemini returned an error' })
        }
      } catch (err) {
        send({ error: err instanceof Error ? err.message : 'Request failed' })
      }
      if (!req.signal.aborted) controller.close()
    },
  })
  return new Response(body, { headers: { 'Content-Type': 'application/x-ndjson' } })
}
