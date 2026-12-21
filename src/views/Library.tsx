import { useState } from 'react'
import { useStore } from '../lib/store'
import { navigate } from '../lib/router'
import { isDue } from '../lib/srs'
import { uid } from '../lib/chess'
import type { Repertoire, Side } from '../lib/types'

export default function Library() {
  const { data, saveRep } = useStore()
  const [creating, setCreating] = useState(false)

  const groups: { side: Side; title: string }[] = [
    { side: 'white', title: 'As White' },
    { side: 'black', title: 'As Black' },
  ]

  return (
    <div className="page">
      <div className="page-head">
        <h1>Study library</h1>
        <button className="btn primary" onClick={() => setCreating(true)}>
          + New repertoire
        </button>
      </div>

      {creating && (
        <RepertoireForm
          onCancel={() => setCreating(false)}
          onSave={(r) => {
            saveRep(r)
            setCreating(false)
            navigate(`/rep/${r.id}`)
          }}
        />
      )}

      {groups.map(({ side, title }) => {
        const reps = data.repertoires.filter((r) => r.color === side)
        return (
          <section key={side}>
            <h2 className="section-title">
              <span className={`side-dot ${side}`} /> {title}
            </h2>
            {reps.length === 0 && <p className="muted">No repertoires yet.</p>}
            <div className="cards">
              {reps.map((r) => {
                const due = r.lines.filter((l) => isDue(data.stats[l.id])).length
                return (
                  <a key={r.id} className="card" href={`#/rep/${r.id}`}>
                    <div className="card-title">{r.name}</div>
                    {r.description && <div className="card-desc">{r.description}</div>}
                    <div className="card-foot">
                      <span>{r.lines.length} line{r.lines.length === 1 ? '' : 's'}</span>
                      {due > 0 && <span className="badge due">{due} due</span>}
                    </div>
                  </a>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}

export function RepertoireForm({
  initial,
  onSave,
  onCancel,
}: {
  initial?: Repertoire
  onSave: (r: Repertoire) => void
  onCancel: () => void
}) {
  const [name, setName] = useState(initial?.name ?? '')
  const [color, setColor] = useState<Side>(initial?.color ?? 'white')
  const [description, setDescription] = useState(initial?.description ?? '')
  return (
    <form
      className="panel form"
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim()) return
        onSave({ id: initial?.id ?? uid(), lines: initial?.lines ?? [], name: name.trim(), color, description: description.trim() || undefined })
      }}
    >
      <label>
        <span className="field-label">Name</span>
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Caro-Kann" />
      </label>
      <div className="seg">
        {(['white', 'black'] as const).map((s) => (
          <button type="button" key={s} className={color === s ? 'on' : ''} onClick={() => setColor(s)}>
            I play {s === 'white' ? 'White' : 'Black'}
          </button>
        ))}
      </div>
      <label>
        <span className="field-label">Description <span className="muted">(optional)</span></span>
        <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
      </label>
      <div className="row">
        <button className="btn primary" type="submit">
          Save
        </button>
        <button className="btn" type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
