import { COMBOS, RELICS, SOILS, TRAITS, zones } from '../game/data.ts'
import { lineage } from '../game/lineage.ts'
import * as R from '../game/run.ts'
import type { RelicId, SoilId, TraitId } from '../game/types.ts'
import { audio } from '../audio/audio.ts'
import { Art, Glyph, RelicIcon, Sheet, TraitIcon } from './bits.tsx'
import { bump, catalogue, fmt, S } from './store.ts'

const TABS = [['lineages', 'Lineages'], ['combos', 'Combos'], ['traits', 'Traits'], ['relics', 'Relics']] as const

function where(traits: TraitId[], id: string) {
  if (id === 'yam') return 'Valley only. It is from Louisiana.'
  if (traits.includes('freezedry')) return 'Take it up to the Freeze Line and let the weather finish it.'
  if (traits.includes('frost')) return 'Happiest at the Freeze Line, in the middle, with friends either side.'
  if (traits.includes('blight')) return 'Valley Floor, next to whatever you can’t afford to lose.'
  if (traits.includes('stampede')) return 'Right-hand end of a terrace. Nothing to trample there.'
  if (traits.includes('yield')) return 'Middle of the Valley. It likes a crowd.'
  if (traits.includes('gourmet')) return 'Mid-Slope, near the restaurants.'
  return 'Middle of the Mid-Slope, surrounded by strangers.'
}

export function LedgerBook() {
  const open = S.ledgerOpen!
  const run = S.screen === 'run' ? S.run : null
  const ids = catalogue()
  const known = (id: string) => !!S.ledger.entries[id]
  const sel = open.id && known(open.id) ? open.id : ids.find(known) ?? ''
  const go = (id: string) => {
    audio.paper()
    S.ledgerOpen = { tab: 'lineages', id }
    bump()
    document.querySelector('.folio')?.scrollIntoView({ block: 'nearest', behavior: S.settings.calm ? 'auto' : 'smooth' })
  }
  const close = () => {
    audio.paper()
    S.ledgerOpen = null
    bump()
  }
  const l = sel ? lineage(sel) : null
  const e = sel ? S.ledger.entries[sel] : null
  const alive = run && sel ? R.livingCount(run, sel) : 0
  const gone = run?.extinct.includes(sel)
  const children = l ? ids.filter((x) => lineage(x).parents?.includes(l.id)) : []
  return (
    <Sheet label="Tuber Ledger" class="dark" onClose={close}>
      <div class="ledger">
        <nav class="tabs" aria-label="Ledger sections">
          {TABS.map(([t, n]) => <button key={t} class={open.tab === t ? 'on' : ''} aria-current={open.tab === t ? 'page' : undefined} onClick={() => { audio.paper(); S.ledgerOpen = { ...open, tab: t }; bump() }}>{n}</button>)}
          <button class="close" data-autofocus onClick={close}>Close</button>
        </nav>
        {open.tab === 'lineages' && (
          <div class="spread">
            <div class="page index">
              <h2>The Tuber Ledger</h2>
              <p class="hand-note">{ids.filter(known).length} lineages so far. Every pair of parents always makes the same child, so write it down.</p>
              <ul class="grid">
                {ids.map((id) => {
                  const k = known(id)
                  const x = lineage(id)
                  return (
                    <li key={id}>
                      {k ? (
                        <button class={`${id === sel ? 'on' : ''} ${run?.extinct.includes(id) ? 'gone' : ''}`} onClick={() => go(id)}><Art id={id} kind="whole" /><span>{x.name}</span></button>
                      ) : (
                        <div class="unknown"><Art id={id} kind="whole" /><span>{x.rarity === 'rare' ? 'Rumoured' : 'Not yet found'}</span></div>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>
            <div class="page folio" key={sel}>
              {l && e ? (
                <>
                  <div class="plate"><Art id={l.id} kind="plate" />{gone && <span class="stamp">Extinct</span>}{l.id === 'yam' && <span class="stamp">Not a yam</span>}</div>
                  <h2>{l.name}</h2>
                  <p class="sci"><em>{l.sci}</em>, {l.gloss}</p>
                  <p>{l.blurb}</p>
                  <ul class="folio-traits">
                    {l.traits.map((t) => <li key={t}><TraitIcon t={t} size={18} /><span><b>{TRAITS[t].name}.</b> {TRAITS[t].text}</span></li>)}
                  </ul>
                  <dl>
                    <div><dt>Yield</dt><dd>{l.yield}</dd></div>
                    <div><dt>Flavor</dt><dd>{l.flavor}</dd></div>
                    <div><dt>Market value</dt><dd>${R.marketValue(l, run?.share ?? 0).toFixed(2)}/kg</dd></div>
                    <div><dt>Harvested</dt><dd>{e.harvested}×</dd></div>
                    <div><dt>Best plot</dt><dd>{fmt(e.best)}</dd></div>
                    {run && <div><dt>In your bag</dt><dd>{gone ? 'None, ever again' : alive}</dd></div>}
                  </dl>
                  {l.parents && (
                    <div class="tree">
                      <span>Parents</span>
                      {l.parents.map((p) => known(p) ? <button key={p} onClick={() => go(p)}><Art id={p} kind="whole" />{lineage(p).name}</button> : <span key={p} class="lost-parent">{lineage(p).name}</span>)}
                    </div>
                  )}
                  {children.length > 0 && (
                    <div class="tree">
                      <span>Children</span>
                      {children.map((p) => <button key={p} onClick={() => go(p)}><Art id={p} kind="whole" />{lineage(p).name}</button>)}
                    </div>
                  )}
                  <p class="hand-note">{where(l.traits, l.id)}{e.extinctions > 0 && ` Lost ${e.extinctions === 1 ? 'once' : `${e.extinctions} times`}. Don’t do that again.`}</p>
                  {l.id !== 'yam' && <button class="btn red" onClick={() => { audio.paper(); S.poster = l.id; bump() }}>Print its seed packet</button>}
                </>
              ) : <p class="hand-note">Nothing recorded yet. Inherit a farm and dig something up.</p>}
            </div>
          </div>
        )}
        {open.tab === 'combos' && (
          <div class="page glossary">
            <h2>Good neighbours</h2>
            <p class="hand-note">{S.ledger.combos.length} of {COMBOS.length} found. Plant one next to the other. Pays once per harvest.</p>
            <ul>{COMBOS.map((c) => {
              const k = S.ledger.combos.includes(c.id)
              return <li key={c.id} class={k ? '' : 'unfound'}><span class="pair"><TraitIcon t={c.pair[0]} size={24} />{k ? <TraitIcon t={c.pair[1]} size={24} /> : <span class="ticon mystery">?</span>}</span><span><b>{k ? c.name : 'Not yet found'}</b>{k ? <>{TRAITS[c.pair[0]].name} beside {TRAITS[c.pair[1]].name}: {c.text}<em>{c.quip}</em></> : `${TRAITS[c.pair[0]].name} gets on well with something.`}</span></li>
            })}</ul>
          </div>
        )}
        {open.tab === 'traits' && (
          <div class="page glossary">
            <h2>Traits, and what they get away with</h2>
            <ul>{(Object.keys(TRAITS) as TraitId[]).map((t) => <li key={t}><TraitIcon t={t} size={28} /><span><b>{TRAITS[t].name}</b>{TRAITS[t].text}</span></li>)}</ul>
            <h2>Altitude</h2>
            <ul>{zones(run?.farm ?? 'terraces').map((z) => <li key={z.name}><span><b>{z.alt}, {z.name}</b>{z.rule}. {z.short}.</span></li>)}</ul>
            <h2>Special plots</h2>
            <ul>{(Object.keys(SOILS) as SoilId[]).map((s) => <li key={s}><span class="ticon" style={{ background: SOILS[s].color, color: '#120f12' }}><Glyph d={SOILS[s].icon} size={28} /></span><span><b>{SOILS[s].name}</b>{SOILS[s].text}</span></li>)}</ul>
          </div>
        )}
        {open.tab === 'relics' && (
          <div class="page glossary">
            <h2>Relics, allegedly</h2>
            <ul>{(Object.keys(RELICS) as RelicId[]).map((r) => <li key={r} class={run?.relics.includes(r) ? 'have' : ''}><RelicIcon r={r} size={28} /><span><b>{RELICS[r].name}</b>{RELICS[r].text}<em>{RELICS[r].quip}</em></span></li>)}</ul>
          </div>
        )}
      </div>
    </Sheet>
  )
}
