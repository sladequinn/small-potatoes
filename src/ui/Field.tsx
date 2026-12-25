import { useEffect, useRef } from 'preact/hooks'
import { CAMPAIGNS, RELICS, SEASONS, SEASON_NAMES, TRAITS, ZONES } from '../game/data.ts'
import { dullness, rowOf } from '../game/engine.ts'
import { lineage } from '../game/lineage.ts'
import * as R from '../game/run.ts'
import type { Run } from '../game/types.ts'
import { audio } from '../audio/audio.ts'
import { clickPlot, compost, harvest, hurryUp, plantAt, select, setHover } from './actions.ts'
import { Art, cardClass, RelicIcon, SeedCard, TraitIcon } from './bits.tsx'
import { bump, fmt, fmtF, S } from './store.ts'

const Pips = ({ n, of, label }: { n: number; of: number; label: string }) => (
  <span class="pips" aria-label={`${n} ${label} left`}>{Array.from({ length: Math.max(n, of) }, (_, i) => <i key={i} class={i < n ? 'on' : ''} />)}</span>
)

export function Hud({ run }: { run: Run }) {
  const d = S.disp
  const f = !d && run.phase === 'field' ? R.forecast(run) : null
  const y = d ? d.y : (f?.yield ?? 0)
  const fl = d ? d.f : (f?.flavor ?? 1)
  const total = d ? d.total : (f?.score ?? 0)
  const shown = run.score + (d?.banked ? 0 : (d?.total ?? 0))
  const pct = Math.min(100, (shown / run.quota) * 100)
  const ghost = f ? Math.min(100, ((run.score + f.score) / run.quota) * 100) : pct
  const camp = CAMPAIGNS[run.campaign]
  return (
    <aside class="hud">
      <div class="season">
        <b>Season {run.season}{run.season <= SEASONS && <em> of {SEASONS}</em>}</b>
        <span>{SEASON_NAMES[(run.season - 1) % SEASON_NAMES.length]}</span>
      </div>
      <div class="quota">
        <div class="quota-row"><span><i class="wide">Market quota</i><i class="narrow">Quota</i></span><b>{fmt(run.quota)}</b></div>
        <div class="bar" role="img" aria-label={`${fmt(shown)} of ${fmt(run.quota)}`}><i class="ghost" style={{ width: `${ghost}%` }} /><i style={{ width: `${pct}%` }} /></div>
        <div class="quota-row sub"><span>Sold so far</span><b>{fmt(shown)}</b></div>
      </div>
      <div class={`slab ${d ? 'live' : ''}`} data-score>
        <div class="slab-pair">
          <div class="yield"><span>Yield</span><b key={d ? `y${y}` : 'y'}>{fmt(y)}</b></div>
          <i>×</i>
          <div class="flavor"><span>Flavor</span><b key={d ? `f${fl}` : 'f'}>{fmtF(fl)}</b></div>
        </div>
        <div class={`total ${d?.total ? 'stamped' : ''} ${total && total >= run.quota ? 'big' : ''}`}>
          <span>{d ? (d.total ? 'Harvest' : `Chain ${d.chain}`) : 'Forecast'}</span>
          <b>{d && !d.total ? fmt(y * fl) : fmt(total ?? 0)}</b>
        </div>
      </div>
      <dl class="purse">
        <div><dt>Harvests</dt><dd><Pips n={run.harvestsLeft} of={R.HARVESTS} label="harvests" /></dd></div>
        <div><dt>Compost</dt><dd><Pips n={run.compostsLeft} of={R.COMPOSTS} label="composts" /></dd></div>
        <div class="money"><dt>Cash</dt><dd>${run.cash}</dd></div>
        <div class="money"><dt>Chuño</dt><dd>{run.chuno}</dd></div>
      </dl>
      {run.campaign !== 'none' && <div class="campaign-chip"><b>{camp.title}</b><span>{camp.effect}</span></div>}
      {run.tasting && <div class="tasting-chip">Tasting menu: ×1.5 Flavor on every harvest this season</div>}
      <Inspect run={run} />
    </aside>
  )
}

function Inspect({ run }: { run: Run }) {
  if (S.busy) return null
  const uid = S.sel ?? (S.hover >= 0 ? run.board[S.hover] : null)
  if (uid === null || !run.seeds[uid]) {
    if (S.hover < 0) return null
    const z = ZONES[rowOf(S.hover)]
    const hz = run.hazards[S.hover]
    return (
      <div class="inspect">
        <h3>{z.name}, {z.alt}</h3>
        <p>{['Anything that isn’t hardy dies here. Survivors multiply all your Flavor by 1.5.', 'Doubles the Flavor of whatever you plant.', 'Doubles the Yield of whatever you plant.'][rowOf(S.hover)]}</p>
        {hz === 'blight' && <p class="warn">Blight spores. Kills this plant unless it or a neighbour is Blight-Immune.</p>}
        {hz === 'tape' && <p class="warn">Taped off by Big Yam. Nothing grows here this season.</p>}
      </div>
    )
  }
  const l = lineage(run.seeds[uid])
  const left = R.livingCount(run, l.id)
  return (
    <div class="inspect">
      <h3>{l.name}</h3>
      <p class="sci"><em>{l.sci}</em>, {l.gloss}</p>
      {l.traits.map((t) => <p key={t} class="tline"><TraitIcon t={t} size={16} /><span><b>{TRAITS[t].name}.</b> {TRAITS[t].text}</span></p>)}
      {l.id === 'yam' && <p>Plant it on the Valley Floor and keep three neighbours planted around it for three harvests. Any fewer and Big Yam finds it.</p>}
      {left === 1 && l.id !== 'yam' && <p class="warn">This is your last {l.name}. If it dies, the lineage is gone.</p>}
    </div>
  )
}

export function Rail({ run }: { run: Run }) {
  const dull = Math.round(dullness(run.share) * 100)
  return (
    <aside class="rail">
      <div class={`yam-meter ${run.won ? 'dead' : ''}`}>
        <div class="yam-title">BIG YAM™ <span>Market Share</span></div>
        <div class="yam-bar"><i style={{ width: `${run.share}%` }} /><b>{Math.round(run.share)}%</b></div>
        <p>{run.won ? 'Delisted. Exposed. Botanically incorrect.' : dull ? `Dulled palates: heirlooms lose ${dull}% Flavor` : 'Heirlooms still taste of something'}</p>
        {run.heat > 0 && <p class="heat">Inspector heat {run.heat}/{R.HEAT_LIMIT}</p>}
      </div>
      <ul class="relics" aria-label="Trait relics">
        {Array.from({ length: R.MAX_RELICS }, (_, i) => {
          const id = run.relics[i]
          if (!id) return <li key={i} class="relic empty"><span>Empty relic slot</span></li>
          const r = RELICS[id]
          return (
            <li key={id} class={`relic ${S.relicPing === id ? 'ping' : ''}`} tabIndex={0}>
              <RelicIcon r={id} />
              <span class="relic-body"><b>{r.name}</b><small>{r.text}</small></span>
            </li>
          )
        })}
      </ul>
      <div class="rail-buttons">
        <button class="btn paper" onClick={() => { audio.paper(); S.ledgerOpen = { tab: 'lineages', id: '' }; bump() }}>Tuber Ledger</button>
        <button class="btn slate" onClick={() => { audio.click(); S.menuOpen = true; bump() }}>Menu</button>
      </div>
    </aside>
  )
}

export function Plots({ run }: { run: Run }) {
  const L = S.stage?.layout
  if (!L) return null
  return (
    <div class="plots">
      {L.plots.map((q, p) => {
        const u = run.board[p]
        const z = ZONES[rowOf(p)]
        const what = u !== null ? `${lineage(run.seeds[u]).name} planted` : run.hazards[p] === 'tape' ? 'taped off' : run.hazards[p] === 'blight' ? 'empty, blight spores' : 'empty'
        const tag = S.stage?.view.tags[p]
        return (
          <button
            key={p}
            class="plot"
            aria-label={`${z.name} plot ${p + 1}, ${what}${tag ? `, ${tag.text}` : ''}`}
            style={{ left: `${q.x - L.pw / 2}px`, top: `${q.top - q.plant}px`, width: `${L.pw}px`, height: `${q.plant + q.soil * 1.1}px` }}
            onPointerDown={(e) => { if (u !== null && S.sel === null) startDrag(e, u) }}
            onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(p)}
            onPointerLeave={() => S.hover === p && setHover(-1)}
            onFocus={() => setHover(p)}
            onBlur={() => setHover(-1)}
            onClick={() => { if (!dragged) clickPlot(p) }}
          />
        )
      })}
    </div>
  )
}

let dragged = false
function startDrag(e: PointerEvent, uid: number) {
  if (S.busy || e.button) return
  const run = S.run!
  if (run.seeds[uid] === 'yam' && run.yam.status === 'ground') return
  const x0 = e.clientX
  const y0 = e.clientY
  dragged = false
  const move = (m: PointerEvent) => {
    if (!dragged && Math.hypot(m.clientX - x0, m.clientY - y0) < 9) return
    if (!dragged) {
      dragged = true
      S.sel = null
      audio.wake()
      audio.pick(1)
    }
    m.preventDefault()
    S.drag = { uid, x: m.clientX, y: m.clientY }
    const h = S.stage!.hit(m.clientX, m.clientY)
    if (h !== S.hover) S.hover = h
    bump()
  }
  const end = (m: PointerEvent) => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', end)
    window.removeEventListener('pointercancel', end)
    if (dragged) {
      const p = m.type === 'pointerup' ? S.stage!.hit(m.clientX, m.clientY) : -1
      S.drag = null
      S.hover = -1
      const over = document.elementFromPoint(m.clientX, m.clientY)
      if (p >= 0) plantAt(uid, p)
      else if (over?.closest('.compost-btn') && run.hand.includes(uid)) compost(uid)
      // Let the click that follows this pointerup pass before clicks count again.
      setTimeout(() => (dragged = false), 0)
    }
    bump()
  }
  window.addEventListener('pointermove', move, { passive: false })
  window.addEventListener('pointerup', end)
  window.addEventListener('pointercancel', end)
}

export function Hand({ run }: { run: Run }) {
  const planted = run.board.filter((u) => u !== null && run.seeds[u] !== 'yam').length
  const f = planted && !S.busy ? R.forecast(run) : null
  const clears = !!f && run.score + f.score >= run.quota
  const ref = useRef<HTMLDivElement>(null)
  const n = run.hand.length
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => {
      const card = el.querySelector<HTMLElement>('.card')
      if (!card || n < 2) return
      const w = card.offsetWidth
      const gap = Math.min(8, (el.clientWidth - 12 - w) / (n - 1) - w)
      el.style.setProperty('--lap', `${gap}px`)
    }
    fit()
    addEventListener('resize', fit)
    return () => removeEventListener('resize', fit)
  }, [n])
  return (
    <section class={`hand-zone ${S.busy ? 'busy' : ''}`} aria-label="Your seeds">
      <button class="btn compost-btn" disabled={S.busy || S.sel === null || !run.hand.includes(S.sel) || run.compostsLeft <= 0 || run.seeds[S.sel] === 'yam'} onClick={() => compost()}>
        Compost<small>{run.campaign === 'rebrand' ? 'Banned this season' : `Swap a seed · ${run.compostsLeft} left`}</small>
      </button>
      <div class="hand" ref={ref}>
        {run.hand.map((u, i) => (
          <button
            key={u}
            class={`${cardClass(run.seeds[u])} ${S.sel === u ? 'sel' : ''} ${S.drag?.uid === u ? 'dragging' : ''}`}
            aria-pressed={S.sel === u}
            aria-label={`${lineage(run.seeds[u]).name}. Yield ${lineage(run.seeds[u]).yield}, Flavor ${lineage(run.seeds[u]).flavor}. ${lineage(run.seeds[u]).traits.map((t) => TRAITS[t].name).join(', ')}`}
            style={{ '--i': i - (n - 1) / 2 }}
            onPointerDown={(e) => startDrag(e, u)}
            onClick={() => { if (!dragged) select(u) }}
          >
            <SeedCard id={run.seeds[u]} />
          </button>
        ))}
        {!n && !S.busy && <p class="empty-hand">Everything is in the ground. Time to harvest.</p>}
      </div>
      <button class={`btn harvest-btn ${clears ? 'clears' : ''}`} disabled={!S.busy && !planted} onClick={() => (S.busy ? hurryUp() : void harvest())}>
        {S.busy ? 'Faster' : 'Harvest'}
        <small>{S.busy ? 'Tap to hurry' : clears ? 'Beats the quota' : planted ? `${run.harvestsLeft} left this season` : 'Plant something first'}</small>
      </button>
    </section>
  )
}

export function Coach({ run }: { run: Run }) {
  if (S.busy) return null
  const planted = run.board.filter((u) => u !== null).length
  let text = ''
  if (run.harvestCount === 0) {
    if (S.sel !== null || S.drag) text = planted ? 'Different varieties side by side pollinate each other. Watch the numbers climb.' : 'Each plot shows what this seed would add there. Gold is the best spot.'
    else if (!planted) text = 'Pick up a seed. Tap it or drag it.'
    else if (planted < 4) text = 'Now plant something different next to it.'
    else text = 'Harvest climbs uphill: Yield from the valley, Flavor from mid-slope, × at the top.'
  } else if (run.harvestCount === 1 && run.season === 1) text = 'Sell enough across three harvests to beat the quota. Dull seed? Compost it for another.'
  else if (run.season === 2 && run.harvestsLeft === R.HARVESTS && run.hazards.includes('blight')) text = 'Green spores mean blight. Only Canchán and whatever it touches can survive there.'
  return text ? <p class="coach" role="status">{text}</p> : null
}

export function Ghost({ run }: { run: Run }) {
  const d = S.drag
  return d ? <div class="ghost-seed" style={{ transform: `translate(${d.x}px, ${d.y}px)` }}><Art id={run.seeds[d.uid]} /></div> : null
}
