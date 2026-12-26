import { useState } from 'preact/hooks'
import { audio } from '../audio/audio.ts'
import { abandon, toTitle } from './actions.ts'
import { Sheet } from './bits.tsx'
import { bump, S, save, setSettings } from './store.ts'

export function Menu() {
  const [sure, setSure] = useState(false)
  const close = () => {
    audio.click()
    S.menuOpen = false
    bump()
  }
  const s = S.settings
  const [again, setAgain] = useState(false)
  return (
    <Sheet label="Menu" class="dark" onClose={close}>
      <div class="menu">
        <h2>Menu</h2>
        <label class="slider"><span>Sound</span><input type="range" min="0" max="1" step="0.05" value={s.volume} onInput={(e) => setSettings({ volume: Number(e.currentTarget.value) })} onChange={() => audio.chime(4, 0.4)} /></label>
        <label class="check"><input type="checkbox" checked={s.music} onChange={(e) => setSettings({ music: e.currentTarget.checked })} /><span>Music and wind</span></label>
        <label class="check"><input type="checkbox" checked={s.calm} onChange={(e) => setSettings({ calm: e.currentTarget.checked })} /><span>Calm mode: no screen shake or flashes</span></label>
        <div class="rules">
          <h3>How a harvest scores</h3>
          <p>Harvest <b>climbs uphill</b>: Valley, then Mid-Slope, then Freeze Line. Every plant adds <b class="yv">Yield</b> and <b class="fv">Flavor</b>. Your score is one times the other, so anything that multiplies wants to go last.</p>
          <p>Two <b>different</b> varieties side by side give each other +1 Flavor, and sometimes a hybrid seed. Hybrids keep their Flavor when Big Yam dulls the town’s palate.</p>
          <p>Seeds come back to your bag after each harvest. Plants that <b>die</b> don’t. Lose the last one and that variety is gone.</p>
          <p>Most things can be tapped. <button class="link" disabled={again} onClick={() => { audio.paper(); S.ledger.seen = []; S.taught = ''; setAgain(true); save(); bump() }}>{again ? 'You’ll see the tips again as you play' : 'Show me the tips again'}</button></p>
          <p class="keys"><kbd>1</kbd>–<kbd>8</kbd> pick a seed <kbd>Space</kbd> harvest <kbd>C</kbd> compost <kbd>L</kbd> ledger <kbd>Esc</kbd> close</p>
        </div>
        <div class="row">
          <button class="btn red big" data-autofocus onClick={close}>Back to the farm</button>
          <button class="btn paper big" onClick={toTitle}>Save and quit</button>
          {sure ? <button class="btn slate big" onClick={abandon}>Yes, abandon it</button> : <button class="btn slate big" onClick={() => setSure(true)}>Abandon farm</button>}
        </div>
      </div>
    </Sheet>
  )
}
