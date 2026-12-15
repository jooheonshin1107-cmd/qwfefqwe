'use client'

import { useEffect, useState } from 'react'

const THEMES = [['dark', '#0d0e11', true], ['light', '#ffffff', false], ['midnight', '#0a1020', true], ['forest', '#0c1410', true], ['rose', '#1a1014', true], ['sand', '#f6f1e7', false]] as const

export function ThemeFx() {
  const [theme, setTheme] = useState('dark')

  function apply(id: string) {
    document.documentElement.dataset.theme = id
    document.documentElement.classList.toggle('dark', THEMES.find(([t]) => t === id)?.[2] ?? true)
    setTheme(id)
  }

  useEffect(() => {
    let saved = 'dark'
    try {
      saved = localStorage.getItem('theme') || 'dark'
    } catch {}
    apply(saved)
  }, [])

  return (
    <nav className="themes" aria-label="Theme">
      {THEMES.map(([id, color]) => (
        <button
          key={id}
          type="button"
          title={id}
          aria-label={`${id} theme`}
          aria-pressed={theme === id}
          style={{ background: color }}
          onClick={() => {
            try {
              localStorage.setItem('theme', id)
            } catch {}
            apply(id)
          }}
        />
      ))}
    </nav>
  )
}
