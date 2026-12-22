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
  theme: 'midnight',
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
      return migrate({ ...d, settings: { ...DEFAULT_SETTINGS, ...d.settings } })
    }
  } catch {
    /* fall through to a fresh start */
  }
  return { version: 1, repertoires: seedRepertoires(), stats: {}, settings: DEFAULT_SETTINGS, migrations: ALL_MIGRATIONS }
}

/** One-time upgrades, in order. Each runs once per browser (or backup) and is then recorded. */
const MIGRATIONS: [string, (d: AppData) => AppData][] = [
  ['chapters', addChapters],
  ['milner-barry-2', (d) => mergeDefaultRep(d, 'p4s3s3lojql', 'Advance French. Sacrifice the d4 pawn for rapid development.')],
]
const ALL_MIGRATIONS = MIGRATIONS.map(([id]) => id)

function migrate(d: AppData): AppData {
  for (const [id, run] of MIGRATIONS) {
    const done = d.migrations ?? []
    if (!done.includes(id)) d = { ...run(d), migrations: [...done, id] }
  }
  return d
}

const defaultRep = (id: string) => seedRepertoires().find((r) => r.id === id)

/**
 * Chapters were added after lines already existed in this browser, so copy each
 * line's chapter from the default library by line id.
 */
function addChapters(d: AppData): AppData {
  const chapterById = new Map<string, string>()
  for (const r of DEFAULT_LIBRARY.repertoires as Repertoire[])
    for (const l of r.lines) if (l.chapter) chapterById.set(l.id, l.chapter)
  return {
    ...d,
    repertoires: d.repertoires.map((r) => ({
      ...r,
      lines: r.lines.map((l) => (l.chapter || !chapterById.has(l.id) ? l : { ...l, chapter: chapterById.get(l.id) })),
    })),
  }
}

/**
 * Bring a starter repertoire that grew in a later version into a browser that
 * already has it, without touching the user's own changes: new lines are added,
 * a line is extended only if the user's copy is an unedited start of it, and the
 * description is replaced only if it is still the old default.
 */
function mergeDefaultRep(d: AppData, repId: string, oldDescription: string): AppData {
  const def = defaultRep(repId)
  if (!def) return d
  const mine = d.repertoires.find((r) => r.id === repId) ?? d.repertoires.find((r) => r.name === def.name)
  if (!mine) return { ...d, repertoires: [...d.repertoires, def] }
  const isStartOf = (a: string[], b: string[]) => a.length <= b.length && a.every((m, i) => m === b[i])
  const lines = mine.lines.map((l) => {
    const dl = def.lines.find((x) => x.id === l.id)
    if (!dl || !isStartOf(l.moves, dl.moves) || (l.notes && l.notes !== dl.notes)) return l
    return { ...l, name: dl.name, moves: dl.moves, chapter: l.chapter ?? dl.chapter, notes: dl.notes }
  })
  const have = new Set(lines.flatMap((l) => [l.id, l.moves.join(' ')]))
  for (const dl of def.lines) if (!have.has(dl.id) && !have.has(dl.moves.join(' '))) lines.push(dl)
  const description = !mine.description || mine.description === oldDescription ? def.description : mine.description
  return { ...d, repertoires: d.repertoires.map((r) => (r === mine ? { ...r, description, lines } : r)) }
}

export function validateImport(raw: unknown): AppData {
  const d = raw as AppData
  if (!d || !Array.isArray(d.repertoires)) throw new Error('This file has no repertoires.')
  for (const r of d.repertoires) {
    if (!r.id || !r.name || !Array.isArray(r.lines)) throw new Error('A repertoire in this file is malformed.')
    for (const l of r.lines) parseMoveText(l.moves.join(' ')) // throws on illegal lines
  }
  // Older backups get the same one-time upgrades.
  return migrate({ version: 1, repertoires: d.repertoires, stats: d.stats ?? {}, settings: { ...DEFAULT_SETTINGS, ...d.settings }, migrations: d.migrations })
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
