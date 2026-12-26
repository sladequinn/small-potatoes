import { audio } from '../audio/audio.ts'
import * as R from '../game/run.ts'
import { reaction } from '../game/chip.ts'
import { COMBOS } from '../game/data.ts'
import type { EvidenceId, FarmId, HarvestResult, Run, Step } from '../game/types.ts'
import { C } from '../render/ink.ts'
import { bump, fmtF, money, note, noteBag, noteHarvest, S, save, savedRun, type Topic } from './store.ts'

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
let hurry = 1
/** Tapping during a harvest speeds the rest of it up. */
export function hurryUp() {
  if (S.busy) hurry = 0.3
}

/** A tap you can feel, on phones that allow it. */
function buzz(ms: number) {
  if (!S.settings.calm) navigator.vibrate?.(ms)
}

function mood() {
  const p = S.run?.phase
  audio.setMood(S.screen === 'title' ? 'title' : p === 'market' || p === 'crate' ? 'market' : p === 'campaign' || p === 'inspector' || p === 'gameover' ? 'yam' : p === 'expo' ? 'market' : p === 'ending' ? 'victory' : 'field')
}

/** What this player is looking at for the first time, most pressing first. */
function lesson(run: Run): Topic | null {
  const market = run.phase === 'market'
  const field = run.phase === 'field' && run.harvestCount > 0
  const due: [Topic, boolean][] = [
    ['heat', market && run.heat > 0],
    ['chuno', (field || market) && run.chuno > 0],
    ['seeds', market],
    ['case', market && run.yam.offered > 0 && !run.won],
    ['share', market && run.season > 1],
    ['soil', field && run.soils.some(Boolean)],
    ['combos', field && run.combosSeen.length > 0],
  ]
  return due.find(([t, now]) => now && !S.ledger.seen.includes(t))?.[0] ?? null
}
const moment = (run: Run) => `${run.season}:${run.phase}:${run.harvestCount}`
/** Explain one new thing at a time, at the moment it first matters. */
function teach() {
  const run = S.run
  if (!run || S.screen !== 'run' || S.busy || S.info || S.reveals.length) return
  const topic = lesson(run)
  const now = moment(run)
  if (!topic || (S.taught === now && topic !== 'heat')) return
  S.taught = now
  S.ledger.seen.push(topic)
  S.info = { topic, first: true }
  audio.paper()
}
export function explain(topic: Topic) {
  if (S.busy) return hurryUp()
  audio.wake()
  audio.paper()
  if (!S.ledger.seen.includes(topic)) S.ledger.seen.push(topic)
  S.info = { topic, first: false }
  bump()
}
export function closeInfo() {
  audio.click()
  S.info = null
  settle()
}

function settle() {
  teach()
  mood()
  save()
  bump()
}

/** The first farm is always the classic one. After that, there is a choice. */
export function newFarm() {
  audio.wake()
  if (!S.ledger.runs) return startRun()
  audio.paper()
  S.pickingFarm = true
  bump()
}
export function startRun(farm: FarmId = 'terraces') {
  audio.wake()
  audio.stamp(0.7)
  S.run = R.newRun((Date.now() ^ (Math.random() * 2 ** 31)) | 0, farm, S.ledger.heirloom?.lin ?? null)
  S.pickingFarm = false
  S.taught = ''
  S.ledger.runs++
  if (S.ledger.heirloom) S.ledger.heirloom.farms++
  noteBag(S.run)
  R.afterCampaign(S.run)
  S.screen = 'run'
  S.sel = null
  S.hover = -1
  S.disp = null
  S.reveals = []
  S.busy = false
  settle()
}
export function resumeRun() {
  audio.wake()
  audio.stamp(0.5)
  S.run = savedRun()
  if (!S.run) return startRun()
  S.screen = 'run'
  S.sel = null
  S.disp = null
  S.reveals = []
  S.afterReveals = null
  S.slam = null
  S.busy = false
  // The tab may have closed between a harvest and the next deal.
  const run = S.run
  if (run.phase === 'field' && !run.hand.length && !run.board.some((u) => u !== null && run.seeds[u] !== 'yam')) {
    if (run.score >= run.quota) R.closeSeason(run)
    else if (run.harvestsLeft <= 0) run.phase = 'gameover'
    else R.deal(run)
  }
  S.taught = moment(run)
  settle()
}
export function toTitle() {
  S.screen = 'title'
  S.menuOpen = false
  S.info = null
  S.pickingFarm = false
  S.busy = false
  S.disp = null
  S.sel = null
  S.reveals = []
  audio.click()
  settle()
}
export function abandon() {
  S.run = null
  save()
  toTitle()
}

export function select(uid: number | null) {
  if (S.busy) return
  audio.wake()
  S.sel = S.sel === uid ? null : uid
  S.hover = -1
  if (S.sel !== null) audio.pick(S.run!.hand.indexOf(uid!))
  if (S.run!.tutorial === 0 && S.sel !== null) S.run!.tutorial = 1
  bump()
}
export function setHover(p: number) {
  if (S.hover === p) return
  S.hover = p
  if (p >= 0 && !S.busy) audio.hover()
  bump()
}

export function plantAt(uid: number, p: number) {
  const run = S.run!
  if (S.busy) return
  const before = R.forecast(run).combos
  if (!R.plant(run, uid, p)) {
    audio.deny()
    S.stage?.shake(3)
    return
  }
  S.stage?.planted(p)
  S.stage?.shake(2.5)
  audio.thud()
  buzz(12)
  S.sel = null
  R.forecast(run).combos.filter((c) => !before.includes(c)).forEach((c, i) => {
    S.stage?.pop(p, `${COMBOS.find((x) => x.id === c)!.name.toUpperCase()}!`, 'note', 0.95)
    setTimeout(() => audio.chime(6 + i * 2, 0.5), 90 + i * 90)
  })
  if (run.tutorial < 2) run.tutorial = 2
  settle()
}
export function clickPlot(p: number) {
  const run = S.run!
  if (S.busy) return hurryUp()
  if (S.sel !== null) return plantAt(S.sel, p)
  // Touch has no hover, so a tap on open ground is how you ask what it is.
  S.hover = p
  const u = run.board[p]
  if (u !== null && R.unplant(run, p)) {
    audio.pull()
    S.sel = u
    settle()
  } else {
    if (u !== null || run.hazards[p] === 'tape') audio.deny()
    bump()
  }
}
export function compost(uid = S.sel) {
  const run = S.run!
  if (S.busy || uid === null) return
  const next = R.compost(run, uid)
  if (next === null) return audio.deny()
  audio.paper()
  S.sel = null
  settle()
}

const POP: Record<Step['kind'], (s: Step) => [string, 'yield' | 'flavor' | 'mult' | 'note' | 'bad' | 'chuno' | 'cash'] | null> = {
  yield: (s) => [`+${s.amt}`, 'yield'],
  flavor: (s) => [`+${fmtF(s.amt)}`, 'flavor'],
  mult: (s) => [`×${s.amt}`, 'mult'],
  death: (s) => [s.label.toUpperCase(), 'bad'],
  trample: () => ['TRAMPLED', 'bad'],
  again: () => ['AGAIN!', 'note'],
  chuno: () => ['+1 CHUÑO', 'chuno'],
  cash: (s) => [`+${money(s.amt)}`, 'cash'],
  combo: (s) => [`${s.label.toUpperCase()}!`, 'note'],
  yam: () => null,
}

async function play(r: HarvestResult, gone: () => boolean) {
  const st = S.stage!
  let chain = 0
  let n = 0
  S.disp = { y: 0, f: 1, total: null, beat: 0, chain: 0 }
  bump()
  await sleep(160)
  for (const s of r.steps) {
    if (gone()) break
    const power = Math.min(1, n / 34)
    const pop = POP[s.kind](s)
    if (s.head && s.kind !== 'death' && s.kind !== 'trample' && s.kind !== 'yam') {
      if (s.plot >= 0) st.strike(s.plot, 'hit', power)
      audio.chime(chain++, power)
      st.shake(1.2 + power * 4)
    }
    if (s.kind === 'mult') {
      audio.mult(chain, s.amt)
      st.shake(4 + power * 7)
      if (s.plot >= 0) {
        const [x, y] = st.center(s.plot)
        st.sparks(x, y - 20, 10 + Math.round(power * 16), 0.7 + power * 0.5)
      } else st.flash(0.35 + power * 0.3, [0.69, 0.15, 1])
    } else if (s.kind === 'death') {
      st.strike(s.plot, 'dead', power)
      if (s.cause === 'frost') audio.freeze()
      audio.death()
    } else if (s.kind === 'trample') {
      st.strike(s.plot, 'flat', power)
      audio.thud()
    } else if (s.kind === 'combo') {
      audio.chime(chain + 2, power)
      if (!S.ledger.combos.includes(s.combo!)) S.ledger.combos.push(s.combo!)
    } else if (s.kind === 'cash') audio.cash()
    else if (s.kind === 'chuno') audio.freeze()
    else if (!s.head) audio.tickYield()
    if (s.links) st.beam(s.plot, s.links, s.trait === 'neon' ? C.purple : s.kind === 'yield' ? C.ochre2 : C.red)
    if (pop) st.pop(s.plot, pop[0], pop[1], 1 + power * 0.45 + (s.kind === 'mult' ? 0.25 : 0))
    st.heatTarget = Math.min(1, Math.max(0, (Math.log10(Math.max(1, s.yieldAfter * s.flavorAfter)) - 3.7) / 2.6))
    S.disp = { y: s.yieldAfter, f: s.flavorAfter, total: null, beat: ++n, chain }
    S.relicPing = s.relic ?? null
    bump()
    const base = s.kind === 'mult' || s.kind === 'death' || s.kind === 'combo' ? 300 : s.head ? 215 : 150
    await sleep(Math.max(34, base * Math.max(0.26, 1 - n * 0.019) * hurry))
  }
  S.relicPing = null
}

export async function harvest() {
  const run = S.run
  const st = S.stage
  if (!run || !st || S.busy || run.phase !== 'field') return
  if (!run.board.some((u) => u !== null && run.seeds[u] !== 'yam')) {
    audio.deny()
    return
  }
  S.sel = null
  hurry = 1
  const r = R.forecast(run)
  bump()
  S.busy = true
  st.view.links = false
  // Quitting mid-harvest drops it uncommitted; the save still holds the planted terraces.
  const gone = () => S.run !== run || S.screen !== 'run'
  await play(r, gone)
  await sleep(200 * hurry)
  if (gone()) return

  const single = r.score / run.quota
  const nuclear = single >= 1
  S.disp = { y: r.yield, f: r.flavor, total: r.score, beat: r.steps.length, chain: S.disp!.chain }
  bump()
  audio.stamp(Math.min(1, 0.4 + single))
  buzz(nuclear ? 90 : 35)
  st.shake(8 + Math.min(14, single * 12))
  if (nuclear) {
    audio.nuke()
    st.flash(1)
    st.negative(0.9)
    st.heatTarget = 1
    for (let i = 0; i < 3; i++) st.sparks(st.layout.cx + (i - 1) * st.layout.pw * 1.5, st.layout.plots[4].top, 90, 1.5)
  } else st.flash(0.3)
  const box = document.querySelector('[data-score]')?.getBoundingClientRect()
  st.haul(r.survivors, box ? box.x + box.width / 2 : 100, box ? box.y + box.height / 2 : 100)
  st.view.board = st.view.board.map((id) => (id === 'yam' ? id : null))
  await sleep(nuclear ? 1150 : 750)
  if (gone()) return

  noteHarvest(run, r)
  const out = R.commitHarvest(run, r)
  if (S.disp) S.disp.banked = true
  run.tutorial = Math.max(run.tutorial, 3)
  for (const id of out.extinct) {
    note(id).extinctions++
    const h = S.ledger.heirloom
    const mourned = h?.lin.id === id && run.heirloom === id ? h.farms : undefined
    if (mourned) S.ledger.heirloom = null
    S.reveals.push({ kind: 'extinct', id, heirloom: mourned })
  }
  if (out.hybrid) {
    const fresh = !S.ledger.entries[out.hybrid.lin.id]
    note(out.hybrid.lin.id)
    S.reveals.push({ kind: 'hybrid', lin: out.hybrid.lin, isNew: fresh, uid: run.nextUid - 1 })
  }
  if (out.yam) S.reveals.push({ kind: 'yam', what: out.yam })
  found(out.evidence)
  st.heatTarget = 0
  save()

  const next = async () => {
    if (out.cleared) {
      S.slam = { text: 'QUOTA MET', tone: nuclear ? 'gold' : 'red', n: Date.now() }
      audio.stamp(1)
      st.shake(13)
      bump()
      await sleep(1000)
      S.slam = null
      if (gone()) return
      found(R.closeSeason(run))
      record(run)
      audio.cash()
    } else if (out.failed) {
      run.phase = 'gameover'
      audio.fail()
      record(run)
    } else {
      R.deal(run)
      audio.paper()
    }
    S.busy = false
    S.disp = null
    settle()
  }
  if (S.reveals.length) {
    S.afterReveals = () => void next()
    announce()
    bump()
  } else await next()
}

function record(run: Run) {
  S.ledger.bestSeason = Math.max(S.ledger.bestSeason, run.season)
  S.ledger.farms[run.farm] = Math.max(S.ledger.farms[run.farm] ?? 0, run.season)
}
export function found(ids: EvidenceId[]) {
  for (const id of ids) S.reveals.push({ kind: 'evidence', id })
}
/** Will a living hybrid to whoever farms next. */
export function bequeath(id: string) {
  const l = S.run!.hybrids[id]
  const h = S.ledger.heirloom
  if (!l) return
  S.ledger.heirloom = { lin: l, farms: h?.lin.id === id ? h.farms : 0 }
  audio.stamp(0.5)
  save()
  bump()
}

function announce() {
  const r = S.reveals[0]
  if (!r) return
  if (r.kind === 'hybrid') audio.discover()
  else if (r.kind === 'extinct') audio.toll()
  else if (r.kind === 'yam' && r.what === 'confiscated') audio.jingle()
  else audio.discover()
}
export function closeReveal(sell = false) {
  const r = S.reveals.shift()
  const run = S.run!
  audio.click()
  if (r?.kind === 'hybrid' && sell) {
    delete run.seeds[r.uid]
    run.discard = run.discard.filter((u) => u !== r.uid)
    run.cash += 4
    audio.cash()
  }
  if (S.reveals.length) announce()
  else {
    const f = S.afterReveals
    S.afterReveals = null
    if (f) f()
    else settle()
  }
  save()
  bump()
}

/** Wrap a rule that may refuse, so every button either works or audibly says no. */
export function attempt(ok: unknown, sound: () => void = () => audio.cash()) {
  if (!ok) audio.deny()
  else sound()
  noteBag(S.run!)
  settle()
  return !!ok
}
/** Sabotage in the market: it works, Chip hears about it, and it may turn something up. */
export function sabotage(kind: 'billboard' | 'tasting', pay: 'chuno' | 'cash') {
  const run = S.run!
  const ok = kind === 'billboard' ? R.tearBillboard(run, pay) : R.hostTasting(run, pay)
  if (ok) {
    S.chipSays = reaction(run, kind)
    found((kind === 'billboard' ? (['label'] as const) : (['chef'] as const)).filter((e) => R.give(run, e)))
    if (kind === 'billboard') S.stage?.shake(9)
  }
  attempt(ok, () => (kind === 'billboard' ? audio.tear() : audio.discover()))
}
export function proceed(f: () => void, sound: () => void = () => audio.click()) {
  f()
  sound()
  noteBag(S.run!)
  settle()
}
export function nextSeason() {
  const run = S.run!
  S.chipSays = ''
  proceed(() => {
    R.startSeason(run)
    if (run.campaign === 'none' && run.phase === 'campaign') R.afterCampaign(run)
  }, () => (S.run!.phase === 'campaign' ? audio.jingle() : audio.stamp(0.4)))
}
