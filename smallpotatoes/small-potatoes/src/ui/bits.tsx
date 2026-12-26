import type { ComponentChildren } from 'preact'
import { useEffect, useRef } from 'preact/hooks'
import { RELICS, TRAITS } from '../game/data.ts'
import { lineage } from '../game/lineage.ts'
import type { RelicId, TraitId } from '../game/types.ts'
import { portraitUrl, type Portrait } from '../render/tuber.ts'
import { RELIC_ICONS } from './icons.ts'

export function Glyph({ d, size = 18 }: { d: string; size?: number }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path d={d} fill="currentColor" fill-rule="evenodd" /></svg>
}
export const TraitIcon = ({ t, size }: { t: TraitId; size?: number }) => <span class={`ticon t-${t}`}><Glyph d={TRAITS[t].icon} size={size} /></span>
export const RelicIcon = ({ r, size = 30 }: { r: RelicId; size?: number }) => <span class={`ricon tier${RELICS[r].tier}`}><Glyph d={RELIC_ICONS[r]} size={size} /></span>
export const Art = ({ id, kind = 'pair', alt = '' }: { id: string; kind?: Portrait; alt?: string }) => <img class="art" src={portraitUrl(id, kind)} alt={alt} draggable={false} />

/** A full-screen sheet. Traps nothing, but moves focus in so keyboard play keeps flowing. */
export function Sheet({ children, class: cls = '', label, onClose }: { children: ComponentChildren; class?: string; label: string; onClose?: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    ref.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true })
    return () => before?.focus?.({ preventScroll: true })
  }, [])
  return (
    <div class={`sheet ${cls}`} role="dialog" aria-modal="true" aria-label={label} ref={ref} onClick={(e) => onClose && e.target === e.currentTarget && onClose()}>
      {children}
    </div>
  )
}

export function SeedCard({ id, chip }: { id: string; chip?: string }) {
  const l = lineage(id)
  const one = l.traits.length === 1
  return (
    <>
      <span class="card-top">
        <b class="yv">{l.yield}</b>
        <b class="fv">{l.flavor}</b>
      </span>
      <Art id={id} />
      <span class="card-name" data-long={l.name.length > 11 || undefined}>{l.name}</span>
      <span class="card-traits">
        {l.traits.map((t) => (
          <span class="card-trait" key={t}><TraitIcon t={t} size={14} /><i>{TRAITS[t].name}</i></span>
        ))}
        {one && <small>{TRAITS[l.traits[0]].short}</small>}
        {id === 'yam' && <small>Valley only. Hide it behind 3 neighbours for 3 harvests.</small>}
      </span>
      {chip && <span class="card-chip">{chip}</span>}
    </>
  )
}
export const cardClass = (id: string) => {
  const l = lineage(id)
  return `card r-${l.rarity}${l.mutated ? ' mutated' : ''}`
}
