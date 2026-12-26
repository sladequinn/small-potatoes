import { useEffect, useRef } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import { campaignOf } from '../game/chip.ts'
import { COMBOS, FARMS, RELICS, SEASONS, SEASON_NAMES, SOILS, TRAITS, zones } from '../game/data.ts'
import { dullness, geometry } from '../game/engine.ts'
import { lineage } from '../game/lineage.ts'
import * as R from '../game/run.ts'
import type { Run } from '../game/types.ts'
import { audio } from '../audio/audio.ts'
import { clickPlot, compost, explain, harvest, hurryUp, plantAt, select, setHover } from './actions.ts'
import { Art, cardClass, Glyph, RelicIcon, SeedCard, TraitIcon } from './bits.tsx'
import { bump, fmt, fmtF, money, S, type Topic } from './store.ts'

/** Shrinks a number to keep it inside its box as it gets silly. */
const snug = (text: string, room: number) => ({ '--k': Math.min(1, room / text.length) })
const Pips = ({ n, of, label }: { n: number; of: number; label: string }) => (
  <span class="pips" aria-label={`${n} ${label} left`}>{Array.from({ length: Math.max(n, of) }, (_, i) => <i key={i} class={i < n ? 'on' : ''} />)}</span>
)

/** Every number on the farm can be asked what it is. */
const Ask = ({ topic, class: cls, label, children }: { topic: Topic; class?: string; label: string; children: ComponentChildren }) => (
  <button class={`ask ${cls ?? ''}`} aria-label={`${label}. What is this?`} onClick={() => explain(topic)}>{children}</button>
)
const knowsChuno = (run: Run) => run.chuno > 0 || S.ledger.seen.includes('chuno')

export function Hud({ run }: { run: Run }) {
  const d = S.disp
  const f = !d && run.phase === 'field' ? R.forecast(run) : null
  const y = d ? d.y : (f?.yield ?? 0)
  const fl = d ? d.f : (f?.flavor ?? 1)
  const total = d ? d.total : (f?.score ?? 0)
  const shown = run.score + (d?.banked ? 0 : (d?.total ?? 0))
  const pct = Math.min(100, (shown / run.quota) * 100)
  const ghost = f ? Math.min(100, ((run.score + f.score) / run.quota) * 100) : pct
  const camp = campaignOf(run)
  const combos = f ? COMBOS.filter((c) => f.combos.includes(c.id)) : []
  return (
    <aside class="hud">
      <div class="season">
        <b>Season {run.season}{run.season <= SEASONS && <em> of {SEASONS}</em>}</b>
        <span>{SEASON_NAMES[(run.season - 1) % SEASON_NAMES.length]}</span>
      </div>
      <Ask topic="quota" class="quota" label={`Quota ${fmt(run.quota)}, sold ${fmt(shown)}`}>
        <span class="quota-row"><span><i class="wide">Market quota</i><i class="narrow">Quota</i></span><b>{fmt(run.quota)}</b></span>
        <span class="bar"><i class="ghost" style={{ width: `${ghost}%` }} /><i style={{ width: `${pct}%` }} /></span>
        <span class="quota-row sub"><span>Sold so far</span><b>{fmt(shown)}</b></span>
      </Ask>
      <button class={`ask slab ${d ? 'live' : ''}`} data-score aria-label={`Yield ${fmt(y)} times Flavor ${fmtF(fl)}. What is this?`} onClick={() => explain('score')}>
        <div class="slab-pair">
          <div class="yield"><span>Yield</span><b key={d ? `y${y}` : 'y'} style={snug(fmt(y), 5)}>{fmt(y)}</b></div>
          <i>×</i>
          <div class="flavor"><span>Flavor</span><b key={d ? `f${fl}` : 'f'} style={snug(fmtF(fl), 5)}>{fmtF(fl)}</b></div>
        </div>
        <div class={`total ${d?.total ? 'stamped' : ''} ${total && total >= run.quota ? 'big' : ''}`}>
          <span>{d ? (d.total ? 'Harvest' : `Chain ${d.chain}`) : 'Forecast'}</span>
          <b style={snug(d && !d.total ? fmt(y * fl) : fmt(total ?? 0), 8)}>{d && !d.total ? fmt(y * fl) : fmt(total ?? 0)}</b>
        </div>
        {combos.length > 0 && <div class="combo-line">{combos.map((c) => c.name).join(', ')}</div>}
      </button>
      <div class="purse">
        <Ask topic="harvests" label={`${run.harvestsLeft} harvests left`}><span>Harvests</span><Pips n={run.harvestsLeft} of={R.HARVESTS} label="harvests" /></Ask>
        <Ask topic="compost" label={`${run.compostsLeft} composts left`}><span>Compost</span><Pips n={run.compostsLeft} of={R.COMPOSTS} label="composts" /></Ask>
        <Ask topic="cash" class="money" label={`Cash ${money(run.cash)}`}><span>Cash</span><b>{money(run.cash)}</b></Ask>
        {knowsChuno(run) && <Ask topic="chuno" class="money" label={`Chuño ${run.chuno}`}><span>Chuño</span><b>{run.chuno}</b></Ask>}
      </div>
      {run.campaign !== 'none' && <Ask topic="campaign" class="campaign-chip" label={camp.title}><b>{camp.title}</b><span>{camp.effect}</span></Ask>}
      {run.tasting && <div class="tasting-chip">Tasting menu: ×1.5 Flavor on every harvest this season</div>}
      <Inspect run={run} />
    </aside>
  )
}

const groundText = (run: Run, p: number) => [
  `Anything that isn’t hardy dies here. Survivors multiply all your Flavor by ${FARMS[run.farm].freeze}.`,
  'Doubles the Flavor of whatever you plant.',
  `${FARMS[run.farm].valley === 3 ? 'Triples' : 'Doubles'} the Yield of whatever you plant.`,
][geometry(run.farm).row[p]]

function Ground({ run, p }: { run: Run; p: number }) {
  const s = run.soils[p]
  return s && <p class="tline"><span class="ticon" style={{ background: SOILS[s].color, color: '#120f12' }}><Glyph d={SOILS[s].icon} size={16} /></span><span><b>{SOILS[s].name}.</b> {SOILS[s].text}</span></p>
}

/** On phones, one strip says what you're holding or what you tapped. */
export function Peek({ run }: { run: Run }) {
  if (S.busy) return null
  const uid = S.sel ?? S.drag?.uid ?? (S.hover >= 0 ? run.board[S.hover] : null)
  const l = uid !== null && run.seeds[uid] ? lineage(run.seeds[uid]) : null
  if (!l && S.hover < 0) return null
  const z = S.hover >= 0 ? zones(run.farm)[geometry(run.farm).row[S.hover]] : null
  const soil = S.hover >= 0 ? run.soils[S.hover] : null
  const hz = S.hover >= 0 ? run.hazards[S.hover] : null
  return (
    <p class="peek">
      {l ? <>
        <b>{l.name}{l.id !== 'yam' && R.livingCount(run, l.id) === 1 && <em> Your last one</em>}</b>
        {l.id === 'yam' ? <span>Valley only. Keep three neighbours planted around it.</span> : l.traits.map((t) => <span key={t}><TraitIcon t={t} size={13} />{TRAITS[t].short}</span>)}
      </> : <>
        <b>{z!.name}{soil && `, ${SOILS[soil].name}`}</b>
        <span>{hz === 'tape' ? 'Taped off by Big Yam this season.' : hz === 'blight' ? 'Blight spores. Kills whatever isn’t immune, or next to something immune.' : soil ? SOILS[soil].text : groundText(run, S.hover)}</span>
      </>}
    </p>
  )
}

function Inspect({ run }: { run: Run }) {
  if (S.busy) return null
  const uid = S.sel ?? (S.hover >= 0 ? run.board[S.hover] : null)
  if (uid === null || !run.seeds[uid]) {
    if (S.hover < 0) return null
    const z = zones(run.farm)[geometry(run.farm).row[S.hover]]
    const hz = run.hazards[S.hover]
    return (
      <div class="inspect">
        <h3>{z.name}, {z.alt}</h3>
        <p>{groundText(run, S.hover)}</p>
        <Ground run={run} p={S.hover} />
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
      {S.sel === null && S.hover >= 0 && <Ground run={run} p={S.hover} />}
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
        <Ask topic="share" label={`Big Yam controls ${Math.round(run.share)}% of the market`}>
          <span class="yam-title">BIG YAM™ <span>controls this much of the market</span></span>
          <span class="yam-bar"><i style={{ width: `${run.share}%` }} /><b><span class="narrow">Yam </span>{Math.round(run.share)}%</b></span>
          <span class="yam-says">{run.won ? 'Delisted. Exposed. Botanically incorrect.' : dull ? `Your potatoes lose ${dull}% of their Flavor` : 'Your potatoes keep all their Flavor'}</span>
        </Ask>
        {run.heat > 0 && <Ask topic="heat" class="heat" label={`Inspector heat ${run.heat} of ${R.HEAT_LIMIT}`}><i>Inspector </i>heat {run.heat}/{R.HEAT_LIMIT}</Ask>}
      </div>
      <ul class="relics" aria-label="Trait relics">
        {Array.from({ length: R.MAX_RELICS }, (_, i) => {
          const id = run.relics[i]
          if (!id) return <li key={i} class="relic empty"><span>Empty relic slot</span></li>
          const r = RELICS[id]
          return (
            <li key={id}>
              <Ask topic={`relic:${id}`} class={`relic ${S.relicPing === id ? 'ping' : ''}`} label={r.name}>
                <RelicIcon r={id} />
                <span class="relic-body"><b>{r.name}</b><small>{r.text}</small></span>
              </Ask>
            </li>
          )
        })}
      </ul>
      <div class="rail-buttons">
        {run.yam.offered > 0 && !run.won && <button class="btn red case-btn" onClick={() => explain('case')}>Case {R.answerable(run)}/3</button>}
        <button class="btn paper" onClick={() => { audio.paper(); S.ledgerOpen = { tab: 'lineages', id: '' }; bump() }}><span class="wide">Tuber </span>Ledger</button>
        <button class="btn slate" onClick={() => { audio.click(); S.menuOpen = true; bump() }}>Menu</button>
      </div>
    </aside>
  )
}

/** Small screens: terrace signs and plot numbers as real text, clear of the ink effects. Plot buttons already say all this aloud. */
function Lettering({ run }: { run: Run }) {
  const { layout: L, view } = S.stage!
  const row = geometry(run.farm).row
  const sign = Math.max(13, Math.min(15, L.rowH * 0.1))
  const fit = (text: string, max: number) => `${Math.min(max, (L.pw - 12) / (text.length * (/^[+−]/.test(text) ? 0.55 : 0.48)))}px`
  const calm = (text: string) => (/^[A-Z]/.test(text) ? text[0] + text.slice(1).toLowerCase() : text)
  const yamAt = view.yam ? view.board.indexOf('yam') : -1
  const badge = view.yam && (view.yam.cover >= 3 ? `${view.yam.growth}/3 grown` : `Cover ${view.yam.cover}/3`)
  return (
    <div class="lettering" aria-hidden="true">
      {zones(run.farm).map((z, r) => (
        <p key={z.name} class={`sign z${r}`} style={{ left: `${L.cx}px`, top: `${L.plots[row.indexOf(r)].top + L.rowH * 0.445}px`, fontSize: `${sign}px` }}>
          <b>{z.name}</b><span>{z.rule[0].toUpperCase() + z.rule.slice(1)}</span>
        </p>
      ))}
      {badge && yamAt >= 0 && <b class={`tag ${view.yam!.cover >= 3 ? 'safe' : 'bad'}`} style={{ left: `${L.plots[yamAt].x}px`, top: `${L.plots[yamAt].top + L.plots[yamAt].soil * 0.4}px`, fontSize: fit(badge, 13) }}>{badge}</b>}
      {view.tags.map((t, p) => t && (
        <b key={p} class={`tag ${t.tone} ${view.hover === p ? 'hot' : ''}`} style={{ left: `${L.plots[p].x}px`, top: `${L.plots[p].top + L.plots[p].soil * 0.48}px`, fontSize: fit(t.text, 16) }}>{calm(t.text)}</b>
      ))}
    </div>
  )
}

export function Plots({ run }: { run: Run }) {
  const L = S.stage?.layout
  if (!L) return null
  return (
    <div class="plots">
      {L.plots.map((q, p) => {
        const u = run.board[p]
        const z = zones(run.farm)[geometry(run.farm).row[p]]
        const soil = run.soils[p]
        const what = u !== null ? `${lineage(run.seeds[u]).name} planted` : run.hazards[p] === 'tape' ? 'taped off' : run.hazards[p] === 'blight' ? 'empty, blight spores' : 'empty'
        const tag = S.stage?.view.tags[p]
        return (
          <button
            key={p}
            class="plot"
            aria-label={`${z.name} plot ${p + 1}${soil ? `, ${SOILS[soil].name}` : ''}, ${what}${tag ? `, ${tag.text}` : ''}`}
            style={{ left: `${q.x - L.pw / 2}px`, top: `${q.top - q.plant}px`, width: `${L.pw}px`, height: `${q.plant + q.soil * 1.1}px` }}
            onPointerDown={(e) => { if (u !== null && S.sel === null) startDrag(e, u) }}
            onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(p)}
            onPointerLeave={(e) => e.pointerType === 'mouse' && S.hover === p && setHover(-1)}
            onFocus={() => setHover(p)}
            onBlur={() => setHover(-1)}
            onClick={() => { if (!dragged) clickPlot(p) }}
          />
        )
      })}
      {L.crisp && <Lettering run={run} />}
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
