'use client'

import { useRef, useState, type ComponentType } from 'react'
import { Attachment01Icon } from '@hugeicons/core-free-icons'
import PromptBarJs from './PromptBar'
import GlideSelectJs from './GlideSelect'
import VoicePillJs from './VoicePill'

const PromptBar = PromptBarJs as unknown as ComponentType<any>
const GlideSelect = GlideSelectJs as unknown as ComponentType<any>
const VoicePill = VoicePillJs as unknown as ComponentType<any>

export type TrayFile = { id: string; name: string; size: number; kind: 'file' | 'image' | 'voice' | 'paste'; file?: File; text?: string }
export type TrayMessage = { text: string; files: TrayFile[]; mode: string | null; web: boolean; model: string; effort: string }

const MODELS = [
  { key: 'gemini-4-hydrogen', name: 'Hydrogen', tag: 'Fast' },
]
const MODES = [
  { value: 'chat', label: 'Chat' },
  { value: 'plan', label: 'Plan' },
  { value: 'debug', label: 'Debug' },
  { value: 'multi', label: 'Multitask' },
  { value: 'ask', label: 'Ask' },
]
const SOURCES = [
  { key: 'files', name: 'Photos & files', description: 'Upload from this device', icon: Attachment01Icon, attach: true },
]

export function PromptTray({ busy = false, onSend, onStop }: { busy?: boolean; onSend?: (message: TrayMessage) => void; onStop?: () => void }) {
  const [mode, setMode] = useState('chat')
  const picked = useRef(new Map<string, File>())
  const choice = useRef({ model: MODELS[0].key, effort: 'Medium' })
  const recording = useRef<Promise<{ recorder: MediaRecorder; chunks: Blob[] } | null> | null>(null)

  function emit(text: string, list: File[]) {
    onSend?.({
      text: text.replace(/@Web search/g, '').trim(),
      web: text.includes('@Web search'),
      mode: mode === 'chat' ? null : mode,
      files: list.map((file, i) => ({ id: `${Date.now()}-${i}`, name: file.name, size: file.size, kind: file.type.startsWith('image/') ? 'image' : 'file', file })),
      ...choice.current,
    })
  }

  // PromptBar shows file names only, so keep the real files here under unique names.
  function pickFiles() {
    return new Promise<string[]>((done) => {
      const input = document.createElement('input')
      input.type = 'file'
      input.multiple = true
      input.onchange = () =>
        done(Array.from(input.files ?? []).map((file) => {
          let name = file.name
          for (let n = 2; picked.current.has(name); n++) name = `${file.name} (${n})`
          picked.current.set(name, file)
          return name
        }))
      input.oncancel = () => done([])
      input.click()
    })
  }

  function startVoice() {
    recording.current = navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        const recorder = new MediaRecorder(stream)
        const chunks: Blob[] = []
        recorder.ondataavailable = (e) => chunks.push(e.data)
        recorder.start()
        return { recorder, chunks }
      })
      .catch(() => null)
  }

  // Releasing or tapping sends the voice note; sliding away or Escape throws it out.
  function stopVoice({ reason }: { reason: string }) {
    recording.current?.then((r) => {
      if (!r) return
      r.recorder.onstop = () => {
        r.recorder.stream.getTracks().forEach((t) => t.stop())
        if (['release', 'tap', 'key'].includes(reason)) emit('', [new File(r.chunks, 'Voice note', { type: r.recorder.mimeType })])
      }
      r.recorder.stop()
    })
    recording.current = null
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <GlideSelect surfaceColor="var(--panel)" highlightColor="var(--hl)" textColor="var(--fg)" accentColor="var(--fg)" options={MODES} value={mode} onChange={setMode} placement="top" ariaLabel="Mode" />
        <VoicePill background="var(--pill)" reactive="mic" size={32} disabled={busy} onStart={startVoice} onStop={stopVoice} />
      </div>
      <PromptBar
        width={700}
        background="var(--panel)"
        color="var(--fg)"
        menuBackground="var(--menu)"
        sources={SOURCES}
        models={MODELS}
        efforts={['Low', 'Medium', 'High', 'Max']}
        defaultEffort="Medium"
        onEffortChange={(effort: string) => (choice.current.effort = effort)}
        busy={busy}
        onStop={onStop}
        onAttach={pickFiles}
        onSend={(text: string, extra: { attachments: string[]; model: { key: string }; effort: string }) => {
          choice.current = { model: extra.model.key, effort: extra.effort }
          emit(text, extra.attachments.flatMap((name) => picked.current.get(name) ?? []))
        }}
      />
    </div>
  )
}
