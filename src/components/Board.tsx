import { useMemo, useState, type CSSProperties } from 'react'
import { Chessboard, type Arrow } from 'react-chessboard'
import { Chess, type Square } from 'chess.js'
import type { Side } from '../lib/types'

export interface MoveInput {
  from: string
  to: string
  promotion?: string
}

interface Props {
  fen: string
  orientation: Side
  /** Return true if the move was accepted. Omit to make the board read-only. */
  onMove?: (m: MoveInput) => boolean
  lastMove?: { from: string; to: string } | null
  arrows?: Arrow[]
  highlights?: Record<string, CSSProperties>
  showCoordinates?: boolean
  /** Restrict moves to one side (e.g. your side in a drill). */
  movableSide?: Side
}

const LAST = { background: 'rgba(232, 176, 75, 0.42)' }
const SELECTED = { background: 'rgba(98, 160, 234, 0.55)' }
const DOT = { background: 'radial-gradient(circle, rgba(20,20,20,0.28) 22%, transparent 24%)' }
const RING = { background: 'radial-gradient(circle, transparent 58%, rgba(20,20,20,0.28) 60%)' }

export default function Board({ fen, orientation, onMove, lastMove, arrows, highlights, showCoordinates = true, movableSide }: Props) {
  const [selected, setSelected] = useState<string | null>(null)
  const [promo, setPromo] = useState<MoveInput | null>(null)
  const [selectedFor, setSelectedFor] = useState(fen)

  // Drop selection whenever the position changes underneath us.
  if (selectedFor !== fen) {
    setSelectedFor(fen)
    setSelected(null)
    setPromo(null)
  }

  const chess = useMemo(() => new Chess(fen), [fen])
  const turn: Side = chess.turn() === 'w' ? 'white' : 'black'
  const canMove = !!onMove && (!movableSide || movableSide === turn) && !chess.isGameOver()

  const targets = useMemo(() => {
    if (!selected) return []
    return chess.moves({ square: selected as Square, verbose: true })
  }, [chess, selected])

  const attempt = (from: string, to: string): boolean => {
    if (!onMove) return false
    const legal = chess.moves({ square: from as Square, verbose: true }).filter((m) => m.to === to)
    if (legal.length === 0) return false
    if (legal.some((m) => m.promotion)) {
      setPromo({ from, to })
      return false
    }
    setSelected(null)
    return onMove({ from, to })
  }

  const ownPiece = (sq: string) => {
    const p = chess.get(sq as Square)
    return !!p && p.color === chess.turn()
  }

  const squareStyles: Record<string, CSSProperties> = {}
  if (lastMove) {
    squareStyles[lastMove.from] = LAST
    squareStyles[lastMove.to] = LAST
  }
  if (selected) {
    squareStyles[selected] = SELECTED
    for (const m of targets) squareStyles[m.to] = chess.get(m.to) ? RING : DOT
  }
  Object.assign(squareStyles, highlights)

  const promoColor = chess.turn()

  return (
    <div className="board-wrap">
      <Chessboard
        options={{
          id: 'main-board',
          position: fen,
          boardOrientation: orientation,
          showNotation: showCoordinates,
          arrows: arrows ?? [],
          squareStyles,
          allowDragging: canMove,
          animationDurationInMs: 180,
          darkSquareStyle: { backgroundColor: '#8a6e4f' },
          lightSquareStyle: { backgroundColor: '#e9dcc0' },
          boardStyle: { borderRadius: 6, overflow: 'hidden', boxShadow: '0 6px 24px rgba(0,0,0,.35)' },
          canDragPiece: ({ piece }) => canMove && piece.pieceType[0] === chess.turn(),
          onPieceDrop: ({ sourceSquare, targetSquare }) => {
            if (!targetSquare || !canMove) return false
            return attempt(sourceSquare, targetSquare)
          },
          onSquareClick: ({ square }) => {
            if (!canMove) return
            if (selected && selected !== square && targets.some((m) => m.to === square)) {
              attempt(selected, square)
              return
            }
            setSelected(ownPiece(square) && selected !== square ? square : null)
          },
        }}
      />
      {promo && (
        <div className="promo" onClick={() => setPromo(null)}>
          <div className="promo-box" onClick={(e) => e.stopPropagation()}>
            {(['q', 'r', 'b', 'n'] as const).map((p) => (
              <button
                key={p}
                className="promo-btn"
                onClick={() => {
                  const m = { ...promo, promotion: p }
                  setPromo(null)
                  setSelected(null)
                  onMove?.(m)
                }}
              >
                {PIECE_GLYPH[promoColor + p]}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

const PIECE_GLYPH: Record<string, string> = {
  wq: '♕', wr: '♖', wb: '♗', wn: '♘',
  bq: '♛', br: '♜', bb: '♝', bn: '♞',
}
