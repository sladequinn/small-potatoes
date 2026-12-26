import { maker } from '../game/rng.ts'
import { lineage } from '../game/lineage.ts'
import type { Genes } from '../game/types.ts'
import { C, canvas, carvedOutline, gouge, halftone, shade, speckle, trace, type Ctx, type Pt } from './ink.ts'

function silhouette(g: Genes, R: number): Pt[] {
  const r = maker(g.seed)
  const ph = [r() * 6.28, r() * 6.28, r() * 6.28]
  const N = 84
  const pts: Pt[] = []
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2
    let k = 1 + 0.045 * Math.sin(2 * a + ph[0]) + 0.035 * Math.sin(3 * a + ph[1]) + 0.018 * Math.sin(7 * a + ph[2]) + (r() - 0.5) * 0.018
    let sx = 1
    let sy = 1
    let bend = 0
    switch (g.shape) {
      case 'round': sx = 0.94; sy = 0.88; break
      case 'oblong': sx = 1.1; sy = 0.76; break
      case 'finger': sx = 1.28; sy = 0.52; bend = 0.2; break
      case 'pinecone': sx = 1.1; sy = 0.78; k += 0.085 * Math.abs(Math.sin(a * 5.5 + ph[0])) - 0.02; break
      case 'horn': sx = 1.22; sy = 0.5 + 0.16 * Math.cos(a); bend = -0.62; break
      case 'paw': {
        sx = 1.02; sy = 0.84
        const up = Math.max(0, -Math.sin(a))
        k += up * 0.17 * Math.pow(Math.abs(Math.cos(a * 4)), 0.6) - up * 0.03
        break
      }
      case 'taper': {
        const c = Math.cos(a)
        sx = 1.3; sy = 0.6
        k *= 1 - 0.18 * Math.pow(Math.abs(c), 6)
        sy *= 1 - 0.32 * c * c
        bend = 0.1
        break
      }
    }
    const x = Math.cos(a) * k * sx
    const y = Math.sin(a) * k * sy + bend * (x * x - 0.45)
    pts.push([x * R, y * R])
  }
  return pts
}

/** Print one tuber centred at the origin. R is roughly half its width. */
export function drawTuber(ctx: Ctx, g: Genes, R: number, opt: { flat?: string } = {}) {
  const pts = silhouette(g, R)
  const r = maker(g.seed + 7)
  const u = R / 50
  if (opt.flat) {
    trace(ctx, pts)
    ctx.fillStyle = opt.flat
    ctx.fill()
    return
  }
  let top = 1e9, bottom = -1e9, left = 1e9, right = -1e9
  for (const [x, y] of pts) {
    top = Math.min(top, y); bottom = Math.max(bottom, y); left = Math.min(left, x); right = Math.max(right, x)
  }

  // Colour plates sit slightly off the key block.
  ctx.save()
  ctx.translate(1.6 * u, 1.2 * u)
  trace(ctx, pts)
  ctx.fillStyle = g.skin
  ctx.fill()
  ctx.clip()

  const eyes: Pt[] = []
  for (let i = 0; i < g.eyes * 9 && eyes.length < g.eyes; i++) {
    const a = r() * 6.28
    const d = Math.sqrt(r()) * 0.78
    const src = pts[Math.floor((a / 6.2832) * pts.length)]
    const e: Pt = [src[0] * d, src[1] * d + (g.shape === 'horn' ? -R * 0.22 * (1 - d) : 0)]
    if (eyes.every(([x, y]) => Math.hypot(x - e[0], y - e[1]) > R * (g.shape === 'pinecone' ? 0.25 : 0.36))) eyes.push(e)
  }

  ctx.fillStyle = g.skin2
  if (g.pattern === 'spectacled') {
    for (const [x, y] of eyes) {
      const s = R * (0.13 + r() * 0.1)
      const blob: Pt[] = Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * 6.283
        const k = s * (0.8 + r() * 0.45)
        return [x + Math.cos(a) * k * 1.45, y + Math.sin(a) * k]
      })
      trace(ctx, blob)
      ctx.fill()
    }
  } else if (g.pattern === 'splash') {
    const blob: Pt[] = Array.from({ length: 30 }, (_, i) => {
      const a = (i / 30) * 6.283
      const k = R * (0.72 + 0.16 * Math.sin(a * 5 + g.seed) + r() * 0.1)
      return [R * 0.62 + Math.cos(a) * k, -R * 0.1 + Math.sin(a) * k]
    })
    trace(ctx, blob)
    ctx.fill()
    for (let i = 0; i < 9; i++) {
      ctx.beginPath()
      ctx.arc(-R * 0.6 * r(), (r() - 0.5) * R, R * (0.02 + r() * 0.05), 0, 7)
      ctx.fill()
    }
  } else if (g.pattern === 'bands') {
    for (let i = -3; i <= 3; i++) {
      const x = i * R * 0.36 + R * 0.08
      gouge(ctx, Array.from({ length: 9 }, (_, j): Pt => [x + Math.sin(j / 1.6) * R * 0.05 + (j - 4) * R * 0.03, top + ((bottom - top) * j) / 8]), R * 0.15, r, g.skin2)
    }
  }

  // Shadow plate.
  halftone(ctx, left, top, right - left, bottom - top, Math.max(2.1, 4.1 * u), 0.42, 'rgba(18,12,26,.78)', (x, y) => {
    const nx = (x - left) / (right - left)
    const ny = (y - top) / (bottom - top)
    return Math.max(0, (nx * 0.42 + ny * 1.05 - 0.78) * 1.25)
  })

  // Gouged highlights.
  for (let i = 0; i < 7; i++) {
    const y = top + (bottom - top) * (0.13 + i * 0.066)
    const x = left + (right - left) * (0.17 + Math.abs(i - 2) * 0.035 + r() * 0.04)
    const len = R * (0.62 - i * 0.07)
    gouge(ctx, Array.from({ length: 6 }, (_, j): Pt => [x + (len * j) / 5, y - Math.sin((j / 5) * 2.2) * R * 0.05]), 2.4 * u, r, shade(g.skin.startsWith('#') ? g.skin : '#888888', 0.5))
  }
  ctx.restore()

  // Key block: eyes and outline.
  ctx.save()
  trace(ctx, pts)
  ctx.clip()
  for (const [x, y] of eyes) {
    const w = R * (g.shape === 'pinecone' ? 0.17 : 0.125)
    gouge(ctx, Array.from({ length: 7 }, (_, j): Pt => {
      const t = j / 6 - 0.5
      return [x + t * w * 2, y - Math.cos(t * 3) * w * (g.shape === 'pinecone' ? 0.72 : 0.5) + w * 0.4]
    }), 3.6 * u, r, C.ink)
    ctx.fillStyle = C.ink
    ctx.beginPath()
    ctx.ellipse(x, y + w * 0.32, w * 0.3, w * 0.18, 0, 0, 7)
    ctx.fill()
  }
  speckle(ctx, left, top, right - left, bottom - top, 46, r, 'rgba(234,223,196,.5)', 1.7 * Math.max(0.6, u))
  ctx.restore()
  carvedOutline(ctx, pts, 3.1 * u, r)
}

/** A cut half, showing the flesh and its pigment ring. */
export function drawSlice(ctx: Ctx, g: Genes, R: number) {
  const r = maker(g.seed + 31)
  const oval = (k: number, j = 0.03): Pt[] => Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * 6.283
    const q = k * R * (1 + 0.035 * Math.sin(3 * a + g.seed) + (r() - 0.5) * j)
    return [Math.cos(a) * q, Math.sin(a) * q * 0.86]
  })
  const u = R / 30
  const rim = oval(1)
  trace(ctx, rim)
  ctx.fillStyle = g.skin
  ctx.fill()
  trace(ctx, oval(0.9))
  ctx.fillStyle = g.flesh
  ctx.fill()
  trace(ctx, oval(0.73, 0.09))
  ctx.fillStyle = g.ring
  ctx.fill()
  trace(ctx, oval(0.6, 0.12))
  ctx.fillStyle = g.flesh
  ctx.fill()
  // Pigment bleeds inward from the vascular ring in a few uneven tongues.
  for (let i = 0; i < 6; i++) {
    const a = r() * 6.283
    const reach = 0.12 + r() * 0.25
    gouge(ctx, [0.66, 0.5, 0.4, reach].map((k, j): Pt => [Math.cos(a + j * 0.16) * k * R, Math.sin(a + j * 0.16) * k * R * 0.86]), 6 * u * (0.4 + r()), r, g.ring)
  }
  ctx.save()
  trace(ctx, rim)
  ctx.clip()
  halftone(ctx, -R, -R, 2 * R, 2 * R, Math.max(2, 3 * u), 0.9, 'rgba(18,12,26,.5)', (x, y) => (x / R * 0.5 + y / R - 0.55) * 0.9)
  ctx.restore()
  carvedOutline(ctx, rim, 2.3 * u, r)
}

const LEAF: Pt[] = [[0, 0], [0.16, -0.2], [0.42, -0.27], [0.7, -0.17], [1, 0], [0.7, 0.16], [0.42, 0.24], [0.16, 0.16]]

/** The leafy part above ground, rooted at the origin and growing up to height h. */
export function drawFoliage(ctx: Ctx, g: Genes, h: number) {
  const r = maker(g.seed + 77)
  const stems = 3
  const leaf = (x: number, y: number, a: number, s: number, c: string) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(a)
    const pts = LEAF.map(([px, py]): Pt => [px * s * (0.94 + r() * 0.12), py * s * 1.25 * (0.9 + r() * 0.2)])
    ctx.save()
    ctx.translate(s * 0.04, s * 0.05)
    trace(ctx, pts)
    ctx.fillStyle = c
    ctx.fill()
    ctx.restore()
    carvedOutline(ctx, pts, s * 0.055, r)
    gouge(ctx, [[s * 0.08, 0], [s * 0.4, -s * 0.02], [s * 0.86, 0]], s * 0.07, r, C.ink)
    ctx.restore()
  }
  const yam = g.shape === 'taper'
  const tips: Pt[] = []
  const drawn: (() => void)[] = []
  for (let i = 0; i < stems; i++) {
    const lean = (i - 1) * (0.34 + r() * 0.1)
    const H = h * (i === 1 ? 0.86 : 0.64 + r() * 0.1)
    const spine = Array.from({ length: 6 }, (_, j): Pt => {
      const t = j / 5
      return [Math.sin(lean) * H * t * (0.7 + t * 0.5), -H * t]
    })
    gouge(ctx, spine, h * 0.075, r, C.ink)
    gouge(ctx, spine, h * 0.035, r, C.moss)
    for (let j = 1; j < 5; j++) {
      const [x, y] = spine[j]
      const s = h * (0.34 - j * 0.03) * (yam ? 1.15 : 1)
      const c = (i + j) % 2 ? C.moss : r() > 0.5 ? '#8a8a3c' : C.moss2
      drawn.push(() => leaf(x, y, -0.35 - r() * 0.4, s, c), () => leaf(x, y, Math.PI + 0.35 + r() * 0.4, s, c))
    }
    tips.push(spine[5])
  }
  drawn.forEach((f) => f())
  tips.forEach(([x, y], i) => {
    if (i === 0 && g.seed % 2) return
    const s = h * 0.12
    const petals: Pt[] = Array.from({ length: 20 }, (_, k) => {
      const a = (k / 20) * 6.283
      const q = s * (yam ? 1.1 + 0.1 * Math.cos(5 * a) : k % 4 < 2 ? 1.25 : 0.72)
      return [x + Math.cos(a) * q, y + Math.sin(a) * q]
    })
    trace(ctx, petals)
    ctx.fillStyle = g.flower
    ctx.fill()
    carvedOutline(ctx, petals, h * 0.018, r)
    ctx.fillStyle = yam ? '#7a2d8a' : C.gold === g.flower ? C.red : C.ochre
    ctx.beginPath()
    ctx.arc(x, y, s * 0.34, 0, 7)
    ctx.fill()
  })
}

/** The cluster of tubers hanging in the soil cutaway, rooted at the origin. */
export function drawCluster(ctx: Ctx, g: Genes, w: number, h: number) {
  const r = maker(g.seed + 5)
  const spots: [number, number, number, number][] = [[-0.27, 0.44, 0.215, -0.35], [0.28, 0.4, 0.2, 0.4], [0.01, 0.66, 0.245, 0.08]]
  const s = Math.min(w, h * 1.35)
  for (const [x, y] of spots) {
    gouge(ctx, Array.from({ length: 6 }, (_, j): Pt => [(x * w * j) / 5 + Math.sin(j) * 2, (y * h * j) / 5 - h * 0.02]), s * 0.03, r, C.paper)
  }
  for (const [x, y, k, a] of spots) {
    ctx.save()
    ctx.translate(x * w, y * h)
    ctx.rotate(a)
    drawTuber(ctx, { ...g, seed: g.seed + Math.round(k * 100) }, s * k)
    ctx.restore()
  }
}

const cache = new Map<string, HTMLCanvasElement>()
const urls = new Map<string, string>()

function cached(key: string, w: number, h: number, draw: (c: Ctx) => void) {
  let c = cache.get(key)
  if (!c) {
    if (cache.size > 260) cache.clear()
    const made = canvas(w, h)
    c = made[0]
    draw(made[1])
    cache.set(key, c)
  }
  return c
}

export type Portrait = 'whole' | 'pair' | 'plate' | 'slice'

/** Lineage art as an image URL for the DOM: cards, ledger plates, packets. */
export function portraitUrl(id: string, kind: Portrait = 'pair'): string {
  const key = id + kind
  const hit = urls.get(key)
  if (hit) return hit
  const g = lineage(id).genes
  const [w, h] = kind === 'plate' ? [760, 720] : kind === 'whole' ? [400, 340] : kind === 'slice' ? [400, 360] : [300, 220]
  const [c, x] = canvas(w, h)
  if (kind === 'whole') {
    x.translate(w / 2, h / 2)
    drawTuber(x, g, 136)
  } else if (kind === 'slice') {
    x.translate(w / 2, h / 2)
    drawSlice(x, g, 180)
  } else if (kind === 'pair') {
    x.save()
    x.translate(126, 100)
    x.rotate(-0.16)
    drawTuber(x, g, 84)
    x.restore()
    x.translate(234, 158)
    drawSlice(x, g, 50)
  } else {
    x.save()
    x.translate(w * 0.5, h * 0.52)
    drawFoliage(x, g, 330)
    x.restore()
    x.save()
    x.translate(w * 0.5, h * 0.51)
    drawCluster(x, g, 520, 310)
    x.restore()
    x.translate(w * 0.87, h * 0.86)
    drawSlice(x, g, 74)
  }
  const url = c.toDataURL()
  urls.set(key, url)
  return url
}

/** Stage sprites, pre-printed at the exact size they are shown. */
export function plantSprite(id: string, w: number, h: number) {
  return cached(`p${id}|${w | 0}|${h | 0}`, w, h, (c) => {
    c.translate(w / 2, h * 0.985)
    drawFoliage(c, lineage(id).genes, h * 0.9)
  })
}
export function clusterSprite(id: string, w: number, h: number) {
  return cached(`c${id}|${w | 0}|${h | 0}`, w, h, (c) => {
    c.translate(w / 2, h * 0.02)
    drawCluster(c, lineage(id).genes, w * 0.92, h * 0.96)
  })
}
export function tuberSprite(id: string, R: number) {
  return cached(`t${id}|${R | 0}`, R * 3.2, R * 3, (c) => {
    c.translate(R * 1.6, R * 1.5)
    drawTuber(c, lineage(id).genes, R)
  })
}
