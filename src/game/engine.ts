import { PLOTS, ROW_SIZES } from './data.ts'
import { lineage } from './lineage.ts'
import type { CampaignId, HarvestResult, Hazard, RelicId, Step, TraitId } from './types.ts'

export function rowOf(p: number) {
  return p < 3 ? 0 : p < 7 ? 1 : 2
}
export function colOf(p: number) {
  return p - (p < 3 ? 0 : p < 7 ? 3 : 7)
}
const at = (row: number, col: number) =>
  row < 0 || row > 2 || col < 0 || col >= ROW_SIZES[row] ? -1 : [0, 3, 7][row] + col

/** Terraces are 3, 4 and 5 wide and staggered, so a plot touches up to six others. */
export const NEIGHBOURS: number[][] = Array.from({ length: PLOTS }, (_, p) => {
  const r = rowOf(p)
  const c = colOf(p)
  return [at(r, c - 1), at(r, c + 1), at(r - 1, c - 1), at(r - 1, c), at(r + 1, c), at(r + 1, c + 1)].filter((n) => n >= 0)
})

/** The harvest climbs: Valley first, summit last. */
export const HARVEST_ORDER = [7, 8, 9, 10, 11, 3, 4, 5, 6, 0, 1, 2]

export interface HarvestContext {
  board: (string | null)[]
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
  const touching = (t: TraitId) => NEIGHBOURS[p].some((n) => ctx.board[n] && lineage(ctx.board[n]!).traits.includes(t))
  const mimics = traits.includes('mimic')
  if (rowOf(p) === 0 && !ctx.relics.includes('blanket')) {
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
  const planted = HARVEST_ORDER.filter((p) => ctx.board[p])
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
    if (ctx.campaign === 'beige') own.delete('neon')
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
    const heirloom = l.gen === 0
    const near = NEIGHBOURS[p].filter(isLiving)
    const different = near.filter((n) => ctx.board[n] !== l.id)
    const same = near.filter((n) => ctx.board[n] === l.id)
    head = true
    if (again) push({ plot: p, kind: 'again', amt: 0, label: again, relic })

    addYield(p, l.yield * (row === 2 ? 2 : 1), row === 2 ? 'Valley Floor, doubled' : l.name)
    const midlike = row === 1 || has('altimeter')
    const flavour = Math.round(l.flavor * (midlike ? 2 : 1) * (heirloom ? 1 - dullness(ctx.share) : 1))
    addFlavor(p, flavour, midlike ? 'Mid-Slope, doubled' : l.name)

    let links = different.length
    if (ctx.campaign === 'uniform') links = Math.min(1, links)
    const usable = different.slice(0, links)
    if (links) addFlavor(p, links * (has('bees') ? 2 : 1), 'Cross-pollination', { links: usable, relic: has('bees') ? 'bees' : undefined })
    if (has('permit') && same.length) addFlavor(p, same.length * 5, 'Monoculture Permit', { links: same, relic: 'permit' })

    if (traits.has('yield') && near.length) addYield(p, near.length * 10, 'High Yield', { links: near, trait: 'yield' })
    if (traits.has('blight') && row === 2) addYield(p, 15, 'Blight-Immune', { trait: 'blight' })
    if (traits.has('floral') && links) addFlavor(p, links * 2, 'Floozy', { links: usable, trait: 'floral' })
    if (traits.has('neon') && links) addFlavor(p, links * 3, 'Neon Flesh', { links: usable, trait: 'neon' })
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
      } else multiply(p, 1.5, 'Freeze Line')
    }
    if (row === 1 && has('glacial')) multiply(p, 1.2, 'Glacial Runoff', { relic: 'glacial' })
    if (fates[p] === 'blightboost') multiply(p, 1.5, 'Expired Vaccine', { relic: 'vaccine' })
    if (traits.has('neon') && has('neonsign')) multiply(p, 1.25, 'Stolen Neon Sign', { relic: 'neonsign' })
    if (traits.has('ancestral')) multiply(p, 1 + varieties * 0.1, 'Ancestral', { trait: 'ancestral' })
    if (traits.has('stampede')) {
      multiply(p, 2, 'Stampede', { trait: 'stampede' })
      const right = p + 1
      if (NEIGHBOURS[p].includes(right) && rowOf(right) === row && isLiving(right) && ctx.board[right] !== 'yam') trampled.add(right)
    }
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
    count++
    if (rowOf(p) === 2 && has('llama') && ++valley % 2 === 0) {
      cash++
      push({ plot: p, kind: 'cash', amt: 1, label: 'Tax-Exempt Llama', relic: 'llama' })
    }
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

  return { steps, yield: Y, flavor: F, score: Math.round(Y * F), cash, chuno, deaths, survivors, perPlot }
}
