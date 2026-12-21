import { useEffect, useRef } from 'react'

interface Props {
  moves: string[]
  /** Number of moves currently played on the board. */
  ply: number
  onSelect?: (ply: number) => void
  /** Moves at or after this index are shown muted (e.g. hidden in a drill). */
  hideFrom?: number
}

export default function MoveList({ moves, ply, onSelect, hideFrom }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.querySelector('.mv.current')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [ply])

  const rows = []
  for (let i = 0; i < moves.length; i += 2) {
    const cell = (j: number) =>
      j < moves.length ? (
        <button
          className={`mv${ply === j + 1 ? ' current' : ''}${hideFrom !== undefined && j >= hideFrom ? ' hidden' : ''}`}
          onClick={() => onSelect?.(j + 1)}
          disabled={!onSelect}
        >
          {hideFrom !== undefined && j >= hideFrom ? '···' : moves[j]}
        </button>
      ) : (
        <span />
      )
    rows.push(
      <div className="mv-row" key={i}>
        <span className="mv-num">{i / 2 + 1}.</span>
        {cell(i)}
        {cell(i + 1)}
      </div>,
    )
  }
  return (
    <div className="movelist" ref={ref}>
      {moves.length === 0 ? <p className="muted small">No moves yet.</p> : rows}
    </div>
  )
}
