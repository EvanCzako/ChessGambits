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
  // Keep the current move visible by scrolling only the list itself. scrollIntoView
  // would also scroll the page, which jumps the board away on phones in portrait.
  useEffect(() => {
    const list = ref.current
    const cur = list?.querySelector<HTMLElement>('.mv.current')
    if (!list || !cur) return
    const top = cur.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop
    const bottom = top + cur.offsetHeight
    if (top < list.scrollTop) list.scrollTop = top
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight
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
