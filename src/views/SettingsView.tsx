import { useRef, useState } from 'react'
import { useStore, validateImport, seedRepertoires } from '../lib/store'
import { uid } from '../lib/chess'
import { THEMES, type ThemeInfo } from '../lib/theme'

export default function SettingsView() {
  const { data, updateSettings, replaceAll, resetStats, saveRep } = useStore()
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const s = data.settings

  const exportData = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `gambit-trainer-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const importData = async (f: File) => {
    try {
      const d = validateImport(JSON.parse(await f.text()))
      if (!confirm(`Replace everything with ${d.repertoires.length} repertoires from this file?`)) return
      replaceAll(d)
      setMsg('Imported.')
    } catch (e) {
      setMsg(`Import failed: ${(e as Error).message}`)
    }
  }

  return (
    <div className="page narrow">
      <h1>Settings</h1>

      <div className="panel">
        <h2 className="section-title">Color palette</h2>
        <div className="themes" role="radiogroup" aria-label="Color palette">
          {THEMES.map((t) => (
            <button
              key={t.id}
              role="radio"
              aria-checked={s.theme === t.id}
              className={`theme-opt${s.theme === t.id ? ' on' : ''}`}
              onClick={() => updateSettings({ theme: t.id })}
            >
              <ThemePreview theme={t} />
              <span className="theme-name">
                {t.name}
                <span className="muted small">{t.dark ? 'Dark' : 'Light'}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="panel form">
        <h2 className="section-title">Engine</h2>
        <label>
          <span className="field-label">Search depth: <strong>{s.engineDepth}</strong></span>
          <input type="range" min={10} max={30} value={s.engineDepth} onChange={(e) => updateSettings({ engineDepth: +e.target.value })} />
          <span className="muted small">Higher is stronger but slower, especially on phones.</span>
        </label>
        <label>
          <span className="field-label">Lines shown: <strong>{s.engineLines}</strong></span>
          <input type="range" min={1} max={5} value={s.engineLines} onChange={(e) => updateSettings({ engineLines: +e.target.value })} />
        </label>
        <p className="muted small">
          Stockfish 19 (lite, single-threaded WebAssembly) runs on your device. Nothing is sent to a server.
        </p>
      </div>

      <div className="panel form">
        <h2 className="section-title">Board &amp; drills</h2>
        <label>
          <span className="field-label">Opponent move delay: <strong>{s.autoPlayDelay} ms</strong></span>
          <input type="range" min={0} max={1500} step={50} value={s.autoPlayDelay} onChange={(e) => updateSettings({ autoPlayDelay: +e.target.value })} />
        </label>
        <label className="check">
          <input type="checkbox" checked={s.showCoordinates} onChange={(e) => updateSettings({ showCoordinates: e.target.checked })} />
          <span>Show board coordinates</span>
        </label>
      </div>

      <div className="panel form">
        <h2 className="section-title">Your data</h2>
        <p className="muted small">
          Everything is saved in this browser's local storage. Export a backup now and then, and to move your repertoire to another device.
        </p>
        <div className="row wrap">
          <button className="btn primary" onClick={exportData}>
            Export backup
          </button>
          <button className="btn" onClick={() => fileRef.current?.click()}>
            Import backup
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) importData(f)
              e.target.value = ''
            }}
          />
        </div>
        {msg && <p className="small">{msg}</p>}
        <div className="row wrap">
          <button
            className="btn ghost"
            onClick={() => {
              const have = new Set(data.repertoires.map((r) => r.name))
              const ids = new Set(data.repertoires.map((r) => r.id))
              // Fresh ids if one is taken (e.g. a starter you renamed), so nothing is overwritten.
              const missing = seedRepertoires()
                .filter((r) => !have.has(r.name))
                .map((r) => (ids.has(r.id) ? { ...r, id: uid(), lines: r.lines.map((l) => ({ ...l, id: uid() })) } : r))
              if (!missing.length) {
                setMsg('All starter repertoires are already in your library.')
                return
              }
              if (confirm(`Restore ${missing.length} missing starter repertoire${missing.length === 1 ? '' : 's'}: ${missing.map((r) => r.name).join(', ')}?`)) {
                missing.forEach(saveRep)
                setMsg(`Restored: ${missing.map((r) => r.name).join(', ')}.`)
              }
            }}
          >
            Restore missing starter repertoires
          </button>
          <button
            className="btn ghost danger"
            onClick={() => {
              if (confirm('Reset all drill progress? Your lines stay.')) {
                resetStats()
                setMsg('Progress reset.')
              }
            }}
          >
            Reset progress
          </button>
        </div>
      </div>
    </div>
  )
}

function ThemePreview({ theme }: { theme: ThemeInfo }) {
  const [bg, panel, accent, light, dark] = theme.swatch
  return (
    <span className="theme-preview" style={{ background: bg }}>
      <span className="theme-board">
        {Array.from({ length: 16 }, (_, i) => (
          <span key={i} style={{ background: (Math.floor(i / 4) + i) % 2 ? dark : light }} />
        ))}
      </span>
      <span className="theme-chips">
        <span className="theme-chip" style={{ background: accent }} />
        <span className="theme-chip" style={{ background: panel }} />
      </span>
    </span>
  )
}
