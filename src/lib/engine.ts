// Stockfish 19 (lite, single-threaded WASM) running in a Web Worker. The
// single-threaded build needs no SharedArrayBuffer or COOP/COEP headers, so it
// runs on GitHub Pages.

export interface PvLine {
  multipv: number
  depth: number
  /** Centipawns from White's point of view (undefined when mate is set). */
  cp?: number
  /** Mate in N from White's point of view (negative = Black mates). */
  mate?: number
  pv: string[]
}

export interface Analysis {
  fen: string
  depth: number
  lines: PvLine[]
  done: boolean
}

type Listener = (a: Analysis) => void

const ENGINE_URL = `${import.meta.env.BASE_URL}engine/stockfish-19-lite-single.js`

class Engine {
  private worker: Worker | null = null
  private ready: Promise<void> | null = null
  private searching = false
  private pending: { fen: string; depth: number; multipv: number } | null = null
  private current: Analysis | null = null
  private listener: Listener | null = null
  private resolveReady: (() => void) | null = null

  private boot(): Promise<void> {
    if (this.ready) return this.ready
    this.ready = new Promise((resolve, reject) => {
      this.resolveReady = resolve
      try {
        this.worker = new Worker(ENGINE_URL)
      } catch (e) {
        reject(e)
        return
      }
      this.worker.onmessage = (e) => this.onLine(String(e.data))
      this.worker.onerror = (e) => reject(e)
      this.send('uci')
    })
    return this.ready
  }

  private send(cmd: string) {
    this.worker?.postMessage(cmd)
  }

  private onLine(line: string) {
    if (line === 'uciok') {
      this.send('setoption name Hash value 32')
      this.send('isready')
      return
    }
    if (line === 'readyok') {
      this.resolveReady?.()
      this.resolveReady = null
      return
    }
    if (line.startsWith('bestmove')) {
      this.searching = false
      if (this.current && !this.pending) {
        this.current = { ...this.current, done: true }
        this.listener?.(this.current)
      }
      this.startPending()
      return
    }
    // Ignore output from a search that has been superseded.
    if (!line.startsWith('info') || this.pending || !this.current) return
    const parsed = parseInfo(line, this.current.fen)
    if (!parsed) return
    const lines = this.current.lines.filter((l) => l.multipv !== parsed.multipv)
    lines.push(parsed)
    lines.sort((a, b) => a.multipv - b.multipv)
    this.current = { ...this.current, depth: Math.max(this.current.depth, parsed.depth), lines }
    this.listener?.(this.current)
  }

  private startPending() {
    if (!this.pending || this.searching) return
    const { fen, depth, multipv } = this.pending
    this.pending = null
    this.current = { fen, depth: 0, lines: [], done: false }
    this.searching = true
    this.send(`setoption name MultiPV value ${multipv}`)
    this.send(`position fen ${fen}`)
    this.send(`go depth ${depth}`)
  }

  async analyze(fen: string, depth: number, multipv: number, listener: Listener) {
    this.listener = listener
    this.pending = { fen, depth, multipv }
    await this.boot()
    if (!this.pending) return // an overlapping call already started it
    if (this.searching) this.send('stop') // bestmove will trigger startPending
    else this.startPending()
  }

  stop() {
    this.listener = null
    this.pending = null
    if (this.searching) this.send('stop')
  }
}

function parseInfo(line: string, fen: string): PvLine | null {
  const t = line.split(' ')
  const pvIdx = t.indexOf('pv')
  if (pvIdx < 0 || !t.includes('score')) return null
  const get = (k: string) => {
    const i = t.indexOf(k)
    return i >= 0 ? Number(t[i + 1]) : undefined
  }
  const sideToMove = fen.split(' ')[1]
  const sign = sideToMove === 'w' ? 1 : -1
  const sIdx = t.indexOf('score')
  const kind = t[sIdx + 1]
  const val = Number(t[sIdx + 2])
  return {
    multipv: get('multipv') ?? 1,
    depth: get('depth') ?? 0,
    cp: kind === 'cp' ? val * sign : undefined,
    mate: kind === 'mate' ? val * sign : undefined,
    pv: t.slice(pvIdx + 1),
  }
}

export const engine = new Engine()

export function formatScore(l: PvLine | undefined): string {
  if (!l) return '…'
  if (l.mate !== undefined) return l.mate === 0 ? '#' : `${l.mate > 0 ? '' : '-'}M${Math.abs(l.mate)}`
  const v = (l.cp ?? 0) / 100
  return `${v > 0 ? '+' : ''}${v.toFixed(2)}`
}

/** 0–100 share of the eval bar that is White. */
export function whiteShare(l: PvLine | undefined): number {
  if (!l) return 50
  if (l.mate !== undefined) return l.mate > 0 ? 100 : 0
  const cp = l.cp ?? 0
  return 50 + 50 * (2 / (1 + Math.exp(-0.004 * cp)) - 1)
}
