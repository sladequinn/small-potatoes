import { freshHabits, retaliate } from './chip.ts'
import { FARMS, FIRST_HAND, PLOTS, RELICS, SEASONS, SOILS, STARTING_BAG, VARIETIES } from './data.ts'
import { geometry, harvest, plotsIn, type HarvestContext } from './engine.ts'
import { answers, CLAIM_IDS, EVIDENCE_IDS } from './evidence.ts'
import { crossbreed, lineage, register } from './lineage.ts'
import { stepRng } from './rng.ts'
import type { EvidenceId, FarmId, HarvestResult, Hazard, Lineage, RelicId, Run, SoilId } from './types.ts'

export const MAX_RELICS = 5
export const HAND_SIZE = 7
export const HARVESTS = 3
export const COMPOSTS = 4
export const YAM_GROWTH = 3
export const YAM_COVER = 3
export const HEAT_LIMIT = 3
/** The crate turns up in the interlude after this season. */
export const CRATE_SEASON = 4
export const EVIDENCE_PRICE = 5

const QUOTAS = [55000, 100000, 170000, 320000, 640000, 1200000, 2300000, 4500000]

export function rand(run: Run) {
  const [v, n] = stepRng(run.rng)
  run.rng = n
  return v
}
const int = (run: Run, n: number) => Math.floor(rand(run) * n)
function shuffle<T>(run: Run, a: T[]) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = int(run, i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function quotaFor(run: Run, season = run.season) {
  let q = season <= QUOTAS.length ? QUOTAS[season - 1] : QUOTAS[7] * Math.pow(2.6, season - 8) * (1 + (season - 8) * 0.25)
  if (run.campaign === 'fries' && season === run.season) q *= 1.2
  if (run.relics.includes('quota')) q *= 0.85
  q *= FARMS[run.farm].quota
  const mag = Math.pow(10, Math.max(1, Math.floor(Math.log10(q)) - 1))
  return Math.round(q / mag) * mag
}

export function newRun(seed: number, farm: FarmId = 'terraces', heirloom: Lineage | null = null): Run {
  const f = FARMS[farm]
  const run: Run = {
    v: 2, farm, soils: Array(PLOTS).fill(null), banned: null, fax: '', habits: freshHabits(), evidence: [], claims: [], combosSeen: [], heirloom: heirloom?.id ?? null, rng: seed | 0, season: 0, phase: 'campaign', quota: 0, score: 0, best: 0,
    harvestsLeft: HARVESTS, compostsLeft: COMPOSTS, cash: f.cash, chuno: f.chuno, share: f.share, heat: 0,
    seeds: {}, nextUid: 1, draw: [], hand: [], discard: [], board: Array(PLOTS).fill(null),
    hazards: Array(PLOTS).fill(null), tape: [], relics: [], counters: { composted: 0, deaths: 0 },
    campaign: 'none', usedCampaigns: [], tasting: false, hybrids: {}, extinct: [], discoveredThisRun: [],
    market: null, payout: null, yam: { status: 'none', uid: 0, growth: 0, offered: 0 },
    lastHarvest: 0, lossReason: null, won: false, survived: false, tutorial: 0, harvestCount: 0,
  }
  for (const l of [...STARTING_BAG, ...f.extra]) addSeed(run, l)
  if (heirloom) {
    register(heirloom)
    run.hybrids[heirloom.id] = heirloom
    addSeed(run, heirloom.id)
  }
  run.claims = shuffle(run, [...CLAIM_IDS]).slice(0, 3)
  startSeason(run)
  return run
}

/** Farms saved before Chip took an interest are missing his paperwork. */
export function migrate(run: Run): Run {
  if ((run as { v: number }).v === 1) {
    Object.assign(run, { v: 2, farm: 'terraces', soils: Array(PLOTS).fill(null), banned: run.campaign === 'beige' ? 'neon' : null, fax: '', habits: freshHabits(), evidence: [], claims: [], combosSeen: [], heirloom: null })
    run.claims = shuffle(run, [...CLAIM_IDS]).slice(0, 3)
    if (run.market) run.market.tip = null
    if (run.yam.growth > 0) run.evidence.push('flower')
  }
  return run
}

export function give(run: Run, id: EvidenceId) {
  if (run.evidence.includes(id)) return false
  run.evidence.push(id)
  return true
}

export function addSeed(run: Run, lin: string) {
  const uid = run.nextUid++
  run.seeds[uid] = lin
  run.discard.push(uid)
  return uid
}

export const linOf = (run: Run, uid: number) => lineage(run.seeds[uid])

export function livingCount(run: Run, lin: string) {
  return Object.values(run.seeds).filter((l) => l === lin).length
}
export function livingLineages(run: Run) {
  return new Set(Object.values(run.seeds).filter((l) => l !== 'yam')).size
}

/** Set up the next season. Market share rises, a campaign lands, and heat may bring an inspector. */
export function startSeason(run: Run) {
  run.season++
  run.score = 0
  run.harvestsLeft = HARVESTS
  run.compostsLeft = COMPOSTS
  run.tape = []
  run.payout = null
  run.market = null
  run.campaign = 'none'
  run.banned = null
  run.fax = ''
  if (run.season > 1 && !run.won) {
    const move = retaliate(run, () => rand(run))
    run.campaign = move.id
    run.banned = move.banned
    run.fax = move.fax
    run.usedCampaigns.push(move.id)
  }
  run.habits = freshHabits()
  if (!run.won && run.season > 1) run.share = Math.min(100, run.share + 7 + Math.floor(run.season / 2) + (run.campaign === 'coupon' ? 8 : 0))
  if (run.campaign === 'rebrand') run.compostsLeft = 0
  run.quota = quotaFor(run)
  // A sweet potato stays in the ground between harvests and seasons.
  run.draw = []
  run.discard = []
  run.hand = []
  const grounded = run.board.findIndex((u) => u !== null && run.seeds[u] === 'yam')
  const yamUid = grounded >= 0 ? run.board[grounded] : null
  run.board = Array(PLOTS).fill(null)
  if (grounded >= 0) run.board[grounded] = yamUid
  if (run.campaign === 'roads') {
    // Never pave the plots hiding a planted sweet potato: that would be a loss with no play in it.
    const spare = plotsIn(run.farm, 1).filter((p) => grounded < 0 || !geometry(run.farm).near[grounded].includes(p))
    run.tape.push(...shuffle(run, spare).slice(0, 2))
  }
  run.soils = Array(PLOTS).fill(null)
  if (run.season > 1) {
    const kinds = shuffle(run, Object.keys(SOILS) as SoilId[])
    const spots = shuffle(run, Array.from({ length: PLOTS }, (_, p) => p).filter((p) => !run.tape.includes(p) && run.board[p] === null))
    for (let i = 0; i < (run.season >= 5 ? 3 : 2); i++) run.soils[spots[i]] = kinds[i]
  }
  run.draw = shuffle(run, Object.keys(run.seeds).map(Number).filter((u) => run.seeds[u] !== 'yam'))
  if (run.share >= 100 && !run.won) {
    run.phase = 'gameover'
    run.lossReason = 'share'
    return
  }
  run.phase = 'campaign'
}

export function afterCampaign(run: Run) {
  run.phase = run.heat >= HEAT_LIMIT && !run.won ? 'inspector' : 'field'
  if (run.phase === 'field') deal(run)
}

export type InspectorChoice = 'papers' | 'alpaca' | 'comply'
export function resolveInspector(run: Run, c: InspectorChoice): string {
  run.heat = 0
  const tapeValley = (n: number) => {
    const free = shuffle(run, plotsIn(run.farm, 2).filter((p) => run.board[p] === null))
    run.tape.push(...free.slice(0, n))
  }
  if (c === 'papers') {
    run.cash -= 4
    return 'He reads the forged papers twice, compliments the crayon, and leaves. Nothing is taped off.'
  }
  if (c === 'alpaca') {
    if (rand(run) < 0.55) return 'He lifts the poncho. The alpaca maintains eye contact. He leaves, changed. Nothing is taped off.'
    tapeValley(2)
    return 'The alpaca sneezed. He found everything. Two Valley plots are taped off this season.'
  }
  tapeValley(1)
  return 'You nod through a forty-minute slideshow. One Valley plot is taped off this season.'
}

export function deal(run: Run) {
  run.phase = 'field'
  const size = HAND_SIZE - (run.campaign === 'club' ? 1 : 0)
  if (run.season === 1 && run.harvestCount === 0) {
    const wanted = run.heirloom ? [run.heirloom, ...FIRST_HAND.filter((x) => x !== 'canchan')] : FIRST_HAND
    for (const want of wanted) {
      const i = run.draw.findIndex((u) => run.seeds[u] === want)
      if (i >= 0) run.hand.push(...run.draw.splice(i, 1))
    }
  }
  while (run.hand.filter((u) => run.seeds[u] !== 'yam').length < size) {
    const u = drawOne(run)
    if (u === null) break
    run.hand.push(u)
  }
  if (run.yam.status === 'bag' && !run.hand.includes(run.yam.uid)) run.hand.push(run.yam.uid)

  run.hazards = Array(PLOTS).fill(null) as Hazard[]
  for (const p of run.tape) run.hazards[p] = 'tape'
  const n = run.season === 1 || !FARMS[run.farm].blight ? 0 : run.campaign === 'duster' ? 3 : run.season >= 5 ? 2 : 1
  const spots = shuffle(run, plotsIn(run.farm, 2).filter((p) => run.hazards[p] === null && run.board[p] === null && !run.soils[p]))
  for (const p of spots.slice(0, n)) run.hazards[p] = 'blight'
}

function drawOne(run: Run): number | null {
  if (!run.draw.length) {
    run.draw = shuffle(run, run.discard)
    run.discard = []
  }
  return run.draw.pop() ?? null
}

export function canPlant(run: Run, uid: number, p: number) {
  if (run.hazards[p] === 'tape') return false
  if (run.board[p] !== null && run.seeds[run.board[p]!] === 'yam') return false
  if (run.seeds[uid] === 'yam') return geometry(run.farm).row[p] === 2
  return true
}

export function plant(run: Run, uid: number, p: number) {
  if (!canPlant(run, uid, p)) return false
  const from = run.board.indexOf(uid)
  const there = run.board[p]
  if (from >= 0) {
    if (there !== null && !canPlant(run, there, from)) return false
    run.board[from] = there
  } else {
    run.hand.splice(run.hand.indexOf(uid), 1)
    if (there !== null) run.hand.push(there)
  }
  run.board[p] = uid
  return true
}

export function unplant(run: Run, p: number) {
  const u = run.board[p]
  if (u === null || (run.seeds[u] === 'yam' && run.yam.status === 'ground')) return false
  run.board[p] = null
  run.hand.push(u)
  return true
}

export function compost(run: Run, uid: number) {
  if (run.compostsLeft <= 0 || run.seeds[uid] === 'yam') return null
  const i = run.hand.indexOf(uid)
  if (i < 0) return null
  run.compostsLeft--
  run.counters.composted++
  run.habits.composts++
  const next = drawOne(run)
  run.discard.push(uid)
  if (next === null) run.hand.splice(i, 1)
  else run.hand[i] = next
  return next
}

export function context(run: Run, board: (number | null)[] = run.board): HarvestContext {
  return {
    farm: run.farm, soils: run.soils, banned: run.banned,
    board: board.map((u) => (u === null ? null : run.seeds[u])),
    hazards: run.hazards, relics: run.relics, campaign: run.campaign, share: run.share,
    tasting: run.tasting, chuno: run.chuno, composted: run.counters.composted,
    deaths: run.counters.deaths, livingLineages: livingLineages(run),
  }
}

export const forecast = (run: Run, board?: (number | null)[]) => harvest(context(run, board))

/** What the board would be worth with `uid` in plot `p`. */
export function tryPlant(run: Run, uid: number, p: number): HarvestResult | null {
  if (!canPlant(run, uid, p)) return null
  const b = [...run.board]
  const from = b.indexOf(uid)
  if (from >= 0) b[from] = b[p]
  b[p] = uid
  return forecast(run, b)
}

export function yamCover(run: Run, board = run.board) {
  const p = board.findIndex((u) => u !== null && run.seeds[u] === 'yam')
  if (p < 0) return 0
  const ctx = context(run, board)
  const dead = new Set(harvest(ctx).deaths.map((d) => d.plot))
  return geometry(run.farm).near[p].filter((n) => board[n] !== null && !dead.has(n)).length
}

export interface Aftermath {
  extinct: string[]
  hybrid: { lin: Lineage; isNew: boolean; plots: [number, number] } | null
  yam: 'grew' | 'proof' | 'confiscated' | null
  evidence: EvidenceId[]
  cleared: boolean
  failed: boolean
}

/** Apply a harvest: score, casualties, hybrids and the sweet potato. */
export function commitHarvest(run: Run, r: HarvestResult): Aftermath {
  const out: Aftermath = { extinct: [], hybrid: null, yam: null, evidence: [], cleared: false, failed: false }
  const cover = yamCover(run)
  run.harvestCount++
  run.harvestsLeft--
  run.score += r.score
  run.lastHarvest = r.score
  run.best = Math.max(run.best, r.score)
  run.cash += r.cash
  run.chuno += r.chuno

  for (const p of r.survivors) {
    const lin = linOf(run, run.board[p]!)
    run.habits.rows[geometry(run.farm).row[p] as 0 | 1 | 2]++
    for (const t of lin.traits) run.habits.traits[t] = (run.habits.traits[t] ?? 0) + 1
    run.habits.links += geometry(run.farm).near[p].filter((n) => n > p && r.survivors.includes(n) && linOf(run, run.board[n]!).id !== lin.id).length
  }
  for (const c of r.combos) if (!run.combosSeen.includes(c)) run.combosSeen.push(c)

  out.hybrid = breed(run, r)
  if (out.hybrid) run.habits.hybrids++
  if (run.discoveredThisRun.length >= 3 && give(run, 'botanist')) out.evidence.push('botanist')

  for (const d of r.deaths) {
    const uid = run.board[d.plot]!
    const lin = run.seeds[uid]
    run.counters.deaths++
    run.board[d.plot] = null
    if (run.relics.includes('vault')) {
      run.discard.push(uid)
      continue
    }
    delete run.seeds[uid]
    if (!livingCount(run, lin)) {
      run.extinct.push(lin)
      run.share = Math.min(99, run.share + 3)
      out.extinct.push(lin)
    }
  }
  for (let p = 0; p < PLOTS; p++) {
    const u = run.board[p]
    if (u === null) continue
    if (run.seeds[u] === 'yam') {
      if (cover >= YAM_COVER) {
        run.yam.status = 'ground'
        run.yam.growth++
        out.yam = 'grew'
        if (give(run, 'flower')) out.evidence.push('flower')
        if (run.yam.growth >= YAM_GROWTH) {
          run.yam.status = 'proof'
          out.yam = 'proof'
          run.board[p] = null
          delete run.seeds[u]
        }
      } else {
        run.yam.status = 'lost'
        out.yam = 'confiscated'
        run.board[p] = null
        delete run.seeds[u]
      }
    } else {
      run.discard.push(u)
      run.board[p] = null
    }
  }
  run.discard.push(...run.hand.filter((u) => run.seeds[u] !== 'yam'))
  run.hand = []
  if (out.hybrid) {
    run.hybrids[out.hybrid.lin.id] = out.hybrid.lin
    addSeed(run, out.hybrid.lin.id)
    run.extinct = run.extinct.filter((x) => x !== out.hybrid!.lin.id)
  }

  out.cleared = run.score >= run.quota
  const seedsLeft = Object.values(run.seeds).some((l) => l !== 'yam')
  if (!out.cleared && (run.harvestsLeft <= 0 || !seedsLeft)) {
    out.failed = true
    run.lossReason = seedsLeft ? 'quota' : 'seeds'
  }
  return out
}

function breed(run: Run, r: HarvestResult): Aftermath['hybrid'] {
  const alive = new Set(r.survivors)
  const pairs: { a: number; b: number; w: number }[] = []
  for (const p of alive) {
    for (const n of geometry(run.farm).near[p]) {
      if (n < p || !alive.has(n)) continue
      const la = linOf(run, run.board[p]!)
      const lb = linOf(run, run.board[n]!)
      if (la.id === lb.id) continue
      let w = 0.05
      for (const l of [la, lb]) if (l.traits.includes('floral')) w *= 2
      pairs.push({ a: p, b: n, w })
    }
  }
  if (!pairs.length) return null
  const miss = pairs.reduce((m, p) => m * (1 - p.w), 1)
  const guaranteed = run.harvestCount === 1
  if (!guaranteed && rand(run) < miss) return null
  let t = rand(run) * pairs.reduce((s, p) => s + p.w, 0)
  const hit = pairs.find((p) => (t -= p.w) <= 0) ?? pairs[0]
  const lin = crossbreed(run.seeds[run.board[hit.a]!], run.seeds[run.board[hit.b]!])
  register(lin)
  const isNew = !run.discoveredThisRun.includes(lin.id)
  if (isNew) run.discoveredThisRun.push(lin.id)
  return { lin, isNew, plots: [hit.a, hit.b] }
}

/** Settle up. Returns any evidence the season turned up. */
export function closeSeason(run: Run): EvidenceId[] {
  const interest = Math.min(5, Math.floor(run.cash / 5))
  const over = run.score / run.quota
  const shareDrop = run.won ? 0 : Math.min(run.share, over >= 5 ? 8 : over >= 2 ? 4 : 0)
  const base = 4 + Math.min(3, Math.floor(run.season / 2))
  const spare = run.harvestsLeft * 2
  run.payout = { base, spare, interest, shareDrop, total: base + spare + interest }
  run.cash += run.payout.total
  run.share -= shareDrop
  run.tasting = false
  run.habits.over = over
  run.phase = 'payout'
  const found: EvidenceId[] = []
  if (over >= 2 && give(run, 'fax')) found.push('fax')
  if (livingLineages(run) >= 9 && give(run, 'seedlist')) found.push('seedlist')
  return found
}

/** What comes after the payout slip: the crate, the Expo, the ending, or the market. */
export function afterPayout(run: Run) {
  if (run.yam.status === 'proof') run.phase = 'expoInvite'
  else if (run.season >= SEASONS && !run.survived && !run.won) {
    run.survived = true
    run.phase = 'ending'
  } else if (
    !run.won && run.season >= CRATE_SEASON &&
    ((run.yam.status === 'none' && run.season === CRATE_SEASON) || run.yam.status === 'lost')
  ) {
    run.yam.offered++
    run.phase = 'crate'
  } else openMarket(run)
}

export const cratePrice = (run: Run) => (run.yam.offered > 1 ? 6 : 0)

export function takeCrate(run: Run) {
  run.cash -= cratePrice(run)
  const uid = run.nextUid++
  run.seeds[uid] = 'yam'
  run.yam = { ...run.yam, status: 'bag', uid, growth: 0 }
}

export function openMarket(run: Run) {
  run.market = { relics: [], seeds: [], rerollCost: 2, billboardCost: 2, tasted: false, divided: 0, tip: null }
  const missing = EVIDENCE_IDS.filter((e) => e !== 'flower' && !run.evidence.includes(e))
  if (run.yam.offered && !run.won && missing.length) run.market.tip = missing[int(run, missing.length)]
  stock(run)
  run.phase = 'market'
}

function stock(run: Run) {
  const m = run.market!
  const pool = (Object.keys(RELICS) as RelicId[]).filter((r) => !run.relics.includes(r))
  const weight = (r: RelicId) => [0, 6, 4, run.season >= 3 ? 2.5 : 1][RELICS[r].tier]
  const picks: RelicId[] = []
  while (picks.length < 3 && pool.length) {
    let t = rand(run) * pool.reduce((s, r) => s + weight(r), 0)
    const i = Math.max(0, pool.findIndex((r) => (t -= weight(r)) <= 0))
    picks.push(...pool.splice(i, 1))
  }
  m.relics = picks
  const seeds = shuffle(run, VARIETIES.filter((v) => !run.extinct.includes(v.id)))
  const want = (v: Lineage) => (v.rarity === 'common' ? 0.45 : v.rarity === 'uncommon' ? 0.8 : 0.35)
  const chosen: Lineage[] = []
  for (const v of seeds) if (chosen.length < 3 && rand(run) < want(v)) chosen.push(v)
  for (const v of seeds) if (chosen.length < 3 && !chosen.includes(v)) chosen.push(v)
  m.seeds = chosen.map((v) =>
    v.rarity === 'common' ? { lin: v.id, count: 2, price: 2 } : v.rarity === 'uncommon' ? { lin: v.id, count: 1, price: 4 } : { lin: v.id, count: 1, price: 7 },
  )
}

export function reroll(run: Run) {
  const m = run.market!
  if (run.cash < m.rerollCost) return false
  run.cash -= m.rerollCost
  m.rerollCost++
  stock(run)
  return true
}

export function buyRelic(run: Run, i: number) {
  const id = run.market!.relics[i]
  if (!id || run.relics.length >= MAX_RELICS || run.cash < RELICS[id].price) return false
  run.cash -= RELICS[id].price
  run.relics.push(id)
  run.market!.relics[i] = null
  return true
}
export const sellValue = (id: RelicId) => Math.floor(RELICS[id].price / 2)
export function sellRelic(run: Run, id: RelicId) {
  run.relics = run.relics.filter((r) => r !== id)
  run.cash += sellValue(id)
}
export function moveRelic(run: Run, id: RelicId, dir: number) {
  const i = run.relics.indexOf(id)
  const j = i + dir
  if (j < 0 || j >= run.relics.length) return
  ;[run.relics[i], run.relics[j]] = [run.relics[j], run.relics[i]]
}

export function buySeeds(run: Run, i: number) {
  const s = run.market!.seeds[i]
  if (!s || run.cash < s.price) return null
  run.cash -= s.price
  for (let k = 0; k < s.count; k++) addSeed(run, s.lin)
  run.market!.seeds[i] = null
  return s.lin
}

export const billboardPrice = (run: Run, pay: 'chuno' | 'cash') =>
  Math.ceil(run.market!.billboardCost * (pay === 'cash' ? 2 : 1) * FARMS[run.farm].billboard)
export const BILLBOARD_SHARE = 12
export function tearBillboard(run: Run, pay: 'chuno' | 'cash') {
  const m = run.market!
  const cost = billboardPrice(run, pay)
  if (run[pay] < cost || run.share <= 0) return false
  run[pay] -= cost
  run.share = Math.max(0, run.share - BILLBOARD_SHARE)
  run.habits.billboards++
  run.heat++
  m.billboardCost++
  return true
}
export const TASTING = { cash: 6, chuno: 3 }
export function hostTasting(run: Run, pay: 'chuno' | 'cash') {
  if (run.market!.tasted || run[pay] < TASTING[pay]) return false
  run[pay] -= TASTING[pay]
  run.tasting = true
  run.market!.tasted = true
  run.heat++
  return true
}
export function forgePapers(run: Run) {
  if (run.cash < 3 || run.heat <= 0) return false
  run.cash -= 3
  run.heat = Math.max(0, run.heat - 2)
  return true
}
export function buyTip(run: Run) {
  const m = run.market!
  if (!m.tip || run.cash < EVIDENCE_PRICE) return null
  run.cash -= EVIDENCE_PRICE
  const id = m.tip
  m.tip = null
  give(run, id)
  return id
}
export const divideCost = (run: Run) => 3 + run.market!.divided * 2
export function divide(run: Run, lin: string) {
  if (run.cash < divideCost(run)) return false
  run.cash -= divideCost(run)
  run.market!.divided++
  addSeed(run, lin)
  return true
}
/** Eating a tuber thins the bag. The last one of a lineage can never be eaten. */
export function eat(run: Run, lin: string) {
  if (run.cash < 1 || livingCount(run, lin) < 2) return false
  const uid = Number(Object.keys(run.seeds).find((u) => run.seeds[Number(u)] === lin))
  run.cash -= 1
  delete run.seeds[uid]
  run.discard = run.discard.filter((u) => u !== uid)
  run.draw = run.draw.filter((u) => u !== uid)
  return true
}

/** The crop value printed in the Ledger, in dollars per kilo. */
export function marketValue(l: Lineage, share: number) {
  const v = l.yield * 0.04 + l.flavor * 0.55 + l.traits.length * 0.9 + l.gen * 1.5
  return v * (l.gen === 0 ? 1 - dull(share) : 1)
}
const dull = (s: number) => Math.max(0, Math.min(0.8, ((s - 20) / 80) * 0.8))

export function winExpo(run: Run) {
  run.won = true
  run.yam.status = 'exposed'
  run.share = 0
  run.phase = 'ending'
}
export function loseExpo(run: Run) {
  run.yam.status = 'lost'
  run.share = Math.min(95, run.share + 6)
  openMarket(run)
}
export const answerable = (run: Run) => run.claims.filter((c) => answers(c, run.evidence).length).length
