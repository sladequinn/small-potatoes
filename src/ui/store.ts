import { useEffect, useState } from 'preact/hooks'
import { audio } from '../audio/audio.ts'
import { VARIETIES } from '../game/data.ts'
import { hasLineage, lineage, register } from '../game/lineage.ts'
import * as R from '../game/run.ts'
import type { HarvestResult, Lineage, Run } from '../game/types.ts'
import type { Stage, Tag } from '../render/stage.ts'

export interface LedgerEntry {
  lin?: Lineage
  harvested: number
  best: number
  extinctions: number
  firstSeason: number
}
export interface Ledger {
  entries: Record<string, LedgerEntry>
  runs: number
  justice: number
  bestHarvest: number
  bestSeason: number
}
export interface Settings { volume: number; music: boolean; calm: boolean }

export type Reveal =
  | { kind: 'hybrid'; lin: Lineage; isNew: boolean; uid: number }
  | { kind: 'extinct'; id: string }
  | { kind: 'yam'; what: 'grew' | 'proof' | 'confiscated' }
  | { kind: 'inspector'; text: string }

const KEY = { run: 'small-potatoes/run', ledger: 'small-potatoes/ledger', settings: 'small-potatoes/settings' }
function load<T>(k: string, fallback: T): T {
  try {
    const s = localStorage.getItem(k)
    return s ? { ...fallback, ...JSON.parse(s) } : fallback
  } catch {
    return fallback
  }
}
function store(k: string, v: unknown) {
  try {
    if (v === null) localStorage.removeItem(k)
    else localStorage.setItem(k, JSON.stringify(v))
  } catch {
    /* Private mode or full storage: the game still plays, it just won't be remembered. */
  }
}

const prefersCalm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

export const S = {
  screen: 'title' as 'title' | 'run',
  run: null as Run | null,
  stage: null as Stage | null,
  busy: false,
  sel: null as number | null,
  hover: -1,
  drag: null as { uid: number; x: number; y: number } | null,
  disp: null as { y: number; f: number; total: number | null; beat: number; chain: number; banked?: boolean } | null,
  relicPing: null as string | null,
  slam: null as { text: string; tone: 'red' | 'gold'; n: number } | null,
  reveals: [] as Reveal[],
  afterReveals: null as (() => void) | null,
  ledgerOpen: null as { tab: 'lineages' | 'traits' | 'relics'; id: string } | null,
  menuOpen: false,
  ledger: load<Ledger>(KEY.ledger, { entries: {}, runs: 0, justice: 0, bestHarvest: 0, bestSeason: 0 }),
  settings: load<Settings>(KEY.settings, { volume: 0.8, music: true, calm: prefersCalm }),
}

for (const e of Object.values(S.ledger.entries)) if (e.lin) register(e.lin)

const subs = new Set<() => void>()
export function useStore() {
  const [, set] = useState(0)
  useEffect(() => {
    const f = () => set((n) => n + 1)
    subs.add(f)
    return () => void subs.delete(f)
  }, [])
  return S
}
export function bump() {
  syncStage()
  subs.forEach((f) => f())
}

export function savedRun(): Run | null {
  const r = load<Run | { v: 0 }>(KEY.run, { v: 0 })
  if (r.v !== 1) return null
  for (const l of Object.values(r.hybrids)) register(l)
  return Object.values(r.seeds).every(hasLineage) ? r : null
}
export function save() {
  const r = S.run
  store(KEY.run, r && r.phase !== 'gameover' ? r : null)
  store(KEY.ledger, S.ledger)
}
export function setSettings(p: Partial<Settings>) {
  Object.assign(S.settings, p)
  audio.volume(S.settings.volume)
  audio.setMusic(S.settings.music)
  if (S.stage) S.stage.calm = S.settings.calm
  store(KEY.settings, S.settings)
  bump()
}

export function note(id: string): LedgerEntry {
  const l = lineage(id)
  return (S.ledger.entries[id] ??= {
    lin: l.gen > 0 ? l : undefined, harvested: 0, best: 0, extinctions: 0, firstSeason: S.run?.season ?? 1,
  })
}
export function noteBag(run: Run) {
  for (const id of new Set(Object.values(run.seeds))) note(id)
}
export function noteHarvest(run: Run, r: HarvestResult) {
  for (const [p, v] of Object.entries(r.perPlot)) {
    const e = note(run.seeds[run.board[Number(p)]!])
    e.harvested++
    e.best = Math.max(e.best, v)
  }
  S.ledger.bestHarvest = Math.max(S.ledger.bestHarvest, r.score)
}
export const discoveredCount = () => Object.keys(S.ledger.entries).filter((k) => k !== 'yam').length
export const catalogue = () => [
  ...VARIETIES.map((v) => v.id),
  ...Object.keys(S.ledger.entries).filter((k) => lineage(k).gen > 0).sort((a, b) => lineage(a).gen - lineage(b).gen),
  ...(S.ledger.entries.yam ? ['yam'] : []),
]

export function fmt(n: number): string {
  if (n < 1e7) return Math.round(n).toLocaleString('en-US')
  const u: [number, string][] = [[1e15, 'Q'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M']]
  for (const [d, s] of u) if (n >= d) return n / d >= 1e4 ? n.toExponential(2).replace('e+', 'e') : `${(n / d).toFixed(n / d < 100 ? 2 : 1)}${s}`
  return String(n)
}
export const fmtF = (n: number) => (n >= 1000 ? fmt(n) : String(Math.round(n * 10) / 10))

/** Push the current run and selection to the stage. During a harvest the director owns the board. */
export function syncStage() {
  const st = S.stage
  const run = S.run
  if (!st) return
  const v = st.view
  v.hover = S.hover
  if (!run || S.screen === 'title') return
  v.share = run.share
  v.exposed = run.won
  if (S.busy) {
    v.tags = Array(12).fill(null)
    v.selected = false
    return
  }
  const active = S.drag?.uid ?? S.sel
  const now = R.forecast(run)
  v.board = run.board.map((u) => (u === null ? null : run.seeds[u]))
  v.hazards = run.phase === 'field' ? run.hazards : Array(12).fill(null)
  v.doomed = Object.fromEntries(now.deaths.map((d) => [d.plot, d.cause]))
  v.selected = active !== null
  v.links = true
  const yamOnBoard = v.board.includes('yam')
  v.yam = yamOnBoard ? { growth: run.yam.growth, cover: R.yamCover(run) } : null
  v.tags = Array(12).fill(null)
  if (active !== null && run.seeds[active]) {
    const isYam = run.seeds[active] === 'yam'
    const last = R.livingCount(run, run.seeds[active]) === 1
    let best = -1
    let top = 0
    const tags: (Tag | null)[] = v.board.map((there, p) => {
      if (there && S.hover !== p) return null
      const r = R.tryPlant(run, active, p)
      if (!r) return isYam && !there ? { text: 'TOO COLD', tone: 'flat' } : null
      if (isYam) {
        const b = [...run.board]
        b[p] = active
        return { text: `COVER ${R.yamCover(run, b)}/3`, tone: 'good' }
      }
      if (r.deaths.some((d) => d.plot === p)) return { text: last && !run.relics.includes('vault') ? 'EXTINCT' : 'DIES', tone: 'bad' }
      const d = r.score - now.score
      if (!there && d > top) {
        top = d
        best = p
      }
      return { text: (d >= 0 ? '+' : '−') + fmt(Math.abs(d)), tone: d >= 0 ? 'good' : 'bad' }
    })
    if (best >= 0 && run.season === 1 && tags[best]) tags[best]!.tone = 'best'
    v.tags = tags
  }
}
