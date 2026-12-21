import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { AppData, Line, LineStats, Repertoire, Settings } from './types'
import DEFAULT_LIBRARY from '../data/default-library.json'
import { parseMoveText } from './chess'
import { review } from './srs'

const KEY = 'gambit-trainer:v1'

export const DEFAULT_SETTINGS: Settings = {
  engineDepth: 20,
  engineLines: 3,
  autoPlayDelay: 450,
  showCoordinates: true,
  lineSort: 'moves',
}

/**
 * The built-in library new browsers start with. To update it, export a backup
 * from Settings and copy its "repertoires" array into src/data/default-library.json.
 */
export function seedRepertoires(): Repertoire[] {
  return (DEFAULT_LIBRARY.repertoires as Repertoire[]).map((r) => ({
    ...r,
    lines: r.lines.map((l) => ({ ...l, moves: parseMoveText(l.moves.join(' ')) })),
  }))
}

function load(): AppData {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const d = JSON.parse(raw) as AppData
      return { ...d, settings: { ...DEFAULT_SETTINGS, ...d.settings } }
    }
  } catch {
    /* fall through to a fresh start */
  }
  return { version: 1, repertoires: seedRepertoires(), stats: {}, settings: DEFAULT_SETTINGS }
}

export function validateImport(raw: unknown): AppData {
  const d = raw as AppData
  if (!d || !Array.isArray(d.repertoires)) throw new Error('This file has no repertoires.')
  for (const r of d.repertoires) {
    if (!r.id || !r.name || !Array.isArray(r.lines)) throw new Error('A repertoire in this file is malformed.')
    for (const l of r.lines) parseMoveText(l.moves.join(' ')) // throws on illegal lines
  }
  return { version: 1, repertoires: d.repertoires, stats: d.stats ?? {}, settings: { ...DEFAULT_SETTINGS, ...d.settings } }
}

interface Store {
  data: AppData
  getRep: (id: string) => Repertoire | undefined
  saveRep: (rep: Repertoire) => void
  deleteRep: (id: string) => void
  saveLine: (repId: string, line: Line) => void
  deleteLine: (repId: string, lineId: string) => void
  recordResult: (lineId: string, mistakes: number) => LineStats
  resetStats: () => void
  updateSettings: (s: Partial<Settings>) => void
  replaceAll: (d: AppData) => void
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(load)
  const dataRef = useRef(data)
  dataRef.current = data

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(data))
  }, [data])

  // Keep several tabs in step.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY && e.newValue) setData(JSON.parse(e.newValue))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const mapReps = useCallback(
    (fn: (reps: Repertoire[]) => Repertoire[]) => setData((d) => ({ ...d, repertoires: fn(d.repertoires) })),
    [],
  )

  const recordResult = useCallback((lineId: string, mistakes: number) => {
    const next = review(dataRef.current.stats[lineId], mistakes)
    setData((d) => ({ ...d, stats: { ...d.stats, [lineId]: next } }))
    return next
  }, [])

  const store = useMemo<Store>(
    () => ({
      data,
      getRep: (id) => data.repertoires.find((r) => r.id === id),
      saveRep: (rep) =>
        mapReps((reps) => (reps.some((r) => r.id === rep.id) ? reps.map((r) => (r.id === rep.id ? rep : r)) : [...reps, rep])),
      deleteRep: (id) => mapReps((reps) => reps.filter((r) => r.id !== id)),
      saveLine: (repId, line) =>
        mapReps((reps) =>
          reps.map((r) =>
            r.id !== repId
              ? r
              : {
                  ...r,
                  lines: r.lines.some((l) => l.id === line.id)
                    ? r.lines.map((l) => (l.id === line.id ? line : l))
                    : [...r.lines, line],
                },
          ),
        ),
      deleteLine: (repId, lineId) =>
        mapReps((reps) => reps.map((r) => (r.id === repId ? { ...r, lines: r.lines.filter((l) => l.id !== lineId) } : r))),
      recordResult,
      resetStats: () => setData((d) => ({ ...d, stats: {} })),
      updateSettings: (s) => setData((d) => ({ ...d, settings: { ...d.settings, ...s } })),
      replaceAll: (d) => setData(d),
    }),
    [data, mapReps, recordResult],
  )

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

export function useStore(): Store {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore outside StoreProvider')
  return s
}
