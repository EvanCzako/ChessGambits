import { useEffect, useMemo, useState } from 'react'
import { Chess } from 'chess.js'
import type { Arrow } from 'react-chessboard'
import { engine, formatScore, whiteShare, type Analysis } from '../lib/engine'
import { uciPvToSan, formatMoves, plyFromFen } from '../lib/chess'
import { useStore } from '../lib/store'
import { themeColor } from '../lib/theme'

interface Props {
  fen: string
  on: boolean
  onToggle: (on: boolean) => void
  onArrows?: (arrows: Arrow[]) => void
}

// Arrows are drawn as SVG, which can't read CSS variables, so resolve them per analysis.
const arrowColors = () => ['--arrow-1', '--arrow-2', '--arrow-3'].map(themeColor)

export default function EnginePanel({ fen, on, onToggle, onArrows }: Props) {
  const { data } = useStore()
  const { engineDepth, engineLines } = data.settings
  const [analysis, setAnalysis] = useState<Analysis | null>(null)
  const [error, setError] = useState<string | null>(null)

  const gameOver = useMemo(() => {
    const c = new Chess(fen)
    if (c.isCheckmate()) return 'Checkmate'
    if (c.isStalemate()) return 'Stalemate'
    if (c.isDraw()) return 'Draw'
    return null
  }, [fen])

  useEffect(() => {
    if (!on || gameOver) {
      engine.stop()
      setAnalysis(null)
      onArrows?.([])
      return
    }
    setAnalysis(null)
    engine
      .analyze(fen, engineDepth, engineLines, (a) => {
        if (a.fen !== fen) return
        setAnalysis(a)
        const colors = arrowColors()
        onArrows?.(
          a.lines
            .filter((l) => l.pv.length > 0)
            .map((l, i) => ({ startSquare: l.pv[0].slice(0, 2), endSquare: l.pv[0].slice(2, 4), color: colors[i] ?? colors[2] })),
        )
      })
      .catch(() => setError('Could not start the engine in this browser.'))
    // onArrows is intentionally excluded: parents pass inline callbacks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, on, engineDepth, engineLines, gameOver])

  useEffect(() => () => engine.stop(), [])

  const best = analysis?.lines[0]
  const startPly = plyFromFen(fen)

  return (
    <div className="engine">
      <div className="engine-head">
        <label className="switch">
          <input type="checkbox" checked={on} onChange={(e) => onToggle(e.target.checked)} />
          <span>Stockfish</span>
        </label>
        {on && !gameOver && (
          <span className="engine-meta">
            <strong className="engine-score">{formatScore(best)}</strong>
            <span className="muted small">
              depth {analysis?.depth ?? 0}/{engineDepth}
              {analysis?.done ? ' ✓' : ''}
            </span>
          </span>
        )}
      </div>
      {on && (
        <>
          {error && <p className="error small">{error}</p>}
          {gameOver ? (
            <p className="muted small">{gameOver}</p>
          ) : (
            <>
              <div className="evalbar">
                <div style={{ width: `${whiteShare(best)}%` }} />
              </div>
              <ol className="pvs">
                {!analysis?.lines.length && <li className="muted small">Thinking…</li>}
                {analysis?.lines.map((l) => (
                  <li key={l.multipv}>
                    <span className="pv-score">{formatScore(l)}</span>
                    <span className="pv-moves">{formatMoves(uciPvToSan(fen, l.pv).slice(0, 10), startPly)}</span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </>
      )}
    </div>
  )
}
