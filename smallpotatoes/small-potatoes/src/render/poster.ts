import { TRAITS } from '../game/data.ts'
import { lineage } from '../game/lineage.ts'
import { maker } from '../game/rng.ts'
import { C, canvas, halftone, speckle, type Ctx } from './ink.ts'
import { drawCluster, drawFoliage, drawSlice, drawTuber } from './tuber.ts'

const W = 1080
const H = 1350
const display = (px: number) => `${px}px "Saira Stencil One"`
const body = (px: number, w = 400, style = '') => `${style} ${w} ${px}px "Zilla Slab"`

function wrap(g: Ctx, text: string, x: number, y: number, width: number, lead: number, max = 9) {
  const lines: string[] = ['']
  for (const word of text.split(' ')) {
    const next = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word
    if (g.measureText(next).width <= width) lines[lines.length - 1] = next
    else lines.push(word)
  }
  lines.slice(0, max).forEach((l, i) => g.fillText(l, x, y + i * lead))
  return y + Math.min(lines.length, max) * lead
}

/** A two-drum riso seed packet for one variety, big enough to post or print. */
export function paintPoster(id: string): HTMLCanvasElement {
  const l = lineage(id)
  const r = maker(l.genes.seed + 41)
  const hot = l.mutated || l.rarity === 'rare'
  const [c, g] = canvas(W, H)
  const sky = hot ? '#2a1440' : l.gen ? C.red : C.indigo
  const dots = hot ? C.purple : l.gen ? C.red2 : C.indigo2

  g.fillStyle = C.paper
  g.fillRect(0, 0, W, H)
  g.save()
  g.beginPath()
  g.rect(46, 46, W - 92, 800)
  g.clip()
  g.fillStyle = sky
  g.fillRect(0, 0, W, 900)
  halftone(g, 0, 0, W, 860, 15, 0.42, dots, (_, y) => 0.12 + (y / 860) * 0.75)
  g.fillStyle = hot ? C.gold : C.ochre2
  g.beginPath()
  g.arc(W / 2, 400, 300, 0, 7)
  g.fill()
  halftone(g, W / 2 - 300, 100, 600, 600, 13, 1.1, hot ? '#ff9a3c' : C.ochre, (x, y) => (Math.hypot(x - W / 2, y - 400) > 296 ? 0 : (y - 100) / 760))
  g.save()
  g.translate(W / 2, 470)
  g.scale(1.22, 1.22)
  drawFoliage(g, l.genes, 310)
  g.restore()
  g.save()
  g.translate(W / 2, 440)
  g.scale(1.45, 1.45)
  drawCluster(g, l.genes, 480, 270)
  g.restore()
  g.save()
  g.translate(W / 2 - 14, 660)
  g.rotate(-0.13)
  drawTuber(g, l.genes, 190)
  g.restore()
  g.save()
  g.translate(890, 720)
  drawSlice(g, l.genes, 96)
  g.restore()
  g.restore()

  g.fillStyle = C.ink
  g.fillRect(46, 838, W - 92, 14)
  g.strokeStyle = C.ink
  g.lineWidth = 10
  g.strokeRect(46, 46, W - 92, H - 92)

  let size = 128
  g.font = display(size)
  const nameW = g.measureText(l.name).width
  if (nameW > W - 170) g.font = display((size = Math.floor((size * (W - 170)) / nameW)))
  g.textBaseline = 'alphabetic'
  const base = 870 + size * 0.86
  // Second drum, a touch out of register.
  g.fillStyle = hot ? C.purple : C.ochre2
  g.fillText(l.name, 86, base + 6)
  g.fillStyle = hot ? '#2a1440' : C.red
  g.fillText(l.name, 80, base)
  g.fillStyle = C.ink
  g.font = body(33, 400, 'italic')
  let y = wrap(g, `${l.sci}, ${l.gloss}`, 82, base + 62, W - 164, 38, 2)
  g.font = body(31, 400)
  y = wrap(g, l.blurb, 82, y + 10, W - 164, 38, 4)

  const foot = H - 150
  const stat = (x: number, label: string, v: number, bg: string, fg: string) => {
    g.fillStyle = C.ink
    g.fillRect(x - 5, foot - 5, 140, 84)
    g.fillStyle = bg
    g.fillRect(x, foot, 130, 74)
    g.fillStyle = fg
    g.font = display(42)
    g.fillText(String(v), x + 12, foot + 45)
    g.font = body(21, 600)
    g.fillText(label, x + 13, foot + 66)
  }
  stat(82, 'Yield', l.yield, C.ochre2, C.ink)
  stat(228, 'Flavor', l.flavor, C.red, '#fff3dc')
  l.traits.slice(0, 3).forEach((t, i) => {
    const step = 82 / Math.max(2, l.traits.length)
    const yy = foot - 6 + i * step
    g.save()
    g.translate(386, yy)
    g.scale((step - 5) / 24, (step - 5) / 24)
    g.fillStyle = C.red2
    g.fill(new Path2D(TRAITS[t].icon), 'evenodd')
    g.restore()
    g.fillStyle = C.ink
    g.font = body(l.traits.length > 2 ? 25 : 29, 700)
    g.textBaseline = 'middle'
    g.fillText(TRAITS[t].name, 390 + step, yy + step / 2 - 1)
    g.textBaseline = 'alphabetic'
  })

  g.save()
  g.translate(W - 226, foot + 34)
  g.rotate(-0.09)
  g.fillStyle = C.red
  g.fillRect(-138, -44, 276, 88)
  g.strokeStyle = C.paper
  g.lineWidth = 4
  g.strokeRect(-129, -35, 258, 70)
  g.fillStyle = C.paper
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = display(43)
  g.fillText('NOT A YAM.', 0, 4, 240)
  g.restore()
  g.save()
  g.translate(82, 122)
  g.fillStyle = C.paper
  g.font = display(38)
  g.fillText('SMALL POTATOES', 0, 0)
  g.font = body(25, 600)
  g.fillText(l.gen ? (l.parents ? `${lineage(l.parents[0]).name} × ${lineage(l.parents[1]).name}` : 'Hybrid seed') : 'Heirloom seed', 1, 34)
  g.restore()

  speckle(g, 0, 0, W, H, 2600, r, 'rgba(234,223,196,.75)', 4)
  speckle(g, 0, 0, W, H, 900, r, 'rgba(18,15,18,.35)', 3)
  return c
}
