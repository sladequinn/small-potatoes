import { useEffect, useRef, useState } from 'preact/hooks'
import { audio } from '../audio/audio.ts'
import { lineage } from '../game/lineage.ts'
import { maker } from '../game/rng.ts'
import { C, canvas, speckle } from '../render/ink.ts'
import { drawTuber } from '../render/tuber.ts'
import { newFarm, resumeRun } from './actions.ts'
import { Art } from './bits.tsx'
import { bump, discoveredCount, fmt, S, savedRun } from './store.ts'

/** The logo is printed, not typeset: ink plates, dropouts and a stamp, on one canvas. */
function printLogo(target: HTMLCanvasElement) {
  const W = 1500
  const H = 800
  const r = maker(3)
  const g = target.getContext('2d')!
  target.width = W
  target.height = H
  const face = (px: number) => `${px}px "Saira Stencil One"`
  const plate = (draw: (c: CanvasRenderingContext2D) => void, color: string, wear: number) => {
    const [c, x] = canvas(W, H)
    x.fillStyle = color
    draw(x)
    x.globalCompositeOperation = 'destination-out'
    speckle(x, 0, 0, W, H, wear, r, '#000', 5)
    for (let i = 0; i < wear / 26; i++) {
      const px = r() * W
      const py = r() * H
      x.save()
      x.translate(px, py)
      x.rotate(-0.12 + r() * 0.1)
      x.fillRect(0, 0, 40 + r() * 190, 0.8 + r() * 2.2)
      x.restore()
    }
    return c
  }
  const fit = (x: CanvasRenderingContext2D, s: string, w: number) => {
    x.font = face(100)
    return (100 * w) / x.measureText(s).width
  }
  // "P" + tuber + "TATOES", all on one baseline.
  const word = (x: CanvasRenderingContext2D, dx: number, dy: number) => {
    const fs = fit(x, 'P0TATOES', 1390) * 0.985
    x.font = face(fs)
    x.save()
    x.translate(56 + dx, 640 + dy)
    x.scale(1, 1.42)
    const p = x.measureText('P').width
    const o = x.measureText('O').width
    x.fillText('P', 0, 0)
    x.fillText('TATOES', p + o * 1.04, 0)
    x.restore()
    return { ox: 56 + p + o * 0.52, h: fs * 1.42 * 0.7, o }
  }
  const small = (x: CanvasRenderingContext2D, dx: number, dy: number) => {
    const fs = fit(x, 'SMALL', 560)
    x.font = face(fs)
    x.save()
    x.translate(64 + dx, 262 + dy)
    x.scale(1, 1.1)
    x.fillText('SMALL', 0, 0)
    x.restore()
  }
  g.drawImage(plate((x) => { small(x, 11, 12); word(x, 13, 14) }, C.ink, 500), 0, 0)
  g.drawImage(plate((x) => { small(x, 5, 5); word(x, 6, 7) }, C.red, 900), 0, 0)
  let m = { ox: 0, h: 0, o: 0 }
  g.drawImage(plate((x) => { small(x, 0, 0); m = word(x, 0, 0) }, C.paper, 2300), 0, 0)

  g.save()
  g.translate(m.ox + 4, 640 - m.h * 0.5)
  g.rotate(-1.2)
  drawTuber(g, { ...lineage('leona').genes, shape: 'pinecone', pattern: 'spectacled', eyes: 12 }, m.h * 0.5)
  g.restore()

  const stamp = plate((x) => {
    x.translate(1096, 186)
    x.rotate(-0.13)
    x.fillRect(-300, -88, 600, 176)
    x.globalCompositeOperation = 'destination-out'
    x.lineWidth = 6
    x.strokeRect(-282, -70, 564, 140)
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.font = face(97)
    x.fillText('NOT A YAM.', 0, 8, 510)
    x.setTransform(1, 0, 0, 1, 0, 0)
  }, '#d3222f', 2400)
  // Paper shows through the cut letters so the badge reads over any sky.
  g.save()
  g.translate(1096, 186)
  g.rotate(-0.13)
  g.fillStyle = C.paper
  g.fillRect(-296, -84, 592, 168)
  g.restore()
  g.drawImage(stamp, 0, 0)
}

export function Logo() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => { if (ref.current) printLogo(ref.current) }, [])
  return <h1 class="logo"><canvas ref={ref} role="img" aria-label="Small Potatoes. Not a yam." /></h1>
}

export function Title() {
  const [saved] = useState(savedRun)
  const known = discoveredCount()
  const heir = S.ledger.heirloom?.lin
  return (
    <main class="title">
      <Logo />
      <p class="premise">You inherited a crumbling farm on the side of a mountain. Grow potatoes with names. Ruin a corporation that calls everything a yam.</p>
      <div class="title-buttons">
        {saved && <button class="btn red big" data-autofocus onClick={resumeRun}>Continue<small>Season {saved.season}, quota {fmt(saved.quota)}</small></button>}
        <button class={`btn ${saved ? 'paper' : 'red'} big`} onClick={newFarm}>{saved ? 'New farm' : 'Inherit the farm'}<small>{saved ? 'Abandons the current one' : 'Eight seasons, one mountain'}</small></button>
        {known > 0 && <button class="btn slate big" onClick={() => { audio.wake(); audio.paper(); S.ledgerOpen = { tab: 'lineages', id: '' }; bump() }}>Tuber Ledger<small>{known} lineages recorded</small></button>}
      </div>
      {heir && <p class="heir"><Art id={heir.id} kind="whole" /><span>The last farmer left you <b>{heir.name}</b>. It’ll be in your first hand.</span></p>}
      {S.ledger.bestHarvest > 0 && <p class="records">Best harvest {fmt(S.ledger.bestHarvest)}{S.ledger.justice > 0 && `. Botanical Justice served ${S.ledger.justice === 1 ? 'once' : `${S.ledger.justice} times`}`}</p>}
    </main>
  )
}
