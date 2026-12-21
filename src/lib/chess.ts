import { Chess, type Move } from 'chess.js'

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

/** FEN after playing the first `ply` moves of `moves`. */
export function fenAt(moves: string[], ply = moves.length): string {
  const c = new Chess()
  for (let i = 0; i < ply && i < moves.length; i++) c.move(moves[i])
  return c.fen()
}

/** The verbose move objects for a SAN list (for last-move highlighting etc). */
export function verboseMoves(moves: string[]): Move[] {
  const c = new Chess()
  return moves.map((m) => c.move(m))
}

/**
 * Parse pasted move text ("1. e4 e5 2. d4 exd4", full PGN, or bare SAN) into
 * validated SAN. Throws with a readable message at the first illegal move.
 */
export function parseMoveText(text: string): string[] {
  const body = text
    .replace(/\[[^\]]*\]/g, ' ') // PGN headers
    .replace(/\{[^}]*\}/g, ' ') // comments
    .replace(/;[^\n]*/g, ' ')
    .replace(/\$\d+/g, ' ') // NAGs
  // Drop variations (possibly nested)
  let stripped = ''
  let depth = 0
  for (const ch of body) {
    if (ch === '(') depth++
    else if (ch === ')') depth = Math.max(0, depth - 1)
    else if (depth === 0) stripped += ch
  }
  const tokens = stripped
    .split(/\s+/)
    .map((t) => t.replace(/^\d+\.(\.\.)?/, '').replace(/[!?]+$/, ''))
    .filter((t) => t && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t))
  const c = new Chess()
  const out: string[] = []
  for (const t of tokens) {
    try {
      out.push(c.move(t.replace(/0-0-0/g, 'O-O-O').replace(/0-0/g, 'O-O')).san)
    } catch {
      throw new Error(`Illegal or unreadable move "${t}" after ${formatMoves(out) || 'the start'}`)
    }
  }
  return out
}

/** "1. e4 e5 2. Nf3" style text. */
export function formatMoves(moves: string[], startPly = 0): string {
  const parts: string[] = []
  moves.forEach((m, i) => {
    const ply = startPly + i
    if (ply % 2 === 0) parts.push(`${ply / 2 + 1}. ${m}`)
    else if (i === 0) parts.push(`${Math.floor(ply / 2) + 1}... ${m}`)
    else parts.push(m)
  })
  return parts.join(' ')
}

/** Convert a UCI PV ("e2e4 e7e5") to SAN from the given FEN, stopping at bad moves. */
export function uciPvToSan(fen: string, pv: string[]): string[] {
  const c = new Chess(fen)
  const out: string[] = []
  for (const u of pv) {
    try {
      out.push(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san)
    } catch {
      break
    }
  }
  return out
}

export function plyFromFen(fen: string): number {
  const parts = fen.split(' ')
  return (Number(parts[5]) - 1) * 2 + (parts[1] === 'b' ? 1 : 0)
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
