import { useState } from 'react'
import { useStore } from '../lib/store'
import { navigate } from '../lib/router'
import { formatMoves } from '../lib/chess'
import { isDue, masteryLabel } from '../lib/srs'
import { chapterKey, encodeKeys, groupByChapter, NO_CHAPTER } from '../lib/chapters'
import type { Line, LineStats } from '../lib/types'
import { RepertoireForm } from './Library'

export default function RepertoireView({ repId }: { repId: string }) {
  const { getRep, data, saveRep, deleteRep, updateSettings } = useStore()
  const rep = getRep(repId)
  const [editing, setEditing] = useState(false)

  if (!rep) return <NotFound />

  const sortBy = data.settings.lineSort
  const lines = [...rep.lines].sort((a, b) =>
    sortBy === 'name'
      ? a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
      : a.moves.join(' ').localeCompare(b.moves.join(' ')),
  )
  const due = rep.lines.filter((l) => isDue(data.stats[l.id])).length
  const groups = groupByChapter(rep).length

  return (
    <div className="page">
      <a className="back" href="#/">
        ← Library
      </a>
      {editing ? (
        <RepertoireForm
          initial={rep}
          onCancel={() => setEditing(false)}
          onSave={(r) => {
            saveRep(r)
            setEditing(false)
          }}
        />
      ) : (
        <div className="page-head">
          <div>
            <h1>
              <span className={`side-dot ${rep.color}`} /> {rep.name}
            </h1>
            {rep.description && <p className="muted">{rep.description}</p>}
          </div>
          <div className="row wrap">
            <button className="btn primary" disabled={!rep.lines.length} onClick={() => navigate(`/drill?reps=${rep.id}`)}>
              Drill all
            </button>
            {due > 0 && (
              <button className="btn" onClick={() => navigate(`/drill?reps=${rep.id}&mode=due`)}>
                Drill {due} due
              </button>
            )}
            <button className="btn" onClick={() => navigate(`/edit/${rep.id}/new`)}>
              + Add line
            </button>
            <button className="btn ghost" onClick={() => setEditing(true)}>
              Edit
            </button>
            <button
              className="btn ghost danger"
              onClick={() => {
                if (confirm(`Delete "${rep.name}" and its ${rep.lines.length} lines?`)) {
                  deleteRep(rep.id)
                  navigate('/')
                }
              }}
            >
              Delete
            </button>
          </div>
        </div>
      )}

      {lines.length === 0 && (
        <div className="panel empty">
          <p>No lines yet.</p>
          <button className="btn primary" onClick={() => navigate(`/edit/${rep.id}/new`)}>
            Add your first line
          </button>
        </div>
      )}

      {lines.length > 1 && (
        <div className="sort-row">
          <span className="muted small">Sort</span>
          <div className="seg compact">
            <button className={sortBy === 'moves' ? 'on' : ''} onClick={() => updateSettings({ lineSort: 'moves' })}>
              By moves
            </button>
            <button className={sortBy === 'name' ? 'on' : ''} onClick={() => updateSettings({ lineSort: 'name' })}>
              A–Z
            </button>
          </div>
        </div>
      )}

      {groupByChapter(rep, lines).map(({ chapter, lines: group }) => {
        const chapterDue = group.filter((l) => isDue(data.stats[l.id])).length
        const key = encodeKeys([chapterKey(rep.id, chapter)])
        return (
          <section key={chapter ?? '__none'} className={groups > 1 ? 'chapter' : undefined}>
            {groups > 1 && (
              <div className="chapter-head">
                <h2>
                  {chapter ?? NO_CHAPTER} <span className="muted small">{group.length} line{group.length === 1 ? '' : 's'}</span>
                </h2>
                <div className="row">
                  {chapterDue > 0 && (
                    <button className="btn small ghost" onClick={() => navigate(`/drill?reps=${key}&mode=due`)}>
                      {chapterDue} due
                    </button>
                  )}
                  <button className="btn small" onClick={() => navigate(`/drill?reps=${key}`)}>
                    Drill
                  </button>
                </div>
              </div>
            )}
            <LineList repId={rep.id} lines={group} stats={data.stats} />
          </section>
        )
      })}
    </div>
  )
}

function LineList({ repId, lines, stats }: { repId: string; lines: Line[]; stats: Record<string, LineStats> }) {
  return (
    <ul className="lines">
      {lines.map((l) => {
        const s = stats[l.id]
        return (
          <li key={l.id}>
            <a href={`#/rep/${repId}/line/${l.id}`} className="line-item">
              <div className="line-top">
                <span className="line-name">{l.name}</span>
                <span className={`badge m-${masteryLabel(s).toLowerCase()}`}>{masteryLabel(s)}</span>
              </div>
              <div className="line-moves">{formatMoves(l.moves)}</div>
            </a>
          </li>
        )
      })}
    </ul>
  )
}

export function NotFound() {
  return (
    <div className="page">
      <a className="back" href="#/">
        ← Library
      </a>
      <p>That page doesn't exist anymore.</p>
    </div>
  )
}
