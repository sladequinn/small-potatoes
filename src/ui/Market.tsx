import { useState } from 'preact/hooks'
import { RELICS, SEASONS, TRAITS } from '../game/data.ts'
import { dullness } from '../game/engine.ts'
import { lineage } from '../game/lineage.ts'
import * as R from '../game/run.ts'
import type { Run } from '../game/types.ts'
import { audio } from '../audio/audio.ts'
import { attempt, nextSeason, proceed } from './actions.ts'
import { Art, cardClass, RelicIcon, SeedCard, Sheet } from './bits.tsx'
import { bump, fmt, S } from './store.ts'

export function Market({ run }: { run: Run }) {
  const m = run.market!
  const [cellar, setCellar] = useState(() => innerWidth >= 900)
  const full = run.relics.length >= R.MAX_RELICS
  const bag = [...new Set(Object.values(run.seeds))].filter((x) => x !== 'yam').sort((a, b) => R.livingCount(run, a) - R.livingCount(run, b))
  const nextQ = R.quotaFor({ ...run, campaign: 'none' }, run.season + 1)
  const toExpo = run.yam.status === 'proof'
  return (
    <Sheet label="The underground market" class="market-sheet">
      <div class="market">
        <header>
          <div><h2>The Underground Market</h2><p>Open until the streetlight works.</p></div>
          <div class="wallet"><span><small>Cash</small>${run.cash}</span><span><small>Chuño</small>{run.chuno}</span></div>
        </header>

        <section class="stall">
          <h3>Trait relics <em>{run.relics.length} of {R.MAX_RELICS} slots used</em>
            <button class="btn slate tiny" disabled={run.cash < m.rerollCost} onClick={() => attempt(R.reroll(run), () => audio.paper())}>Restock ${m.rerollCost}</button>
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
                  <i class="price">{full ? 'No free slot' : `$${r.price}`}</i>
                </button>
              )
            })}
          </div>
          {run.relics.length > 0 && (
            <ul class="owned">
              {run.relics.map((id) => (
                <li key={id}><RelicIcon r={id} size={20} /><span>{RELICS[id].name}</span><button class="btn slate tiny" onClick={() => attempt((R.sellRelic(run, id), true))}>Sell ${R.sellValue(id)}</button></li>
              ))}
            </ul>
          )}
        </section>

        <section class="stall seeds">
          <h3>Seed packets</h3>
          <div class="packets">
            {m.seeds.map((s, i) => !s ? <div key={i} class="card sold"><span>Sold</span></div> : (
              <button key={s.lin} class={cardClass(s.lin)} disabled={run.cash < s.price} aria-label={`Buy ${s.count} ${lineage(s.lin).name} for $${s.price}`} onClick={() => attempt(R.buySeeds(run, i), () => audio.paper())}>
                <SeedCard id={s.lin} chip={`${s.count > 1 ? `${s.count} for ` : ''}$${s.price}`} />
              </button>
            ))}
          </div>
        </section>

        <section class="stall ops">
          <h3>Underground actions</h3>
          <article>
            <div><b>Tear down a billboard</b><p>Big Yam loses 12% share. It has {Math.round(run.share)}%{run.share > 20 && `, which costs your heirlooms ${Math.round(dullness(run.share) * 100)}% Flavor`}. Inspector heat +1.</p></div>
            <div class="op-buttons">
              <button class="btn ice tiny" disabled={run.chuno < m.billboardCost || run.share <= 0} onClick={() => attempt(R.tearBillboard(run, 'chuno'), () => { audio.tear(); S.stage?.shake(9) })}>{m.billboardCost} chuño</button>
              <button class="btn paper tiny" disabled={run.cash < m.billboardCost * 2 || run.share <= 0} onClick={() => attempt(R.tearBillboard(run, 'cash'), () => { audio.tear(); S.stage?.shake(9) })}>${m.billboardCost * 2}</button>
            </div>
          </article>
          <article>
            <div><b>Host a midnight tasting menu</b><p>{m.tasted ? 'Twelve courses, one candle. The town is ready.' : 'Every harvest next season ends with ×1.5 Flavor. Inspector heat +1.'}</p></div>
            <div class="op-buttons">
              {m.tasted ? <span class="done">Booked</span> : <>
                <button class="btn ice tiny" disabled={run.chuno < R.TASTING.chuno} onClick={() => attempt(R.hostTasting(run, 'chuno'), () => audio.discover())}>{R.TASTING.chuno} chuño</button>
                <button class="btn paper tiny" disabled={run.cash < R.TASTING.cash} onClick={() => attempt(R.hostTasting(run, 'cash'), () => audio.discover())}>${R.TASTING.cash}</button>
              </>}
            </div>
          </article>
          <article>
            <div><b>Forge inspection papers</b><p>Heat is {run.heat} of {R.HEAT_LIMIT}. {run.heat >= R.HEAT_LIMIT ? 'An inspector is coming next season.' : 'At 3, an inspector pays a visit.'} This removes 2.</p></div>
            <div class="op-buttons"><button class="btn paper tiny" disabled={run.cash < 3 || run.heat <= 0} onClick={() => attempt(R.forgePapers(run), () => audio.paper())}>$3</button></div>
          </article>
        </section>

        <section class={`stall cellar ${cellar ? 'open' : ''}`}>
          <h3>Root cellar <em>{Object.values(run.seeds).filter((x) => x !== 'yam').length} seeds, {bag.length} lineages</em>
            <button class="btn slate tiny" aria-expanded={cellar} onClick={() => { audio.click(); setCellar(!cellar); bump() }}>{cellar ? 'Close' : 'Open'}</button>
          </h3>
          {cellar && <>
            <p class="hint">Divide a tuber to save a lineage from dying out. Eat a spare to draw your best seeds more often.</p>
            <ul>
              {bag.map((id) => {
                const n = R.livingCount(run, id)
                const l = lineage(id)
                return (
                  <li key={id} class={n === 1 ? 'last' : ''}>
                    <Art id={id} kind="whole" />
                    <span><b>{l.name}</b><small>{n === 1 ? 'The last one' : `${n} alive`}. {l.traits.map((t) => TRAITS[t].name).join(', ')}</small></span>
                    <button class="btn paper tiny" disabled={run.cash < R.divideCost(run)} onClick={() => attempt(R.divide(run, id), () => audio.thud())}>Divide ${R.divideCost(run)}</button>
                    <button class="btn slate tiny" disabled={n < 2 || run.cash < 1} onClick={() => attempt(R.eat(run, id), () => audio.pull())}>Eat $1</button>
                  </li>
                )
              })}
            </ul>
          </>}
        </section>

        <footer>
          <p>{run.season + 1 <= SEASONS ? `Season ${run.season + 1} wants` : 'The next season wants'} about <b>{fmt(nextQ)}</b></p>
          {toExpo && <button class="btn paper big" onClick={() => proceed(() => { run.phase = 'expoInvite' })}>The Expo<small>You have Exhibit A</small></button>}
          <button class="btn red big" data-autofocus onClick={nextSeason}>Next season<small>Back up the mountain</small></button>
        </footer>
      </div>
    </Sheet>
  )
}
