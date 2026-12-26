import { describe, expect, it } from 'vitest'
import { PLOTS } from '../src/game/data.ts'
import { FARM_IDS } from '../src/game/data.ts'
import { geometry, harvest, plotsIn, type HarvestContext } from '../src/game/engine.ts'
import { answers, CLAIMS, CLAIM_IDS, EVIDENCE_IDS } from '../src/game/evidence.ts'
import type { ClaimId, Run } from '../src/game/types.ts'
import { crossbreed, lineage } from '../src/game/lineage.ts'
import * as R from '../src/game/run.ts'

const ctx = (plants: Record<number, string>, x: Partial<HarvestContext> = {}): HarvestContext => ({
  farm: 'terraces', soils: Array(PLOTS).fill(null), banned: null,
  board: Array.from({ length: PLOTS }, (_, i) => plants[i] ?? null),
  hazards: Array(PLOTS).fill(null), relics: [], campaign: 'none', share: 0, tasting: false,
  chuno: 0, composted: 0, deaths: 0, livingLineages: 5, ...x,
})

describe('terraces', () => {
  it('has symmetric adjacency', () => {
    for (const f of FARM_IDS) {
      const { near } = geometry(f)
      near.forEach((ns, p) => ns.forEach((n) => expect(near[n]).toContain(p)))
    }
  })
  it('gives every farm twelve plots and somewhere to hide a sweet potato', () => {
    for (const f of FARM_IDS) {
      expect(geometry(f).order).toHaveLength(PLOTS)
      expect(plotsIn(f, 2).filter((p) => geometry(f).near[p].length >= R.YAM_COVER).length).toBeGreaterThan(1)
    }
  })
  it('keeps the classic brickwork on the first farm', () => {
    expect([...geometry('terraces').near[4]].sort((a, b) => a - b)).toEqual([0, 1, 3, 5, 8, 9])
  })
  it('doubles Yield in the valley and Flavor mid-slope', () => {
    expect(harvest(ctx({ 7: 'yungay' }))).toMatchObject({ yield: 52, flavor: 2 })
    expect(harvest(ctx({ 3: 'huayro' }))).toMatchObject({ yield: 16, flavor: 7 })
  })
  it('kills unprepared plants at the freeze line and spares hardy or sheltered ones', () => {
    expect(harvest(ctx({ 0: 'huayro' })).deaths).toEqual([{ plot: 0, cause: 'frost' }])
    expect(harvest(ctx({ 0: 'huayro', 1: 'ajanhuiri' })).deaths).toEqual([])
    expect(harvest(ctx({ 0: 'huayro' }, { relics: ['blanket'] })).deaths).toEqual([])
  })
  it('turns bitter tubers into chuño', () => {
    const r = harvest(ctx({ 0: 'ruki' }))
    expect(r.chuno).toBe(1)
    expect(r.flavor).toBe(4)
  })
})

describe('synergies', () => {
  it('cross-pollinates only between different varieties', () => {
    expect(harvest(ctx({ 7: 'canchan', 8: 'canchan' })).steps.some((s) => s.label === 'Cross-pollination')).toBe(false)
    expect(harvest(ctx({ 7: 'canchan', 8: 'yungay' })).steps.filter((s) => s.label === 'Cross-pollination')).toHaveLength(2)
  })
  it('telegraphed blight kills unless an immune plant is adjacent', () => {
    const hazards = Array(PLOTS).fill(null)
    hazards[8] = 'blight'
    expect(harvest(ctx({ 8: 'yungay' }, { hazards })).deaths).toHaveLength(1)
    expect(harvest(ctx({ 8: 'yungay', 7: 'canchan' }, { hazards })).deaths).toHaveLength(0)
  })
  it('stampede silences the plot to its right', () => {
    const r = harvest(ctx({ 7: 'cacho', 8: 'yungay' }))
    expect(r.steps.some((s) => s.kind === 'trample' && s.plot === 8)).toBe(true)
  })
  it('gossip copies its neighbours', () => {
    const r = harvest(ctx({ 4: 'waqachi', 5: 'pumamaki' }))
    expect(r.steps.filter((s) => s.kind === 'again')).toHaveLength(2)
  })
  it('pays a named pair once per harvest, however many copies touch', () => {
    const r = harvest(ctx({ 7: 'yungay', 8: 'canchan', 9: 'yungay', 10: 'canchan' }))
    expect(r.combos).toEqual(['crop'])
    expect(r.steps.filter((s) => s.kind === 'combo')).toHaveLength(1)
  })
  it('gives special plots their effects', () => {
    const soils = (p: number, id: string) => ({ soils: Array.from({ length: PLOTS }, (_, i) => (i === p ? id : null)) as HarvestContext['soils'] })
    expect(harvest(ctx({ 7: 'canchan' }, soils(7, 'spring'))).yield).toBe(harvest(ctx({ 7: 'canchan' })).yield * 2)
    expect(harvest(ctx({ 8: 'canchan' }, soils(7, 'guano'))).yield).toBe(harvest(ctx({ 8: 'canchan' })).yield + 20)
    const ring = { 4: 'tumbay', 3: 'yungay', 5: 'canchan', 8: 'huayro' }
    expect(harvest(ctx(ring, soils(4, 'shrine'))).steps.some((s) => s.label === 'Old Shrine')).toBe(true)
    expect(harvest(ctx({ 4: 'tumbay', 3: 'yungay', 5: 'yungay', 8: 'yungay' }, soils(4, 'shrine'))).steps.some((s) => s.label === 'Old Shrine')).toBe(false)
  })
  it('silences a recalled trait', () => {
    expect(harvest(ctx({ 4: 'yanapina', 5: 'huayro' }, { banned: 'neon' })).steps.some((s) => s.trait === 'neon')).toBe(false)
  })
  it('final step totals match the returned score', () => {
    const r = harvest(ctx({ 0: 'ruki', 1: 'ajanhuiri', 3: 'yanapina', 4: 'huayro', 8: 'yungay' }, { relics: ['books', 'chaski', 'salt'] }))
    const last = r.steps[r.steps.length - 1]
    expect(Math.round(last.yieldAfter * last.flavorAfter)).toBe(r.score)
  })
})

describe('breeding', () => {
  it('is deterministic, order-free, and inherits from both parents', () => {
    const a = crossbreed('yungay', 'ajanhuiri')
    expect(crossbreed('ajanhuiri', 'yungay')).toBe(a)
    expect(a.traits).toEqual(expect.arrayContaining(['yield', 'frost']))
    expect(lineage(a.id).gen).toBe(1)
  })
})

describe('run', () => {
  const field = () => {
    const run = R.newRun(7)
    R.afterCampaign(run)
    return run
  }
  it('never duplicates or loses a seed while planting and composting', () => {
    const run = field()
    const total = Object.keys(run.seeds).length
    R.plant(run, run.hand[0], 8)
    R.plant(run, run.hand[0], 8)
    R.plant(run, run.board[8]!, 4)
    R.compost(run, run.hand[0])
    R.unplant(run, 4)
    const all = [...run.draw, ...run.hand, ...run.discard, ...run.board.filter((u) => u !== null)]
    expect(new Set(all).size).toBe(total)
    expect(all).toHaveLength(total)
  })
  it('makes a lineage extinct when its last seed dies', () => {
    const run = field()
    const yana = run.hand.find((u) => run.seeds[u] === 'yanapina')!
    R.plant(run, yana, 0)
    const out = R.commitHarvest(run, R.forecast(run))
    expect(out.extinct).toEqual(['yanapina'])
  })
  it('grows a covered sweet potato and confiscates an exposed one', () => {
    for (const cover of [3, 1]) {
      const run = field()
      R.takeCrate(run)
      run.hand.push(run.yam.uid)
      expect(R.plant(run, run.yam.uid, 4)).toBe(false)
      R.plant(run, run.yam.uid, 9)
      for (const p of [8, 10, 4].slice(0, cover)) R.plant(run, run.hand.find((u) => run.seeds[u] !== 'yam')!, p)
      const out = R.commitHarvest(run, R.forecast(run))
      expect(out.yam).toBe(cover === 3 ? 'grew' : 'confiscated')
      expect(run.board[9]).toBe(cover === 3 ? run.yam.uid : null)
    }
  })
  it('survives a JSON round trip', () => {
    const run = field()
    const copy = JSON.parse(JSON.stringify(run))
    expect(R.forecast(copy)).toEqual(R.forecast(run))
  })
  it('lets each farm grow a sweet potato and start a season', () => {
    for (const f of FARM_IDS) {
      const run = R.newRun(11, f)
      R.afterCampaign(run)
      expect(run.hand).toHaveLength(R.HAND_SIZE)
      R.closeSeason(run)
      R.openMarket(run)
      R.startSeason(run)
      expect(run.soils.filter(Boolean)).toHaveLength(2)
    }
  })
  it('upgrades a farm saved by the first version', () => {
    const old = JSON.parse(JSON.stringify(field()))
    for (const k of ['farm', 'soils', 'banned', 'fax', 'habits', 'evidence', 'claims', 'combosSeen', 'heirloom']) delete old[k]
    old.v = 1
    const run = R.migrate(old as Run)
    expect(run.claims).toHaveLength(3)
    expect(R.forecast(run).score).toBe(0)
  })
  it('hands an heirloom to the next farm in its opening hand', () => {
    const l = crossbreed('leona', 'yungay')
    const run = R.newRun(5, 'terraces', l)
    R.afterCampaign(run)
    expect(run.hand.map((u) => run.seeds[u])).toContain(l.id)
  })
})

describe('Chip', () => {
  it('goes after what you leaned on', () => {
    let hits = 0
    for (let seed = 1; seed <= 60; seed++) {
      const run = R.newRun(seed)
      run.habits.traits = { gourmet: 12 }
      R.startSeason(run)
      if (run.campaign === 'ban' && run.banned === 'gourmet') hits++
    }
    expect(hits).toBeGreaterThan(30)
  })
  it('can always be answered by two different finds', () => {
    for (const c of CLAIM_IDS) expect(answers(c as ClaimId, EVIDENCE_IDS)).toHaveLength(2)
    expect(Object.values(CLAIMS).every((c) => c.slide)).toBe(true)
  })
})
