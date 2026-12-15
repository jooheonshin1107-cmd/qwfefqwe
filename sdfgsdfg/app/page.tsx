'use client'
import { useRef, useState } from 'react'
import { ThemeFx } from '@/components/ui/theme-fx'
import { PromptTray, type TrayFile, type TrayMessage } from '@/components/ui/prompt-tray'
import { AiChainOfThought, AiChainOfThoughtContent, AiChainOfThoughtHeader, AiChainOfThoughtStep } from '@/components/ui/chain-of-thought'

type Turn = { user: string; thought: string; answer: string; seconds: number; done: boolean; error?: string }

async function toPart(f: TrayFile) {
  if (f.kind === 'paste') return { type: 'text', text: f.text }
  const file = f.file!
  const mime = file.type.split(';')[0]
  const type = ['image', 'audio', 'video'].find((t) => mime.startsWith(t + '/'))
  if (!type && !/pdf|officedocument|opendocument|msword|ms-excel/.test(mime))
    return { type: 'text', text: `File ${f.name}:\n${await file.text()}` }
  const url = await new Promise<string>((ok, no) => {
    const r = new FileReader()
    r.onload = () => ok(r.result as string)
    r.onerror = () => no(r.error)
    r.readAsDataURL(file)
  })
  return { type: type ?? 'document', mime_type: mime, data: url.split(',')[1] }
}

export default function Page() {
  const [turns, setTurns] = useState<Turn[]>([])
  const [busy, setBusy] = useState(false)
  const abort = useRef<AbortController | null>(null)
  const previousId = useRef<string | undefined>(undefined)

  async function onSend(m: TrayMessage) {
    const ctl = (abort.current = new AbortController())
    const start = Date.now()
    const patch = (fn: (t: Turn) => Turn) => setTurns((all) => all.map((t, i) => (i === all.length - 1 ? fn(t) : t)))
    const elapsed = () => Math.max(1, Math.round((Date.now() - start) / 1000))
    setBusy(true)
    setTurns((all) => [...all, { user: [m.text, ...m.files.map((f) => `Attached: ${f.name}`)].filter(Boolean).join('\n'), thought: '', answer: '', seconds: 0, done: false }])
    try {
      if (m.files.reduce((n, f) => n + f.size, 0) > 15_000_000) throw new Error('Attachments must total under 15 MB.')
      const files = await Promise.all(m.files.map(toPart))
      const res = await fetch('/api/chat', { method: 'POST', signal: ctl.signal, body: JSON.stringify({ text: m.text, files, mode: m.mode, web: m.web, model: m.model, effort: m.effort, previousId: previousId.current }) })
      if (!res.ok || !res.body) throw new Error(await res.text())
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
      let buf = ''
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        const lines = (buf + value).split('\n')
        buf = lines.pop()!
        for (const line of lines) {
          const e = JSON.parse(line)
          if (e.id) previousId.current = e.id
          patch((t) => ({
            ...t,
            thought: t.thought + (e.thought ?? ''),
            answer: t.answer + (e.answer ?? ''),
            seconds: e.answer && !t.seconds ? elapsed() : t.seconds,
            error: e.error ?? t.error,
          }))
        }
      }
    } catch (err) {
      if (!ctl.signal.aborted) patch((t) => ({ ...t, error: (err as Error).message }))
    }
    patch((t) => ({ ...t, done: true, seconds: t.seconds || elapsed() }))
    setBusy(false)
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-8 px-4 pt-20">
      <ThemeFx />
      {turns.length === 0 && <h1 className="mt-[24vh] text-3xl font-semibold tracking-tight">What are you working on?</h1>}
      <div className="flex flex-1 flex-col gap-8">
        {turns.map((t, i) => (
          <article key={i} className="flex flex-col gap-3">
            <p className="max-w-[85%] self-end whitespace-pre-wrap rounded-2xl bg-neutral-500/10 px-4 py-2">{t.user}</p>
            {(t.thought || (!t.done && !t.answer)) && (
              <AiChainOfThought defaultOpen={false}>
                <AiChainOfThoughtHeader title={t.done || t.answer ? `Thought for ${t.seconds}s` : 'Thinking…'} />
                <AiChainOfThoughtContent>
                  <AiChainOfThoughtStep status={t.done || t.answer ? 'complete' : 'active'} title="Reasoning">
                    <p className="whitespace-pre-wrap text-xs text-muted-foreground">{t.thought.replace(/\*\*/g, '')}</p>
                  </AiChainOfThoughtStep>
                </AiChainOfThoughtContent>
              </AiChainOfThought>
            )}
            <div className="whitespace-pre-wrap leading-7">{t.answer}</div>
            {t.error && <p role="alert" className="text-sm text-red-500">{t.error}</p>}
          </article>
        ))}
      </div>
      <div className="sticky bottom-0 bg-[var(--page)] pb-4">
        <PromptTray busy={busy} onSend={onSend} onStop={() => abort.current?.abort()} />
      </div>
    </main>
  )
}
