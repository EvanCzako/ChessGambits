export type Side = 'white' | 'black'

export interface Line {
  id: string
  name: string
  /** SAN moves from the starting position, both sides. */
  moves: string[]
  notes?: string
}

export interface Repertoire {
  id: string
  name: string
  /** The side you play in this repertoire. */
  color: Side
  description?: string
  lines: Line[]
}

/** Leitner-style spaced-repetition record for one line. */
export interface LineStats {
  box: number
  due: number
  attempts: number
  perfect: number
  lastDrilled?: number
}

export interface Settings {
  engineDepth: number
  engineLines: number
  autoPlayDelay: number
  showCoordinates: boolean
  /** How lines are ordered in a repertoire: by move order, or by name A–Z. */
  lineSort: 'moves' | 'name'
}

export interface AppData {
  version: 1
  repertoires: Repertoire[]
  stats: Record<string, LineStats>
  settings: Settings
}
