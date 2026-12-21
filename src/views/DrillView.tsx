import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import type { Arrow } from 'react-chessboard'
import Board, { type MoveInput } from '../components/Board'
import MoveList from '../components/MoveList'
import EnginePanel from '../components/EnginePanel'
import { useStore } from '../lib/store'
import { themeColor } from '../lib/theme'
import { navigate, type Route } from '../lib/router'
import { fenAt, verboseMoves } from '../lib/chess'
import { isDue, orderForDrill } from '../lib/srs'
import type { Line, Repertoire } from '../lib/types'
import { chapterKey, decodeKeys, encodeKeys, groupByChapter, linesForKeys, NO_CHAPTER } from '../lib/chapters'

interface Item {
  rep: Repertoire
  line: Line
}

interface Result {
  item: Item
  mistakes: number
}

type Mode = 'shuffle' | 'due'

export default function DrillView({ route }: { route: Route }) {
  const { data } = useStore()
  const repsParam = route.query.get('reps')
  const lineParam = route.query.get('line')
  const modeParam = (route.query.get('mode') as Mode) || 'shuffle'

  // Build the queue from the URL so links like "Drill this line" skip the setup screen.
  const queue = useMemo<Item[] | null>(() => {
    if (lineParam) {
      const [rid, lid] = lineParam.split(':')
      const rep = data.repertoires.find((r) => r.id === rid)
      const line = rep?.lines.find((l) => l.id === lid)
      return rep && line ? [{ rep, line }] : []
    }
    if (!repsParam) return null
    const items = linesForKeys(data.repertoires, decodeKeys(repsParam))
    const ordered = orderForDrill(
      items.map((i) => ({ ...i, id: i.line.id })),
      data.stats,
      modeParam,
    )
    return ordered
    // Only rebuild when the selection changes, not when stats update mid-session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repsParam, lineParam, modeParam, route.query.get('n')])

  if (!queue) return <DrillSetup />
  if (queue.length === 0)
    return (
      <div className="page">
        <a className="back" href="#/drill">
          ← Drill setup
        </a>
        <div className="panel empty">
          <p>Nothing to drill{modeParam === 'due' ? ': no lines are due right now' : ''}.</p>
          {modeParam === 'due' && (
            <button className="btn primary" onClick={() => navigate(`/drill?reps=${encodeKeys(decodeKeys(repsParam ?? ''))}&mode=shuffle`)}>
              Shuffle all instead
            </button>
          )}
        </div>
      </div>
    )
  return <DrillSession queue={queue} key={route.query.toString()} />
}

function DrillSetup() {
  const { data } = useStore()
  const groupsOf = (r: Repertoire) => groupByChapter(r).map((g) => ({ ...g, key: chapterKey(r.id, g.chapter) }))
  const [selected, setSelected] = useState<Set<string>>(() => new Set(data.repertoires.flatMap((r) => groupsOf(r).map((g) => g.key))))
  const [mode, setMode] = useState<Mode>('shuffle')

  const setKeys = (keys: string[], on: boolean) =>
    setSelected((s) => {
      const n = new Set(s)
      keys.forEach((k) => (on ? n.add(k) : n.delete(k)))
      return n
    })

  const chosen = linesForKeys(data.repertoires, [...selected])
  const total = chosen.length
  const due = chosen.filter((i) => isDue(data.stats[i.line.id])).length
  const count = mode === 'due' ? due : total
  const dueIn = (lines: Line[]) => lines.filter((l) => isDue(data.stats[l.id])).length

  return (
    <div className="page narrow">
      <h1>Drill shuffle</h1>
      <p className="muted">
        You play your side of each line from memory and the trainer plays the opponent's moves. Lines you get wrong come back sooner; lines you know well are spaced out.
      </p>
      {(['white', 'black'] as const).map((side) => {
        const reps = data.repertoires.filter((r) => r.color === side)
        if (!reps.length) return null
        const sideKeys = reps.flatMap((r) => groupsOf(r).map((g) => g.key))
        const allOn = sideKeys.every((k) => selected.has(k))
        return (
          <div className="panel" key={side}>
            <div className="line-top">
              <h2 className="section-title">
                <span className={`side-dot ${side}`} /> As {side === 'white' ? 'White' : 'Black'}
              </h2>
              <button className="btn small ghost" onClick={() => setKeys(sideKeys, !allOn)}>
                {allOn ? 'None' : 'All'}
              </button>
            </div>
            {reps.map((r) => {
              const groups = groupsOf(r)
              const keys = groups.map((g) => g.key)
              const on = keys.filter((k) => selected.has(k)).length
              return (
                <div key={r.id}>
                  <label className="check">
                    <Checkbox checked={on > 0 && on === keys.length} indeterminate={on > 0 && on < keys.length} onChange={(v) => setKeys(keys, v)} />
                    <span>{r.name}</span>
                    <span className="muted small">
                      {plural(r.lines.length, 'line')} · {dueIn(r.lines)} due
                    </span>
                  </label>
                  {groups.length > 1 &&
                    groups.map((g) => (
                      <label key={g.key} className="check sub">
                        <input type="checkbox" checked={selected.has(g.key)} onChange={(e) => setKeys([g.key], e.target.checked)} />
                        <span>{g.chapter ?? NO_CHAPTER}</span>
                        <span className="muted small">
                          {plural(g.lines.length, 'line')} · {dueIn(g.lines)} due
                        </span>
                      </label>
                    ))}
                </div>
              )
            })}
          </div>
        )
      })}
      <div className="seg">
        <button className={mode === 'shuffle' ? 'on' : ''} onClick={() => setMode('shuffle')}>
          Shuffle all ({total})
        </button>
        <button className={mode === 'due' ? 'on' : ''} onClick={() => setMode('due')}>
          Due &amp; weak first ({due})
        </button>
      </div>
      <button
        className="btn primary big"
        disabled={count === 0}
        onClick={() => navigate(`/drill?reps=${encodeKeys([...selected])}&mode=${mode}&n=${Date.now()}`)}
      >
        Start drilling {count} line{count === 1 ? '' : 's'}
      </button>
    </div>
  )
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

function Checkbox({ checked, indeterminate, onChange }: { checked: boolean; indeterminate: boolean; onChange: (v: boolean) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate
  }, [indeterminate])
  return <input ref={ref} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked || indeterminate)} />
}

type Status = 'playing' | 'lineDone' | 'sessionDone'

function DrillSession({ queue }: { queue: Item[] }) {
  const { data, recordResult } = useStore()
  const [index, setIndex] = useState(0)
  const [ply, setPly] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [missedPly, setMissedPly] = useState<number | null>(null)
  const [hint, setHint] = useState(0) // 0 none, 1 piece, 2 arrow
  const [message, setMessage] = useState<{ kind: 'ok' | 'bad' | 'info'; text: string } | null>(null)
  const [wrongSquares, setWrongSquares] = useState<{ from: string; to: string } | null>(null)
  const [status, setStatus] = useState<Status>('playing')
  const [results, setResults] = useState<Result[]>([])
  const [engineOn, setEngineOn] = useState(false)
  const [arrows, setArrows] = useState<Arrow[]>([])
  const [reviewPly, setReviewPly] = useState<number | null>(null)

  const item = queue[index]
  const { rep, line } = item
  const moves = line.moves
  const userSide = rep.color === 'white' ? 0 : 1
  const verbose = useMemo(() => verboseMoves(moves), [moves])
  const shownPly = reviewPly ?? ply
  const fen = useMemo(() => fenAt(moves, shownPly), [moves, shownPly])
  const isUserTurn = status === 'playing' && ply < moves.length && ply % 2 === userSide
  const delay = data.settings.autoPlayDelay

  const finishLine = useCallback(
    (m: number) => {
      recordResult(line.id, m)
      setResults((r) => [...r, { item, mistakes: m }])
      setStatus('lineDone')
      setMessage(m === 0 ? { kind: 'ok', text: 'Perfect! Line complete.' } : { kind: 'info', text: `Line complete with ${m} mistake${m === 1 ? '' : 's'}.` })
    },
    [item, line.id, recordResult],
  )

  // Auto-play the opponent's moves; finish the line when we run out of moves.
  const mistakesRef = useRef(mistakes)
  mistakesRef.current = mistakes
  useEffect(() => {
    if (status !== 'playing') return
    if (ply >= moves.length) {
      finishLine(mistakesRef.current)
      return
    }
    if (ply % 2 !== userSide) {
      const t = setTimeout(() => setPly((p) => p + 1), ply === 0 ? Math.max(250, delay) : delay)
      return () => clearTimeout(t)
    }
  }, [ply, status, moves.length, userSide, delay, finishLine])

  const nextLine = useCallback(() => {
    if (index + 1 >= queue.length) {
      setStatus('sessionDone')
      return
    }
    setIndex(index + 1)
    setPly(0)
    setMistakes(0)
    setMissedPly(null)
    setHint(0)
    setMessage(null)
    setWrongSquares(null)
    setReviewPly(null)
    setStatus('playing')
  }, [index, queue.length])

  const restartLine = () => {
    setPly(0)
    setHint(0)
    setMessage(null)
    setWrongSquares(null)
    setReviewPly(null)
    setStatus('playing')
  }

  const onMove = (m: MoveInput): boolean => {
    if (!isUserTurn) return false
    const c = new Chess(fen)
    let san: string
    try {
      san = c.move(m).san
    } catch {
      return false
    }
    if (san === moves[ply]) {
      setPly(ply + 1)
      setHint(0)
      setWrongSquares(null)
      setMessage(null)
      return true
    }
    // Is it a move from a different line of this repertoire at the same position?
    const prefix = moves.slice(0, ply).join(' ')
    const sibling = rep.lines.find((l) => l.id !== line.id && l.moves[ply] === san && l.moves.slice(0, ply).join(' ') === prefix)
    setWrongSquares({ from: m.from, to: m.to })
    if (sibling) {
      setMessage({ kind: 'info', text: `${san} is your move in "${sibling.name}". This line goes a different way. Try again.` })
    } else {
      if (missedPly !== ply) {
        setMistakes((x) => x + 1)
        setMissedPly(ply)
      }
      setHint((h) => Math.min(2, h + 1))
      setMessage({ kind: 'bad', text: `${san} isn't the move in this line. Try again.` })
    }
    return false
  }

  const revealHint = () => {
    if (!isUserTurn) return
    if (missedPly !== ply) {
      setMistakes((x) => x + 1)
      setMissedPly(ply)
    }
    setHint((h) => Math.min(2, h + 1))
  }

  // Keyboard: H = hint, Enter/→ = next line when done.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea')) return
      if (status === 'lineDone' && (e.key === 'Enter' || e.key === 'ArrowRight')) nextLine()
      else if (status === 'playing' && e.key.toLowerCase() === 'h') revealHint()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Ending early still shows how the finished lines went; with nothing finished, just leave.
  const endDrill = () => {
    if (results.length) setStatus('sessionDone')
    else navigate('/drill')
  }

  if (status === 'sessionDone') return <SessionSummary results={results} total={queue.length} />

  const expected = isUserTurn ? verbose[ply] : null
  const highlights: Record<string, React.CSSProperties> = {}
  if (wrongSquares) {
    highlights[wrongSquares.from] = { background: 'var(--sq-wrong)' }
    highlights[wrongSquares.to] = { background: 'var(--sq-wrong)' }
  }
  if (expected && hint >= 1) highlights[expected.from] = { background: 'var(--sq-hint)' }
  const hintArrows: Arrow[] = expected && hint >= 2 ? [{ startSquare: expected.from, endSquare: expected.to, color: themeColor('--arrow-hint') }] : []

  return (
    <div className="page">
      <div className="drill-head">
        <button className="back" onClick={endDrill}>
          ← End drill
        </button>
        <span className="muted small">
          Line {index + 1} / {queue.length}
        </span>
      </div>
      <div className="progress">
        <div style={{ width: `${((index + (status === 'lineDone' ? 1 : 0)) / queue.length) * 100}%` }} />
      </div>
      <div className="layout">
        <div className="board-col">
          <Board
            fen={fen}
            orientation={rep.color}
            onMove={reviewPly === null ? onMove : undefined}
            movableSide={rep.color}
            lastMove={shownPly > 0 ? verbose[shownPly - 1] : null}
            arrows={[...hintArrows, ...(engineOn ? arrows : [])]}
            highlights={highlights}
            showCoordinates={data.settings.showCoordinates}
          />
          <div className={`drill-msg ${message?.kind ?? ''} ${status === 'lineDone' ? 'done' : ''}`}>
            <span>
              {message?.text ??
                (isUserTurn ? (
                  <>
                    Your move <span className="muted">({rep.color})</span>
                  </>
                ) : status === 'playing' ? (
                  <span className="muted">Opponent to move…</span>
                ) : null)}
            </span>
            {/* Right under the board, where a thumb already is on a phone. */}
            {status === 'lineDone' && (
              <button className="btn primary" onClick={nextLine}>
                {index + 1 >= queue.length ? 'Finish' : 'Next line →'}
              </button>
            )}
          </div>
        </div>
        <div className="side-col">
          <div className="panel">
            <div className="line-top">
              <div>
                <div className="muted small">
                  <span className={`side-dot ${rep.color}`} /> {rep.name}
                </div>
                <h1 className="h-line">{line.name}</h1>
              </div>
              <span className={`badge ${mistakes ? 'bad' : 'ok'}`}>
                {mistakes} mistake{mistakes === 1 ? '' : 's'}
              </span>
            </div>
            <MoveList
              moves={moves}
              ply={shownPly}
              hideFrom={status === 'lineDone' ? undefined : ply}
              onSelect={status === 'lineDone' ? (p) => setReviewPly(p) : undefined}
            />
            {status === 'lineDone' && line.notes && <p className="notes">{line.notes}</p>}
          </div>

          {status === 'playing' ? (
            <div className="actions cols-3">
              <button className="btn" onClick={revealHint} disabled={!isUserTurn} title="Shortcut: H">
                {hint === 0 ? 'Hint' : hint === 1 ? 'Show move' : 'Hint shown'}
              </button>
              <button className="btn ghost" onClick={restartLine}>
                Restart line
              </button>
              <button className="btn ghost" onClick={nextLine}>
                Skip
              </button>
            </div>
          ) : (
            <div className="actions">
              <button
                className="btn"
                onClick={() => {
                  setMistakes(0)
                  setMissedPly(null)
                  restartLine()
                }}
              >
                Retry
              </button>
              <a className="btn ghost" href={`#/rep/${rep.id}/line/${line.id}`}>
                Study
              </a>
            </div>
          )}

          <EnginePanel fen={fen} on={engineOn} onToggle={setEngineOn} onArrows={setArrows} />
        </div>
      </div>
    </div>
  )
}

function SessionSummary({ results, total }: { results: Result[]; total: number }) {
  const perfect = results.filter((r) => r.mistakes === 0).length
  const early = results.length < total
  return (
    <div className="page narrow">
      <h1>{early ? 'Drill ended' : 'Session complete'}</h1>
      {early && (
        <p className="muted">
          You finished {results.length} of {total} lines.
        </p>
      )}
      <p className="big-stat">
        {perfect} / {results.length} <span className="muted">perfect</span>
      </p>
      <ul className="lines">
        {results.map((r, i) => (
          <li key={i}>
            <a className="line-item" href={`#/rep/${r.item.rep.id}/line/${r.item.line.id}`}>
              <div className="line-top">
                <span className="line-name">{r.item.line.name}</span>
                <span className={`badge ${r.mistakes ? 'bad' : 'ok'}`}>{r.mistakes ? `${r.mistakes} mistake${r.mistakes === 1 ? '' : 's'}` : 'Perfect'}</span>
              </div>
              <div className="muted small">{r.item.rep.name}</div>
            </a>
          </li>
        ))}
      </ul>
      <div className="row">
        <a className="btn primary" href="#/drill">
          New drill
        </a>
        <a className="btn" href="#/">
          Library
        </a>
      </div>
    </div>
  )
}
