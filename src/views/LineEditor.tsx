import { useMemo, useState } from 'react'
import { Chess } from 'chess.js'
import type { Arrow } from 'react-chessboard'
import Board, { type MoveInput } from '../components/Board'
import MoveList from '../components/MoveList'
import EnginePanel from '../components/EnginePanel'
import { useStore } from '../lib/store'
import { navigate } from '../lib/router'
import { fenAt, formatMoves, parseMoveText, uid, verboseMoves } from '../lib/chess'
import type { Repertoire } from '../lib/types'
import { NotFound } from './RepertoireView'
import { chaptersOf } from '../lib/chapters'

interface Props {
  repId: string
  lineId: string // 'new' for a new line
  fromLineId?: string | null
  fromPly?: number | null
}

export default function LineEditor({ repId, lineId, fromLineId, fromPly }: Props) {
  const { getRep, data, saveLine, deleteLine } = useStore()
  const rep = getRep(repId)
  const existing = rep?.lines.find((l) => l.id === lineId)
  const branchSource = rep?.lines.find((l) => l.id === fromLineId)

  const initialMoves = existing?.moves ?? branchSource?.moves.slice(0, fromPly ?? undefined) ?? []
  const [moves, setMoves] = useState<string[]>(initialMoves)
  const [ply, setPly] = useState(initialMoves.length)
  const [name, setName] = useState(existing?.name ?? (branchSource ? `${branchSource.name} (branch)` : ''))
  const [notes, setNotes] = useState(existing?.notes ?? '')
  const [chapter, setChapter] = useState(existing?.chapter ?? branchSource?.chapter ?? '')
  const [targetRep, setTargetRep] = useState(repId)
  const [paste, setPaste] = useState('')
  const [pasteError, setPasteError] = useState<string | null>(null)
  const [engineOn, setEngineOn] = useState(false)
  const [arrows, setArrows] = useState<Arrow[]>([])
  const [flipped, setFlipped] = useState(false)

  const fen = useMemo(() => fenAt(moves, ply), [moves, ply])
  const verbose = useMemo(() => verboseMoves(moves), [moves])
  const target = data.repertoires.find((r) => r.id === targetRep) ?? rep
  const warnings = useMemo(() => (target ? checkConflicts(target, moves, existing?.id) : []), [target, moves, existing?.id])

  if (!rep || (lineId !== 'new' && !existing)) return <NotFound />

  const onMove = (m: MoveInput) => {
    const c = new Chess(fen)
    try {
      const mv = c.move(m)
      // Playing from an earlier position replaces what came after, unless it's the same move.
      const next = moves[ply] === mv.san ? moves : [...moves.slice(0, ply), mv.san]
      setMoves(next)
      setPly(ply + 1)
      return true
    } catch {
      return false
    }
  }

  const loadPaste = () => {
    try {
      const parsed = parseMoveText(paste)
      if (!parsed.length) throw new Error('No moves found.')
      setMoves(parsed)
      setPly(parsed.length)
      setPasteError(null)
      setPaste('')
    } catch (e) {
      setPasteError((e as Error).message)
    }
  }

  const save = () => {
    const finalName = name.trim() || formatMoves(moves.slice(0, 8))
    const line = { id: existing?.id ?? uid(), name: finalName, moves, notes: notes.trim() || undefined, chapter: chapter.trim() || undefined }
    if (existing && targetRep !== repId) deleteLine(repId, existing.id)
    saveLine(targetRep, line)
    navigate(`/rep/${targetRep}/line/${line.id}`)
  }

  const orientation = flipped ? (rep.color === 'white' ? 'black' : 'white') : rep.color

  return (
    <div className="page">
      <a className="back" href={existing ? `#/rep/${rep.id}/line/${existing.id}` : `#/rep/${rep.id}`}>
        ← Cancel
      </a>
      <h1 className="page-title">{existing ? 'Edit line' : 'New line'}</h1>
      <div className="layout">
        <div className="board-col">
          <Board
            fen={fen}
            orientation={orientation}
            onMove={onMove}
            lastMove={ply > 0 ? verbose[ply - 1] : null}
            arrows={engineOn ? arrows : []}
            showCoordinates={data.settings.showCoordinates}
          />
          <div className="nav-btns">
            <button className="btn" onClick={() => setPly(0)}>⏮</button>
            <button className="btn" onClick={() => setPly(Math.max(0, ply - 1))}>◀</button>
            <button className="btn" onClick={() => setPly(Math.min(moves.length, ply + 1))}>▶</button>
            <button className="btn" onClick={() => setPly(moves.length)}>⏭</button>
            <button className="btn" onClick={() => setFlipped((f) => !f)} title="Flip board">⇅</button>
            <button
              className="btn"
              title="Delete the last move"
              disabled={!moves.length}
              onClick={() => {
                setMoves(moves.slice(0, -1))
                setPly(Math.min(ply, moves.length - 1))
              }}
            >
              ⌫
            </button>
          </div>
        </div>
        <div className="side-col">
          <div className="panel">
            <p className="muted small">
              Play both sides' moves on the board. To change a move, step back and play a different one: the moves after it are replaced.
            </p>
            <MoveList moves={moves} ply={ply} onSelect={setPly} />
            {ply < moves.length && (
              <button className="btn small" onClick={() => setMoves(moves.slice(0, ply))}>
                Cut line here
              </button>
            )}
          </div>

          <details className="panel">
            <summary>Paste moves / PGN</summary>
            <textarea
              rows={3}
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
              placeholder="1. e4 c6 2. d4 d5 3. f3 dxe4 4. fxe4 e5"
            />
            {pasteError && <p className="error small">{pasteError}</p>}
            <button className="btn small" onClick={loadPaste} disabled={!paste.trim()}>
              Load (replaces current moves)
            </button>
          </details>

          <div className="panel form">
            <label>
              <span className="field-label">Line name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Accepted, 5...d5" />
            </label>
            <label>
              <span className="field-label">Chapter <span className="muted">(optional)</span></span>
              <input list="chapter-options" value={chapter} onChange={(e) => setChapter(e.target.value)} placeholder="e.g. Accepted" />
              <datalist id="chapter-options">
                {target && chaptersOf(target).map((c) => <option key={c} value={c} />)}
              </datalist>
            </label>
            <label>
              <span className="field-label">Notes <span className="muted">(optional)</span></span>
              <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ideas, plans, traps to remember…" />
            </label>
            <label>
              <span className="field-label">Repertoire</span>
              <select value={targetRep} onChange={(e) => setTargetRep(e.target.value)}>
                {data.repertoires.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.color})
                  </option>
                ))}
              </select>
            </label>
            {warnings.map((w, i) => (
              <p key={i} className="warn small">
                {w}
              </p>
            ))}
            <button className="btn primary" disabled={moves.length === 0} onClick={save}>
              Save line
            </button>
          </div>

          <EnginePanel fen={fen} on={engineOn} onToggle={setEngineOn} onArrows={setArrows} />
        </div>
      </div>
    </div>
  )
}

/** Warn about duplicates and about playing two different moves in the same position. */
function checkConflicts(rep: Repertoire, moves: string[], selfId?: string): string[] {
  const out: string[] = []
  const mine = rep.color === 'white' ? 0 : 1
  for (const other of rep.lines) {
    if (other.id === selfId) continue
    const key = moves.join(' ')
    const okey = other.moves.join(' ')
    if (key === okey) {
      out.push(`Same moves as "${other.name}".`)
      continue
    }
    if (okey.startsWith(key + ' ') && moves.length) out.push(`This line is the start of "${other.name}". Drilling the longer line covers it.`)
    for (let i = 0; i < Math.min(moves.length, other.moves.length); i++) {
      if (moves[i] !== other.moves[i]) {
        if (i % 2 === mine) {
          out.push(
            `At move ${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'} this line plays ${moves[i]}, but "${other.name}" plays ${other.moves[i]} in the same position. Drills will accept only the move of the line being drilled.`,
          )
        }
        break
      }
    }
  }
  return out
}
