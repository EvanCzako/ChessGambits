import { useEffect, useMemo, useState } from 'react'
import type { Arrow } from 'react-chessboard'
import Board from '../components/Board'
import MoveList from '../components/MoveList'
import EnginePanel from '../components/EnginePanel'
import { useStore } from '../lib/store'
import { navigate } from '../lib/router'
import { fenAt, verboseMoves } from '../lib/chess'
import { masteryLabel } from '../lib/srs'
import { NotFound } from './RepertoireView'

export default function StudyView({ repId, lineId }: { repId: string; lineId: string }) {
  const { getRep, data, deleteLine } = useStore()
  const rep = getRep(repId)
  const line = rep?.lines.find((l) => l.id === lineId)
  const [ply, setPly] = useState(0)
  const [engineOn, setEngineOn] = useState(false)
  const [arrows, setArrows] = useState<Arrow[]>([])

  const moves = useMemo(() => line?.moves ?? [], [line])
  const verbose = useMemo(() => verboseMoves(moves), [moves])
  const fen = useMemo(() => fenAt(moves, ply), [moves, ply])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea')) return
      if (e.key === 'ArrowLeft') setPly((p) => Math.max(0, p - 1))
      else if (e.key === 'ArrowRight') setPly((p) => Math.min(moves.length, p + 1))
      else if (e.key === 'ArrowUp' || e.key === 'Home') setPly(0)
      else if (e.key === 'ArrowDown' || e.key === 'End') setPly(moves.length)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [moves.length])

  if (!rep || !line) return <NotFound />

  const last = ply > 0 ? verbose[ply - 1] : null

  return (
    <div className="page">
      <a className="back" href={`#/rep/${rep.id}`}>
        ← {rep.name}
      </a>
      <div className="layout">
        <div className="board-col">
          <Board
            fen={fen}
            orientation={rep.color}
            lastMove={last}
            arrows={engineOn ? arrows : []}
            showCoordinates={data.settings.showCoordinates}
          />
          <div className="nav-btns">
            <button className="btn" onClick={() => setPly(0)} aria-label="Start">
              ⏮
            </button>
            <button className="btn" onClick={() => setPly((p) => Math.max(0, p - 1))} aria-label="Back">
              ◀
            </button>
            <button className="btn" onClick={() => setPly((p) => Math.min(moves.length, p + 1))} aria-label="Forward">
              ▶
            </button>
            <button className="btn" onClick={() => setPly(moves.length)} aria-label="End">
              ⏭
            </button>
          </div>
        </div>
        <div className="side-col">
          <div className="panel">
            <div className="line-top">
              <h1 className="h-line">{line.name}</h1>
              <span className={`badge m-${masteryLabel(data.stats[line.id]).toLowerCase()}`}>{masteryLabel(data.stats[line.id])}</span>
            </div>
            <MoveList moves={moves} ply={ply} onSelect={setPly} />
            {line.notes && <p className="notes">{line.notes}</p>}
          </div>
          <EnginePanel fen={fen} on={engineOn} onToggle={setEngineOn} onArrows={setArrows} />
          <div className="row wrap">
            <button className="btn primary" onClick={() => navigate(`/drill?line=${rep.id}:${line.id}`)}>
              Drill this line
            </button>
            <button className="btn" onClick={() => navigate(`/edit/${rep.id}/new?from=${line.id}&ply=${ply}`)} title="Start a new line from the current position">
              Branch from here
            </button>
            <button className="btn ghost" onClick={() => navigate(`/edit/${rep.id}/${line.id}`)}>
              Edit
            </button>
            <button
              className="btn ghost danger"
              onClick={() => {
                if (confirm(`Delete line "${line.name}"?`)) {
                  deleteLine(rep.id, line.id)
                  navigate(`/rep/${rep.id}`)
                }
              }}
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
