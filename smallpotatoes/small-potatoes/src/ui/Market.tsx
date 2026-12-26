import { useState } from 'preact/hooks'
import { nerves } from '../game/chip.ts'
import { RELICS, SEASONS, TRAITS } from '../game/data.ts'
import { dullness } from '../game/engine.ts'
import { EVIDENCE } from '../game/evidence.ts'
import { lineage } from '../game/lineage.ts'
import * as R from '../game/run.ts'
import type { Run } from '../game/types.ts'
import { audio } from '../audio/audio.ts'
import { attempt, explain, found, nextSeason, proceed, sabotage } from './actions.ts'
import { Art, cardClass, RelicIcon, SeedCard, Sheet } from './bits.tsx'
import { CaseFile, EvidenceIcon } from './Case.tsx'
import { Fax } from './Chip.tsx'
import { bump, fmt, isWide, money, S } from './store.ts'

/** What a button will change, before you press it. */
const Shift = ({ what, from, to, good, note }: { what: string; from: string; to: string; good: boolean; note?: string }) => (
  <li class={good ? 'good' : 'bad'}><span>{what}</span> <s>{from}</s> <i aria-label="becomes">→</i> <b>{to}</b>{note && <em>{note}</em>}</li>
)

/** Chance of a variety being in a fresh hand, out of ten. */
function odds(copies: number, bag: number) {
  let miss = 1
  for (let i = 0; i < R.HAND_SIZE; i++) miss *= Math.max(0, bag - copies - i) / Math.max(1, bag - i)
  return Math.max(1, Math.round((1 - miss) * 10))
}

export function Market({ run }: { run: Run }) {
  const m = run.market!
  const [cellar, setCellar] = useState(() => isWide() && innerHeight > 520)
  const full = run.relics.length >= R.MAX_RELICS
  const total = Object.values(run.seeds).filter((x) => x !== 'yam').length
  const bag = [...new Set(Object.values(run.seeds))].filter((x) => x !== 'yam').sort((a, b) => R.livingCount(run, a) - R.livingCount(run, b))
  const nextQ = R.quotaFor({ ...run, campaign: 'none' }, run.season + 1)
  const toExpo = run.yam.status === 'proof'
  const torn = Math.max(0, run.share - R.BILLBOARD_SHARE)
  const lost = (share: number) => `${Math.round(dullness(share) * 100)}%`
  const heatUp = <Shift what="Inspector heat" from={`${run.heat}`} to={`${run.heat + 1}`} good={false} note={run.heat + 1 >= R.HEAT_LIMIT ? 'he’ll visit' : `he visits at ${R.HEAT_LIMIT}`} />
  const price = { chuno: R.billboardPrice(run, 'chuno'), cash: R.billboardPrice(run, 'cash') }
  const chuno = run.chuno > 0 || S.ledger.seen.includes('chuno')
  const tip = m.tip && !run.evidence.includes(m.tip) ? EVIDENCE[m.tip] : null
  return (
    <Sheet label="The underground market" class="market-sheet">
      <div class="market">
        <header>
          <div><h2>The Underground Market</h2><p>Open until the streetlight works.</p></div>
          <div class="wallet">
            <button class="ask" onClick={() => explain('cash')}><small>Cash</small>{money(run.cash)}</button>
            {chuno && <button class="ask" onClick={() => explain('chuno')}><small>Chuño</small>{run.chuno}</button>}
          </div>
        </header>

        <section class="stall">
          <h3>Trait relics <em>{run.relics.length} of {R.MAX_RELICS} slots used</em>
            <button class="btn slate tiny" disabled={run.cash < m.rerollCost} onClick={() => attempt(R.reroll(run), () => audio.paper())}>Restock {money(m.rerollCost)}</button>
          </h3>
          <div class="relic-row">
            {m.relics.map((id, i) => {
              if (!id) return <div key={i} class="relic-card sold"><span>Sold</span></div>
              const r = RELICS[id]
              return (
                <button key={id} class={`relic-card tier${r.tier}`} disabled={full || run.cash < r.price} onClick={() => attempt(R.buyRelic(run, i), () => audio.stamp(0.45))}>
                  <RelicIcon r={id} size={42} />
                  <b>{r.name}</b>
                  <span>{r.text}</span>
                  <em>{r.quip}</em>
                  <i class="price">{full ? 'No free slot' : money(r.price)}</i>
                </button>
              )
            })}
          </div>
          {run.relics.length > 0 && (
            <ul class="owned">
              {run.relics.map((id) => (
                <li key={id}><button class="ask" onClick={() => explain(`relic:${id}`)}><RelicIcon r={id} size={20} /><span>{RELICS[id].name}</span></button><button class="btn slate tiny" onClick={() => attempt((R.sellRelic(run, id), true))}>Sell {money(R.sellValue(id))}</button></li>
              ))}
            </ul>
          )}
        </section>

        <section class="stall seeds">
          <h3>Seed packets</h3>
          <div class="packets">
            {m.seeds.map((s, i) => !s ? <div key={i} class="card sold"><span>Sold</span></div> : (
              <button key={s.lin} class={cardClass(s.lin)} disabled={run.cash < s.price} aria-label={`Buy ${s.count} ${lineage(s.lin).name} for ${money(s.price)}`} onClick={() => attempt(R.buySeeds(run, i), () => audio.paper())}>
                <SeedCard id={s.lin} chip={`${s.count > 1 ? `${s.count} for ` : ''}${money(s.price)}`} />
              </button>
            ))}
          </div>
        </section>

        <section class="stall ops">
          <h3>Fight Big Yam {run.heat > 0 && <button class="ask heat-tag" onClick={() => explain('heat')}>Inspector heat {run.heat}/{R.HEAT_LIMIT}</button>}</h3>
          {S.chipSays && <Fax sweat={nerves(run)}>{S.chipSays}</Fax>}
          {run.won ? <p class="hint">There’s nobody left to fight. The billboards are blank. A man is repainting one with a potato.</p> : (
            <article>
              <div>
                <b>Tear down a billboard</b>
                <ul class="shifts">
                  <Shift what="Big Yam’s share" from={`${Math.round(run.share)}%`} to={`${Math.round(torn)}%`} good />
                  {dullness(run.share) > 0 && <Shift what="Flavor you lose" from={lost(run.share)} to={lost(torn)} good />}
                  {heatUp}
                </ul>
              </div>
              <div class="op-buttons">
                {chuno && <button class="btn ice tiny" disabled={run.chuno < price.chuno || run.share <= 0} onClick={() => sabotage('billboard', 'chuno')}>{price.chuno} chuño</button>}
                <button class="btn paper tiny" disabled={run.cash < price.cash || run.share <= 0} onClick={() => sabotage('billboard', 'cash')}>{money(price.cash)}</button>
              </div>
            </article>
          )}
          <article>
            <div>
              <b>Host a midnight tasting menu</b>
              {m.tasted ? <p>Twelve courses, one candle. The town is ready.</p> : (
                <ul class="shifts">
                  <Shift what="Every harvest next season" from="×1" to="×1.5 Flavor" good />
                  {!run.won && heatUp}
                </ul>
              )}
            </div>
            <div class="op-buttons">
              {m.tasted ? <span class="done">Booked</span> : <>
                {chuno && <button class="btn ice tiny" disabled={run.chuno < R.TASTING.chuno} onClick={() => sabotage('tasting', 'chuno')}>{R.TASTING.chuno} chuño</button>}
                <button class="btn paper tiny" disabled={run.cash < R.TASTING.cash} onClick={() => sabotage('tasting', 'cash')}>{money(R.TASTING.cash)}</button>
              </>}
            </div>
          </article>
          {run.heat > 0 && (
            <article>
              <div><b>Forge inspection papers</b><ul class="shifts"><Shift what="Inspector heat" from={`${run.heat}`} to={`${Math.max(0, run.heat - 2)}`} good note={run.heat >= R.HEAT_LIMIT ? 'he stays home' : undefined} /></ul></div>
              <div class="op-buttons"><button class="btn paper tiny" disabled={run.cash < 3} onClick={() => attempt(R.forgePapers(run), () => audio.paper())}>{money(3)}</button></div>
            </article>
          )}
        </section>

        <section class={`stall cellar ${cellar ? 'open' : ''}`}>
          <h3>Your seeds <em>{total} seeds, {bag.length} varieties</em>
            <button class="btn slate tiny" aria-expanded={cellar} onClick={() => { audio.click(); setCellar(!cellar); bump() }}>{cellar ? 'Close' : 'Open'}</button>
          </h3>
          {cellar && <>
            <p class="hint">Copy anything you only have one of, so it can’t die out. Remove dull ones, so good ones turn up more.</p>
            <ul>
              {bag.map((id) => {
                const n = R.livingCount(run, id)
                const l = lineage(id)
                return (
                  <li key={id} class={n === 1 ? 'last' : ''}>
                    <Art id={id} kind="whole" />
                    <span><b>{l.name}</b><small class="count">{n === 1 ? 'Your last one' : `You have ${n}`}. In {odds(n, total)} of 10 hands</small><small>{l.traits.map((t) => TRAITS[t].name).join(', ')}</small></span>
                    <button class="btn paper tiny" disabled={run.cash < R.divideCost(run)} aria-label={`Copy ${l.name} for ${money(R.divideCost(run))}`} onClick={() => attempt(R.divide(run, id), () => audio.thud())}>Copy {money(R.divideCost(run))}<small>{n} → {n + 1}</small></button>
                    <button class="btn slate tiny" disabled={n < 2 || run.cash < 1} aria-label={`Remove one ${l.name} for ${money(1)}`} onClick={() => attempt(R.eat(run, id), () => audio.pull())}>{n < 2 ? 'Keep it' : `Remove ${money(1)}`}<small>{n < 2 ? 'Last one' : `${n} → ${n - 1}`}</small></button>
                  </li>
                )
              })}
            </ul>
          </>}
        </section>

        {run.yam.offered > 0 && !run.won && (
          <section class="stall case-stall">
            <h3>The case against Big Yam <em>You can answer {R.answerable(run)} of his 3 slides</em></h3>
            <CaseFile run={run} />
            {tip && (
              <div class="tip">
                <p>A woman in a long coat has <EvidenceIcon e={tip.id} /> <b>{tip.name}</b>. She won’t say how.</p>
                <button class="btn paper tiny" disabled={run.cash < R.EVIDENCE_PRICE} onClick={() => { const e = R.buyTip(run); if (e) found([e]); attempt(e, () => audio.discover()) }}>Buy it {money(R.EVIDENCE_PRICE)}</button>
              </div>
            )}
          </section>
        )}

        <footer>
          <p>{run.season + 1 <= SEASONS ? `Season ${run.season + 1} wants` : 'The next season wants'} about <b>{fmt(nextQ)}</b></p>
          {toExpo && <button class="btn paper big" onClick={() => proceed(() => { run.phase = 'expoInvite' })}>The Expo<small>You have Exhibit A</small></button>}
          <button class="btn red big" data-autofocus onClick={nextSeason}>Next season<small>Back up the mountain</small></button>
        </footer>
      </div>
    </Sheet>
  )
}
