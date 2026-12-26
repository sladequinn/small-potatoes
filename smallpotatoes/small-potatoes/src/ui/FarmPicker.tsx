import { FARM_IDS, FARMS, SEASONS } from '../game/data.ts'
import { geometry } from '../game/engine.ts'
import type { FarmId } from '../game/types.ts'
import { audio } from '../audio/audio.ts'
import { startRun } from './actions.ts'
import { Art, Sheet } from './bits.tsx'
import { bump, S } from './store.ts'

const TINT = ['#a9c7d6', '#c8792b', '#6d7434']
function Plan({ id }: { id: FarmId }) {
  const g = geometry(id)
  return (
    <svg class="plan" viewBox="-66 0 132 66" aria-hidden="true">
      {g.x.map((x, p) => <rect key={p} x={x * 22 - 9.5} y={g.row[p] * 22 + 2} width="19" height="17" rx="2" fill={g.row[p] === 2 && FARMS[id].valley === 3 ? '#2c5580' : TINT[g.row[p]]} stroke="#120f12" stroke-width="2.500" />)}
    </svg>
  )
}

export function FarmPicker() {
  const close = () => {
    audio.click()
    S.pickingFarm = false
    bump()
  }
  const h = S.ledger.heirloom
  return (
    <Sheet label="Choose a farm" class="dark picker-sheet" onClose={close}>
      <div class="picker">
        <header>
          <h2>Which farm did you inherit?</h2>
          <button class="btn slate" onClick={close}>Back</button>
        </header>
        {h && <p class="heir"><Art id={h.lin.id} kind="whole" /><span><b>{h.lin.name}</b> comes with you. The last farmer insisted.</span></p>}
        <div class="farms">
          {FARM_IDS.map((id, i) => {
            const f = FARMS[id]
            const best = S.ledger.farms[id]
            return (
              <button key={id} class="farm" data-autofocus={i === 0 || undefined} onClick={() => startRun(id)}>
                <Plan id={id} />
                <span class="farm-body">
                  <b>{f.name}</b>
                  <em>{f.pitch}</em>
                  <span class="farm-rules">{f.rules.map((r) => <span key={r}>{r}</span>)}</span>
                  <small>{!best ? 'Never farmed' : best >= SEASONS ? `Survived. Best: season ${best}` : `Best: season ${best}`}</small>
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </Sheet>
  )
}
