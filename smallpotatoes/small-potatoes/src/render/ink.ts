import { maker } from '../game/rng.ts'

export const C = {
  ink: '#120f12', slate: '#171a21', slate2: '#232833', indigo: '#1b3454', indigo2: '#2c5580',
  ice: '#a9c7d6', snow: '#e4ebe6', ochre: '#c8792b', ochre2: '#dda253', terra: '#9c4327', terra2: '#6e2a1b',
  red: '#b3202c', red2: '#7d1420', paper: '#eadfc4', moss: '#6d7434', moss2: '#3f4a2a',
  purple: '#b026ff', gold: '#ffd21f', yam: '#ff6a00', beige: '#e8d8b4',
}

export type Ctx = CanvasRenderingContext2D
export type Pt = [number, number]

export function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return [c, c.getContext('2d')!]
}

export function trace(ctx: Ctx, pts: Pt[], close = true) {
  ctx.beginPath()
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  if (close) ctx.closePath()
}

/** A line cut with a gouge: tapered at both ends, never quite straight. */
export function gouge(ctx: Ctx, pts: Pt[], w: number, r: () => number, color: string) {
  if (pts.length < 2) return
  const l: Pt[] = []
  const rr: Pt[] = []
  pts.forEach(([x, y], i) => {
    const [ax, ay] = pts[Math.max(0, i - 1)]
    const [bx, by] = pts[Math.min(pts.length - 1, i + 1)]
    const d = Math.hypot(bx - ax, by - ay) || 1
    const t = i / (pts.length - 1)
    const k = w * 0.5 * (Math.sin(Math.PI * t) * 0.85 + 0.15) * (0.7 + r() * 0.6)
    const nx = (-(by - ay) / d) * k
    const ny = ((bx - ax) / d) * k
    l.push([x + nx, y + ny])
    rr.unshift([x - nx, y - ny])
  })
  trace(ctx, [...l, ...rr])
  ctx.fillStyle = color
  ctx.fill()
}

/** Outline with uneven weight, as if the block had been carved around the shape. */
export function carvedOutline(ctx: Ctx, pts: Pt[], w: number, r: () => number, color = C.ink) {
  const n = pts.length
  let cx = 0
  let cy = 0
  for (const [x, y] of pts) {
    cx += x / n
    cy += y / n
  }
  const phase = r() * 6
  const outer = pts.map(([x, y], i): Pt => {
    const d = Math.hypot(x - cx, y - cy) || 1
    const heavy = 0.65 + 0.55 * Math.max(0, Math.sin((i / n) * Math.PI * 2 + 0.3)) + 0.18 * Math.sin(i * 1.7 + phase) + r() * 0.22
    return [x + ((x - cx) / d) * w * heavy, y + ((y - cy) / d) * w * heavy]
  })
  ctx.beginPath()
  outer.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.closePath()
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill('evenodd')
}

/** Halftone screen: `tone` returns 0..1 coverage at a point. Draws into the current clip. */
export function halftone(
  ctx: Ctx, x0: number, y0: number, w: number, h: number, cell: number, angle: number,
  color: string, tone: (x: number, y: number) => number,
) {
  const s = Math.sin(angle)
  const c = Math.cos(angle)
  const R = Math.hypot(w, h) / 2
  const cx = x0 + w / 2
  const cy = y0 + h / 2
  ctx.fillStyle = color
  ctx.beginPath()
  const n = Math.ceil(R / cell)
  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      const x = cx + (i * c - j * s) * cell
      const y = cy + (i * s + j * c) * cell
      if (x < x0 - cell || y < y0 - cell || x > x0 + w + cell || y > y0 + h + cell) continue
      const t = tone(x, y)
      if (t <= 0.03) continue
      const rad = cell * Math.sqrt(Math.min(1, t)) * 0.66
      ctx.moveTo(x + rad, y)
      ctx.arc(x, y, rad, 0, 6.283)
    }
  }
  ctx.fill()
}

/** Pinholes and dropouts where the drum missed the paper. */
export function speckle(ctx: Ctx, x: number, y: number, w: number, h: number, n: number, r: () => number, color: string, max = 1.6) {
  ctx.fillStyle = color
  ctx.beginPath()
  for (let i = 0; i < n; i++) {
    const s = 0.3 + r() * r() * max
    ctx.rect(x + r() * w, y + r() * h, s * (0.6 + r()), s)
  }
  ctx.fill()
}

export function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16)
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)))
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`
}

/** Paper-grain tile used by both the DOM panels and the stage. */
export function grainTile(size = 220, dark = false): string {
  const [c, g] = canvas(size, size)
  const r = maker(9)
  const img = g.createImageData(size, size)
  for (let i = 0; i < img.data.length; i += 4) {
    const v = r()
    const on = v > 0.55
    const t = on ? 255 : 0
    img.data[i] = img.data[i + 1] = img.data[i + 2] = t
    img.data[i + 3] = (on ? (v - 0.55) * (dark ? 34 : 60) : (0.55 - v) * (dark ? 60 : 42)) | 0
  }
  g.putImageData(img, 0, 0)
  g.lineWidth = 0.5
  for (let i = 0; i < 70; i++) {
    const x = r() * size
    const y = r() * size
    const a = r() * 6.28
    g.strokeStyle = r() > 0.5 ? 'rgba(255,255,255,.13)' : 'rgba(30,15,5,.13)'
    g.beginPath()
    g.moveTo(x, y)
    g.quadraticCurveTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5, x + Math.cos(a + 0.6) * 11, y + Math.sin(a + 0.6) * 11)
    g.stroke()
  }
  return c.toDataURL()
}
