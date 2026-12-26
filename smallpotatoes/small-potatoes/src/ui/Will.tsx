import { TRAITS } from '../game/data.ts'
import { lineage } from '../game/lineage.ts'
import type { Run } from '../game/types.ts'
import { bequeath } from './actions.ts'
import { Art } from './bits.tsx'
import { S } from './store.ts'

/** One living hybrid can go to whoever farms next. */
export function Will({ run }: { run: Run }) {
  const alive = [...new Set(Object.values(run.seeds))].map(lineage).filter((l) => l.gen > 0).sort((a, b) => b.yield * b.flavor - a.yield * a.flavor)
  const chosen = S.ledger.heirloom?.lin
  return (
    <section class="will">
      <h3>Last will and tuber</h3>
      {!alive.length && !chosen && <p>You have no hybrids to pass on. Breed one next time, and the farmer after you starts with it.</p>}
      {!alive.length && chosen && <p><b>{chosen.name}</b> is still in the family. The next farmer starts with it.</p>}
      {alive.length > 0 && <>
        <p>{chosen ? <>The next farmer starts with <b>{chosen.name}</b>.{alive.length > 1 || alive[0].id !== chosen.id ? ' You can change your mind.' : ''}</> : 'Pick one hybrid. The next farmer starts with it.'}</p>
        <div class="heirs">
          {alive.map((l) => (
            <button key={l.id} class={chosen?.id === l.id ? 'on' : ''} aria-pressed={chosen?.id === l.id} onClick={() => bequeath(l.id)}>
              <Art id={l.id} kind="whole" /><span><b>{l.name}</b><small>{l.yield} × {l.flavor}. {l.traits.map((t) => TRAITS[t].name).join(', ')}</small></span>
            </button>
          ))}
        </div>
      </>}
    </section>
  )
}
