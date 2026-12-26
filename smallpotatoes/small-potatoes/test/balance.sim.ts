import { it } from 'vitest'
import { FARM_IDS, RELICS } from '../src/game/data.ts'
import * as R from '../src/game/run.ts'
import type { FarmId, Run } from '../src/game/types.ts'

/**
 * careful: best single placement each time, then keeps swapping until nothing improves.
 * greedy: best single placement each time.
 * sloppy: plants anywhere that doesn't kill the plant.
 * All three shop the same way, so the gap between them is what placement is worth.
 */
type Skill = 'careful' | 'greedy' | 'sloppy'

function arrange(run: Run, skill: Skill) {
  for (;;) {
    const now = R.forecast(run).score
    let best: [number, number, number] | null = null
    for (const u of run.hand) for (let p = 0; p < 12; p++) {
      if (run.board[p] !== null) continue
      const r = R.tryPlant(run, u, p)
      if (!r || r.deaths.length) continue
      const s = skill === 'sloppy' ? Math.random() : r.score
      if (!best || s > best[2]) best = [u, p, s]
    }
    if (!best || (skill !== 'sloppy' && best[2] <= now)) break
    R.plant(run, best[0], best[1])
  }
  if (skill !== 'careful') return
  for (let pass = 0; pass < 6; pass++) {
    let now = R.forecast(run).score
    let improved = false
    for (const u of [...run.board.filter((x) => x !== null), ...run.hand]) for (let p = 0; p < 12; p++) {
      const r = R.tryPlant(run, u, p)
      if (r && !r.deaths.length && r.score > now && R.plant(run, u, p)) {
        now = r.score
        improved = true
      }
    }
    if (!improved) break
  }
}

function play(seed: number, skill: Skill, farm: FarmId) {
  const run = R.newRun(seed, farm)
  const log: number[] = []
  for (;;) {
    if (run.phase === 'campaign') R.afterCampaign(run)
    if (run.phase === 'inspector') { R.resolveInspector(run, 'comply'); R.deal(run) }
    if (run.phase === 'gameover') break
    if (run.phase === 'field') {
      arrange(run, skill)
      const out = R.commitHarvest(run, R.forecast(run))
      if (out.cleared) { log.push(run.score / run.quota); R.closeSeason(run) }
      else if (out.failed) break
      else R.deal(run)
    }
    if (run.phase === 'payout') R.afterPayout(run)
    if (run.phase === 'ending') break
    if (run.phase === 'crate' || run.phase === 'expoInvite') R.openMarket(run)
    if (run.phase === 'market') {
      const m = run.market!
      const order = [0, 1, 2].sort((a, b) => (m.relics[b] ? RELICS[m.relics[b]!].price : 0) - (m.relics[a] ? RELICS[m.relics[a]!].price : 0))
      for (const i of order) R.buyRelic(run, i)
      if (run.share > 40) R.tearBillboard(run, 'chuno') || R.tearBillboard(run, 'cash')
      if (run.cash > 6) R.hostTasting(run, 'cash')
      for (let i = 0; i < 3; i++) if (m.seeds[i] && m.seeds[i]!.price >= 4) R.buySeeds(run, i)
      R.startSeason(run)
    }
  }
  return { season: run.season, log, survived: run.phase === 'ending', evidence: run.evidence.length }
}

it('balance', () => {
  const n = 120
  for (const farm of FARM_IDS) for (const skill of ['careful', 'greedy', 'sloppy'] as const) {
    const runs = Array.from({ length: n }, (_, i) => play(i * 7919 + 13, skill, farm))
    const cleared = Array.from({ length: 8 }, (_, s) => Math.round((100 * runs.filter((r) => r.log.length > s).length) / n))
    const over = Array.from({ length: 8 }, (_, s) => {
      const v = runs.map((r) => r.log[s]).filter((x) => x !== undefined).sort((a, b) => a - b)
      return v.length ? v[Math.floor(v.length / 2)].toFixed(1) : '-'
    })
    console.log(farm.padEnd(9), skill.padEnd(8), 'cleared %', cleared.join(' '), '| median x quota', over.join(' '), '| evidence', (runs.reduce((s, r) => s + r.evidence, 0) / n).toFixed(1))
  }
}, 600000)
