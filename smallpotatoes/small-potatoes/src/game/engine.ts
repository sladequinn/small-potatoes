import { COMBOS, FARMS, PLOTS } from './data.ts'
import { lineage } from './lineage.ts'
import type { CampaignId, ComboId, FarmId, HarvestResult, Hazard, RelicId, SoilId, Step, TraitId } from './types.ts'

interface Geometry { row: number[]; col: number[]; x: number[]; near: number[][]; order: number[] }

/** Terraces interlock like bricks: a plot touches its row mates and whatever overlaps it above and below. */
function survey(id: FarmId): Geometry {
  const { sizes, shift } = FARMS[id]
  const row = sizes.flatMap((n, r) => Array<number>(n).fill(r))
  const col = sizes.flatMap((n) => Array.from({ length: n }, (_, c) => c))
  const x = row.map((r, p) => col[p] - (sizes[r] - 1) / 2 + shift[r])
  const near = row.map((r, p) => {
    const touching = (dr: number, reach: number) => row.flatMap((r2, q) => (q !== p && r2 === r + dr && Math.abs(x[q] - x[p]) <= reach ? [q] : []))
    return [...touching(0, 1.01), ...touching(-1, 0.76), ...touching(1, 0.76)]
  })
  // The harvest climbs: Valley first, summit last.
  const order = [2, 1, 0].flatMap((r) => row.flatMap((r2, p) => (r2 === r ? [p] : [])))
  return { row, col, x, near, order }
}
const surveys = Object.fromEntries((Object.keys(FARMS) as FarmId[]).map((id) => [id, survey(id)])) as Record<FarmId, Geometry>
export const geometry = (farm: FarmId) => surveys[farm]
export const plotsIn = (farm: FarmId, row: number) => Array.from({ length: PLOTS }, (_, p) => p).filter((p) => surveys[farm].row[p] === row)

export interface HarvestContext {
  farm: FarmId
  board: (string | null)[]
  soils: (SoilId | null)[]
  banned: TraitId | null
  hazards: Hazard[]
  relics: RelicId[]
  campaign: CampaignId
  share: number
  tasting: boolean
  chuno: number
  composted: number
  deaths: number
  livingLineages: number
}

/** How much of an heirloom's Flavor the public can no longer taste. */
export function dullness(share: number) {
  return Math.max(0, Math.min(0.8, ((share - 20) / 80) * 0.8))
}

export type Fate = 'alive' | 'frost' | 'blight' | 'blightboost'

export function fateOf(ctx: HarvestContext, p: number): Fate {
  const id = ctx.board[p]
  if (!id) return 'alive'
  const traits = lineage(id).traits
  const { row, near } = geometry(ctx.farm)
  const touching = (t: TraitId) => near[p].some((n) => ctx.board[n] && lineage(ctx.board[n]!).traits.includes(t))
  const mimics = traits.includes('mimic')
  if (row[p] === 0 && !ctx.relics.includes('blanket')) {
    const hardy = traits.includes('frost') || traits.includes('freezedry') || touching('frost') || (mimics && touching('freezedry'))
    if (!hardy) return 'frost'
  }
  if (ctx.hazards[p] === 'blight' && id !== 'yam') {
    if (ctx.relics.includes('vaccine')) return 'blightboost'
    if (!traits.includes('blight') && !touching('blight')) return 'blight'
  }
  return 'alive'
}

const round1 = (n: number) => Math.round(n * 100) / 100

export function harvest(ctx: HarvestContext): HarvestResult {
  const farm = FARMS[ctx.farm]
  const { row: rows, near: NEIGHBOURS, order } = geometry(ctx.farm)
  const rowOf = (p: number) => rows[p]
  const has = (r: RelicId) => ctx.relics.includes(r)
  const steps: Step[] = []
  const deaths: HarvestResult['deaths'] = []
  const survivors: number[] = []
  const perPlot: Record<number, number> = {}
  let Y = 0
  let F = 1
  let cash = 0
  let chuno = 0
  let head = false

  const push = (s: Omit<Step, 'yieldAfter' | 'flavorAfter' | 'head'>) => {
    steps.push({ ...s, head, yieldAfter: Y, flavorAfter: F })
    head = false
  }
  const addYield = (plot: number, amt: number, label: string, x: Partial<Step> = {}) => {
    if (!amt) return
    Y += amt
    push({ plot, kind: 'yield', amt, label, ...x })
  }
  const addFlavor = (plot: number, amt: number, label: string, x: Partial<Step> = {}) => {
    if (!amt) return
    F = round1(F + amt)
    push({ plot, kind: 'flavor', amt, label, ...x })
  }
  const multiply = (plot: number, amt: number, label: string, x: Partial<Step> = {}) => {
    if (amt === 1) return
    F = round1(F * amt)
    push({ plot, kind: 'mult', amt: round1(amt), label, ...x })
    if (has('books')) addYield(plot, 30, 'Double-Entry Bookkeeping', { relic: 'books' })
  }

  const fates = ctx.board.map((_, p) => fateOf(ctx, p))
  const planted = order.filter((p) => ctx.board[p])
  const living = planted.filter((p) => fates[p] === 'alive' || fates[p] === 'blightboost')
  const isLiving = (p: number) => living.includes(p)
  const varieties = new Set(living.map((p) => ctx.board[p])).size

  const traitsAt = (p: number): Set<TraitId> => {
    const own = new Set(lineage(ctx.board[p]!).traits)
    if (own.has('mimic')) {
      for (const n of NEIGHBOURS[p]) {
        if (isLiving(n)) for (const t of lineage(ctx.board[n]!).traits) own.add(t)
      }
    }
    if (ctx.banned) own.delete(ctx.banned)
    return own
  }

  if (has('cards')) addFlavor(-1, ctx.livingLineages, 'Grandmother’s Index Cards', { relic: 'cards' })
  if (has('compost')) addYield(-1, ctx.composted * 8, 'Opinionated Compost', { relic: 'compost' })

  const trampled = new Set<number>()
  let count = 0
  let valley = 0
  let charango = 0
  const actual = living.filter((p) => ctx.board[p] !== 'yam')

  const trigger = (p: number, again: string | null, relic?: RelicId) => {
    const l = lineage(ctx.board[p]!)
    const row = rowOf(p)
    const traits = traitsAt(p)
    const dulled = l.gen === 0 || ctx.campaign === 'patent'
    const near = NEIGHBOURS[p].filter(isLiving)
    const different = near.filter((n) => ctx.board[n] !== l.id)
    const same = near.filter((n) => ctx.board[n] === l.id)
    head = true
    if (again) push({ plot: p, kind: 'again', amt: 0, label: again, relic })

    addYield(p, l.yield * (row === 2 ? farm.valley : 1), row === 2 ? 'Valley Floor' : l.name)
    const midlike = row === 1 || has('altimeter')
    const flavour = Math.round(l.flavor * (midlike ? 2 : 1) * (dulled ? 1 - dullness(ctx.share) : 1))
    addFlavor(p, flavour, midlike ? 'Mid-Slope, doubled' : l.name)

    let links = different.length
    if (ctx.campaign === 'uniform') links = Math.min(1, links)
    const usable = different.slice(0, links)
    if (links) addFlavor(p, links * (has('bees') ? 2 : 1) * (ctx.soils[p] === 'hive' ? 4 : 1), 'Cross-pollination', { links: usable, relic: has('bees') ? 'bees' : undefined })
    if (has('permit') && same.length) addFlavor(p, same.length * 5, 'Monoculture Permit', { links: same, relic: 'permit' })

    if (traits.has('yield') && near.length) addYield(p, near.length * 10, 'High Yield', { links: near, trait: 'yield' })
    if (traits.has('blight') && row === 2) addYield(p, 15, 'Blight-Immune', { trait: 'blight' })
    if (traits.has('floral') && links) addFlavor(p, links * 2, 'Floozy', { links: usable, trait: 'floral' })
    if (traits.has('neon') && links) addFlavor(p, links * 3, 'Neon Flesh', { links: usable, trait: 'neon' })
    const guano = NEIGHBOURS[p].filter((n) => ctx.soils[n] === 'guano').length
    if (guano) addYield(p, guano * 20, 'Guano Patch')
    if (has('manure')) {
      const empty = NEIGHBOURS[p].filter((n) => !ctx.board[n]).length
      addYield(p, empty * 12, 'Alpaca Manure', { relic: 'manure' })
    }
    if (has('charango')) addFlavor(p, ++charango, 'One-String Charango', { relic: 'charango' })
    if (traits.has('gourmet')) {
      const pay = row === 1 ? 2 : 1
      cash += pay
      push({ plot: p, kind: 'cash', amt: pay, label: 'Gourmet', trait: 'gourmet' })
    }

    if (row === 0) {
      if (traits.has('freezedry')) {
        multiply(p, 2, 'Freeze-dried', { trait: 'freezedry' })
        chuno++
        push({ plot: p, kind: 'chuno', amt: 1, label: 'Chuño', trait: 'freezedry' })
      } else multiply(p, farm.freeze, 'Freeze Line')
    }
    if (row === 1 && has('glacial')) multiply(p, 1.2, 'Glacial Runoff', { relic: 'glacial' })
    if (ctx.soils[p] === 'shrine' && new Set(different.map((n) => ctx.board[n])).size >= 3) multiply(p, 2, 'Old Shrine')
    if (fates[p] === 'blightboost') multiply(p, 1.5, 'Expired Vaccine', { relic: 'vaccine' })
    if (traits.has('neon') && has('neonsign')) multiply(p, 1.25, 'Stolen Neon Sign', { relic: 'neonsign' })
    if (traits.has('ancestral')) multiply(p, 1 + varieties * 0.1, 'Ancestral', { trait: 'ancestral' })
    if (traits.has('stampede')) {
      multiply(p, 2, 'Stampede', { trait: 'stampede' })
      const right = p + 1
      if (NEIGHBOURS[p].includes(right) && rowOf(right) === row && isLiving(right) && ctx.board[right] !== 'yam') trampled.add(right)
    }
  }

  const done: number[] = []
  const combos: ComboId[] = []
  /** Pairs close when their second half is harvested, so late, high plots cash them in. */
  const pairUp = (p: number) => {
    const mine = traitsAt(p)
    for (const c of COMBOS) {
      if (combos.includes(c.id)) continue
      const other = done.find((q) => NEIGHBOURS[p].includes(q) && c.pair.some((t, i) => mine.has(t) && traitsAt(q).has(c.pair[1 - i])))
      if (other === undefined) continue
      combos.push(c.id)
      push({ plot: p, kind: 'combo', amt: 0, label: c.name, combo: c.id, links: [other] })
      if (c.yield) addYield(p, c.yield, c.name)
      if (c.flavor) addFlavor(p, c.flavor, c.name)
      if (c.mult) multiply(p, c.mult, c.name)
      if (c.cash) {
        cash += c.cash
        push({ plot: p, kind: 'cash', amt: c.cash, label: c.name })
      }
    }
    done.push(p)
  }

  for (const p of planted) {
    const before = Y * F
    head = true
    const fate = fates[p]
    if (fate === 'frost' || fate === 'blight') {
      deaths.push({ plot: p, cause: fate })
      push({ plot: p, kind: 'death', amt: 0, label: fate === 'frost' ? 'Frozen' : 'Blighted', cause: fate })
      continue
    }
    if (ctx.board[p] === 'yam') {
      push({ plot: p, kind: 'yam', amt: 0, label: 'Still growing' })
      continue
    }
    survivors.push(p)
    if (trampled.has(p)) {
      push({ plot: p, kind: 'trample', amt: 0, label: 'Trampled' })
      continue
    }
    trigger(p, null)
    pairUp(p)
    count++
    if (rowOf(p) === 2 && has('llama') && ++valley % 2 === 0) {
      cash++
      push({ plot: p, kind: 'cash', amt: 1, label: 'Tax-Exempt Llama', relic: 'llama' })
    }
    if (ctx.soils[p] === 'spring') trigger(p, 'Warm Spring')
    if (traitsAt(p).has('twin')) trigger(p, 'Twin-Eyed')
    if (has('idol') && lineage(ctx.board[p]!).gen > 0) trigger(p, 'Many-Eyed Idol', 'idol')
    if (has('quipu') && count % 3 === 0) trigger(p, 'Quipu of Debts', 'quipu')
    if (has('chaski') && p === [...actual].reverse().find((q) => !trampled.has(q))) {
      trigger(p, 'Chaski Relay', 'chaski')
      trigger(p, 'Chaski Relay', 'chaski')
    }
    perPlot[p] = Math.round(Y * F - before)
  }

  if (count) {
    const end = (amt: number, label: string, relic?: RelicId) => {
      head = true
      multiply(-1, amt, label, { relic })
    }
    if (has('moonshine') && count <= 4) end(2.5, 'Moonshine Fertiliser', 'moonshine')
    if (has('salt')) end(1 + (ctx.chuno + chuno) * 0.1, 'Ancestral Salt', 'salt')
    if (has('bell')) end(1 + (ctx.deaths + deaths.length) * 0.25, 'Funeral Bell', 'bell')
    if (has('vinyl')) end(1 + (100 - ctx.share) / 100, 'Billboard Vinyl Poncho', 'vinyl')
    if (ctx.tasting) end(1.5, 'Midnight Tasting Menu')
  }

  return { steps, yield: Y, flavor: F, score: Math.round(Y * F), cash, chuno, deaths, survivors, perPlot, combos }
}
