import { FARMS, zones } from '../game/data.ts'
import { geometry } from '../game/engine.ts'
import { maker } from '../game/rng.ts'
import type { FarmId } from '../game/types.ts'
import { C, canvas, carvedOutline, gouge, halftone, shade, speckle, trace, type Ctx, type Pt } from './ink.ts'

export interface Rect { x: number; y: number; w: number; h: number }

export interface Layout {
  W: number
  H: number
  dpr: number
  cx: number
  pw: number
  rowH: number
  field: Rect
  farm: FarmId
  /** Half-width of each terrace wall. */
  half: number[]
  plots: { x: number; top: number; soil: number; w: number; plant: number }[]
}

export function layoutFor(W: number, H: number, dpr: number, field: Rect, farm: FarmId): Layout {
  const geo = geometry(farm)
  const pw = Math.min(field.w / 5.25, 186, (field.h / 3) * 0.86)
  const rowH = Math.min(field.h / 3, pw * 1.95)
  const cx = field.x + field.w / 2
  const y0 = field.y + (field.h - rowH * 3)
  const plots = Array.from({ length: 12 }, (_, p) => {
    const row = geo.row[p]
    return {
      x: cx + geo.x[p] * pw,
      top: y0 + row * rowH + rowH * 0.47,
      soil: rowH * 0.35,
      w: pw * 0.9,
      plant: rowH * 0.45,
    }
  })
  const { sizes, shift } = FARMS[farm]
  const half = sizes.map((n, r) => (r === 2 ? Math.max(3.4, n / 2 + 0.6) : n / 2 + 0.47 + Math.abs(shift[r])) * pw)
  return { W, H, dpr, cx, pw, rowH, field, farm, half, plots }
}

function ridge(r: () => number, W: number, y: number, amp: number, n: number): Pt[] {
  const pts: Pt[] = []
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * W
    const peak = i % 2 ? -1 : 0.4
    pts.push([x + (r() - 0.5) * (W / n) * 0.6, y + peak * amp * (0.5 + r() * 0.7)])
    if (i < n) pts.push([x + (W / n) * (0.4 + r() * 0.2), y + amp * (r() - 0.6) * 0.5])
  }
  return pts
}

function stones(g: Ctx, x: number, y: number, w: number, h: number, size: number, tint: string, r: () => number) {
  g.save()
  g.beginPath()
  g.rect(x, y, w, h)
  g.clip()
  g.fillStyle = C.ink
  g.fillRect(x, y, w, h)
  for (let yy = y - size * r() * 0.5; yy < y + h; yy += size) {
    let xx = x - r() * size
    while (xx < x + w) {
      const sw = size * (0.8 + r() * 1.3)
      const j = () => (r() - 0.5) * size * 0.2
      const m = size * 0.07
      const pts: Pt[] = [
        [xx + m + j(), yy + m + size * 0.14], [xx + sw * 0.3, yy + m + j() * 0.5], [xx + sw * 0.8, yy + m + j() * 0.5], [xx + sw - m, yy + size * 0.24 + j()],
        [xx + sw - m + j() * 0.4, yy + size * 0.8], [xx + sw * 0.7, yy + size - m], [xx + sw * 0.2, yy + size - m], [xx + m, yy + size * 0.75 + j()],
      ]
      trace(g, pts)
      g.fillStyle = shade(tint, (r() - 0.62) * 0.5)
      g.fill()
      if (r() > 0.35) gouge(g, [[xx + sw * 0.2, yy + size * 0.27], [xx + sw * 0.5, yy + size * 0.2], [xx + sw * 0.78, yy + size * 0.28]], size * 0.1, r, shade(tint, 0.35))
      xx += sw
    }
  }
  halftone(g, x, y, w, h, Math.max(2.6, size * 0.2), 0.5, 'rgba(14,10,20,.72)', (_, py) => ((py - y) / h) * 0.75 - 0.12)
  g.restore()
}

function hut(g: Ctx, x: number, y: number, s: number, r: () => number) {
  const wall: Pt[] = [[x - s, y], [x - s * 0.96, y - s * 0.86], [x + s * 0.8, y - s * 0.94], [x + s * 0.86, y]]
  trace(g, wall)
  g.fillStyle = '#b4693a'
  g.fill()
  g.save()
  trace(g, wall)
  g.clip()
  halftone(g, x - s, y - s, s * 2, s, s * 0.09, 0.4, 'rgba(18,12,20,.6)', (px, py) => (px - x + s) / (s * 2) * 0.5 + (py - y + s) / s * 0.3 - 0.15)
  gouge(g, [[x - s * 0.5, y - s * 0.86], [x - s * 0.36, y - s * 0.6], [x - s * 0.46, y - s * 0.42], [x - s * 0.3, y - s * 0.2]], s * 0.07, r, C.ink)
  g.restore()
  carvedOutline(g, wall, s * 0.05, r)
  g.fillStyle = C.ink
  g.fillRect(x - s * 0.06, y - s * 0.58, s * 0.36, s * 0.58)
  g.fillStyle = C.ochre2
  g.fillRect(x + s * 0.48, y - s * 0.62, s * 0.2, s * 0.2)
  const roof: Pt[] = [[x - s * 1.2, y - s * 0.76], [x - s * 0.72, y - s * 1.46], [x - s * 0.1, y - s * 1.36], [x + s * 0.62, y - s * 1.5], [x + s * 1.08, y - s * 0.86]]
  trace(g, roof)
  g.fillStyle = C.red2
  g.fill()
  for (let i = 0; i < 9; i++) {
    const xx = x - s * 1.0 + i * s * 0.24
    gouge(g, [[xx * 0.8 + x * 0.2, y - s * 1.36], [xx * 0.9 + x * 0.1, y - s * 1.1], [xx, y - s * 0.84]], s * 0.07, r, i % 2 ? C.ink : C.red)
  }
  carvedOutline(g, roof, s * 0.05, r)
}

export function drawAlpaca(g: Ctx, x: number, y: number, s: number, blink: boolean, chew: number, color: string = C.paper) {
  const r = maker(4)
  const body: Pt[] = [
    [-0.62, -0.42], [-0.7, -0.7], [-0.5, -0.9], [-0.15, -0.88], [0.1, -0.92], [0.24, -1.1], [0.26, -1.42], [0.24, -1.62], [0.3, -1.86], [0.38, -1.66],
    [0.46, -1.68], [0.54, -1.86], [0.58, -1.62], [0.78, -1.48 + chew * 0.03], [0.8, -1.34 + chew * 0.05], [0.6, -1.28 + chew * 0.03], [0.56, -1.0], [0.5, -0.66], [0.4, -0.42],
  ]
  g.save()
  g.translate(x, y)
  g.scale(s, s)
  for (const lx of [-0.52, -0.34, 0.18, 0.34]) {
    g.fillStyle = C.ink
    g.fillRect(lx - 0.02, -0.5, 0.13, 0.5)
    g.fillStyle = color
    g.fillRect(lx + 0.015, -0.5, 0.06, 0.42)
  }
  trace(g, body)
  g.fillStyle = color
  g.fill()
  g.save()
  trace(g, body)
  g.clip()
  halftone(g, -0.8, -2, 1.8, 1.8, 0.075, 0.4, 'rgba(40,20,20,.55)', (px, py) => (py + 0.95) * 0.9 - px * 0.2)
  g.fillStyle = C.red
  g.fillRect(-0.4, -0.96, 0.42, 0.34)
  g.fillStyle = C.ochre2
  g.fillRect(-0.4, -0.84, 0.42, 0.07)
  g.restore()
  carvedOutline(g, body, 0.045, r)
  g.fillStyle = C.ink
  if (blink) g.fillRect(0.46, -1.52, 0.12, 0.03)
  else {
    g.beginPath()
    g.arc(0.52, -1.52, 0.05, 0, 7)
    g.fill()
  }
  g.fillRect(0.7, -1.42 + chew * 0.04, 0.1, 0.03)
  g.restore()
}

/** Everything that never moves, printed once per resize. Two layers, so weather can pass between them. */
export function bakeMountain(L: Layout): { sky: HTMLCanvasElement; land: HTMLCanvasElement } {
  const { W, H, dpr, cx, pw, rowH } = L
  const [skyCanvas, skyCtx] = canvas(W * dpr, H * dpr)
  const [land, landCtx] = canvas(W * dpr, H * dpr)
  skyCtx.scale(dpr, dpr)
  landCtx.scale(dpr, dpr)
  let g = skyCtx
  const r = maker(20)
  const y0 = L.plots[0].top - rowH * 0.47

  const sky = g.createLinearGradient(0, 0, 0, H)
  sky.addColorStop(0, '#0d1522')
  sky.addColorStop(0.35, '#16304f')
  sky.addColorStop(0.62, '#2b5478')
  sky.addColorStop(1, '#5d3a35')
  g.fillStyle = sky
  g.fillRect(0, 0, W, H)
  halftone(g, 0, 0, W, H * 0.75, 7, 0.26, 'rgba(8,10,20,.55)', (_, y) => 0.75 - (y / H) * 1.15)
  speckle(g, 0, 0, W, H * 0.5, 130, r, 'rgba(228,235,230,.8)', 2.2)

  // Low sun with carved rays.
  const sx = cx - pw * 2.05
  const sy = y0 + rowH * 0.42
  const sr = pw * 0.62
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * 6.283 + r() * 0.05
    const far = sr * (1.45 + r() * (i % 2 ? 0.55 : 1.5))
    gouge(g, [1.14 * sr, sr * 1.3, far * 0.8, far].map((d): Pt => [sx + Math.cos(a) * d, sy + Math.sin(a) * d]), sr * 0.075, r, i % 2 ? C.ochre2 : C.red)
  }
  g.fillStyle = C.red
  g.beginPath()
  g.arc(sx, sy, sr, 0, 7)
  g.fill()
  g.save()
  g.beginPath()
  g.arc(sx + 2, sy + 2, sr, 0, 7)
  g.clip()
  halftone(g, sx - sr, sy - sr, sr * 2, sr * 2, 5, 0.6, C.ochre2, (_, y) => 0.75 - (y - sy + sr) / (sr * 2))
  g.restore()

  // Far cordillera.
  const ranges: [number, number, string, string][] = [[0.36, 0.16, '#2a4a6b', C.ice], [0.47, 0.13, '#1f3a57', '#7fa3ba'], [0.62, 0.1, '#3a2f3f', '#6b4a4a']]
  for (const [fy, fa, col, cap] of ranges) {
    const top = ridge(r, W, H * fy, H * fa, 9)
    const poly: Pt[] = [[-20, H], [-20, H * fy], ...top, [W + 20, H * fy], [W + 20, H]]
    trace(g, poly)
    g.fillStyle = col
    g.fill()
    g.save()
    trace(g, poly)
    g.clip()
    for (let i = 1; i < top.length; i += 1) {
      const [x, y] = top[i]
      if (y > H * fy) continue
      for (let k = 0; k < 7; k++) {
        const dx = (k - 2.4) * H * 0.016
        gouge(g, [[x + dx * 0.2, y + 2], [x + dx * 0.9, y + H * 0.03], [x + dx * 1.7 + 4, y + H * (0.05 + r() * 0.05)]], H * 0.0085, r, k < 4 ? cap : C.ink)
      }
    }
    halftone(g, 0, H * (fy - fa), W, H * 0.5, 6, 1.1, 'rgba(12,12,24,.55)', (_, y) => (y - H * fy) / (H * 0.4))
    g.restore()
  }

  // The farm's own mountain.
  g = landCtx
  const hw = L.half
  const rowOf = (p: number) => geometry(L.farm).row[p]
  const ledge = [0, 1, 2].map((row) => y0 + row * rowH + rowH * 0.47)
  const body: Pt[] = [
    [cx - pw * 0.18, y0 - rowH * 0.28], [cx + pw * 0.12, y0 - rowH * 0.36], [cx + pw * 0.42, y0 - rowH * 0.13], [cx + pw * 0.8, y0 - rowH * 0.04], [cx + pw * 1.12, y0 + rowH * 0.18],
    [cx + hw[0] * 0.87, ledge[0]], [cx + hw[1] * 0.96, ledge[1]], [cx + hw[2] * 1.1, ledge[2]], [W + 40, H], [-40, H],
    [cx - hw[2] * 1.1, ledge[2]], [cx - hw[1] * 0.96, ledge[1]], [cx - hw[0] * 0.89, ledge[0]], [cx - pw * 1.2, y0 + rowH * 0.2], [cx - pw * 0.86, y0 - rowH * 0.01], [cx - pw * 0.5, y0 - rowH * 0.09],
  ]
  trace(g, body)
  g.fillStyle = '#31465e'
  g.fill()
  g.save()
  trace(g, body)
  g.clip()
  g.fillStyle = '#8a5a34'
  g.fillRect(0, ledge[0] + rowH * 0.5, W, H)
  g.fillStyle = '#7a3a26'
  g.fillRect(0, ledge[1] + rowH * 0.5, W, H)
  const snow: Pt[] = [[cx - pw * 1.3, y0 + rowH * 0.24]]
  for (let i = 0; i <= 16; i++) snow.push([cx + (-1.2 + (i / 16) * 2.4) * pw, y0 + rowH * (0.2 + (i % 2 ? 0.16 : -0.02) + r() * 0.06)])
  snow.push([cx + pw * 1.3, y0 - rowH], [cx - pw * 1.3, y0 - rowH])
  trace(g, snow)
  g.fillStyle = C.snow
  g.fill()
  halftone(g, cx, y0 - rowH * 0.4, pw * 1.4, rowH * 0.8, 5, 0.5, C.indigo2, (x) => ((x - cx) / pw) * 0.6 - 0.02)
  for (let i = 0; i < 120; i++) {
    const row = i % 3
    const x = cx + (r() - 0.5) * 2 * hw[row]
    const y = ledge[row] - rowH * (0.05 + r() * 0.4)
    gouge(g, [[x, y], [x + pw * 0.05, y + rowH * 0.04], [x + pw * 0.07 * (x > cx ? 1.6 : -1), y + rowH * 0.1]], 3.2, r, row === 0 ? (r() > 0.5 ? C.ice : C.ink) : r() > 0.4 ? C.ink : C.ochre2)
  }
  g.restore()
  carvedOutline(g, body, 3, r)

  hut(g, cx - hw[1] + pw * 0.27, ledge[1] + 2, pw * 0.2, r)

  const tints = ['#5d7288', '#97693f', '#8a4630']
  for (let row = 0; row < 3; row++) {
    const top = ledge[row]
    const h = row === 2 ? H - top : rowH * 0.54
    const x0 = Math.max(-10, cx - hw[row])
    const x1 = Math.min(W + 10, cx + hw[row])
    stones(g, x0, top, x1 - x0, h, Math.max(11, rowH * 0.085), tints[row], r)
    // Ledge.
    const lip: Pt[] = []
    const steps = 40
    for (let i = 0; i <= steps; i++) lip.push([x0 - 5 + ((x1 - x0 + 10) * i) / steps, top - rowH * 0.022 - r() * rowH * 0.022])
    lip.push([x1 + 5, top + rowH * 0.035], [x0 - 5, top + rowH * 0.035])
    trace(g, lip)
    g.fillStyle = [C.snow, C.moss, '#7d5a2a'][row]
    g.fill()
    carvedOutline(g, lip, 1.6, r)
    if (row < 2) {
      g.fillStyle = C.ink
      g.fillRect(x0 - 2, top, 3, h)
      g.fillRect(x1 - 1, top, 3, h)
    }
  }

  // Soil cutaways.
  L.plots.forEach((p, i) => {
    const row = rowOf(i)
    const x = p.x - p.w / 2
    const wob = (n: number) => (r() - 0.5) * n
    const box: Pt[] = [
      [x + wob(4), p.top], [x + p.w * 0.5, p.top + wob(3)], [x + p.w + wob(4), p.top], [x + p.w + wob(3), p.top + p.soil * 0.55],
      [x + p.w * 0.93, p.top + p.soil * 0.97], [x + p.w * 0.5, p.top + p.soil + wob(3)], [x + p.w * 0.06, p.top + p.soil * 0.96], [x + wob(3), p.top + p.soil * 0.5],
    ]
    trace(g, box)
    g.fillStyle = ['#2b2f3d', '#3f2618', '#3d1a14'][row]
    g.fill()
    g.save()
    trace(g, box)
    g.clip()
    halftone(g, x, p.top, p.w, p.soil, 4.2, 0.4, C.ink, (_, y) => ((y - p.top) / p.soil) * 0.8 - 0.05)
    for (let k = 0; k < 9; k++) {
      const px = x + r() * p.w
      const py = p.top + p.soil * (0.12 + r() * 0.8)
      const s = 1.5 + r() * 3
      g.fillStyle = [C.ice, C.ochre, C.ochre][row]
      g.globalAlpha = 0.55
      g.beginPath()
      g.ellipse(px, py, s * 1.5, s, 0.2, 0, 7)
      g.fill()
      g.globalAlpha = 1
    }
    g.fillStyle = [C.snow, C.moss, '#8a5f2c'][row]
    for (let k = 0; k < 13; k++) {
      const px = x + (k / 12) * p.w
      g.beginPath()
      g.moveTo(px - p.w * 0.05, p.top)
      g.lineTo(px + p.w * 0.05, p.top)
      g.lineTo(px + wob(4), p.top + p.soil * (0.06 + r() * 0.1))
      g.fill()
    }
    g.restore()
    carvedOutline(g, box, 2.6, r)
  })

  // Painted altitude signs.
  const fs = Math.max(9.5, Math.min(15, rowH * 0.075))
  const signs = zones(L.farm)
  for (let row = 0; row < 3; row++) {
    const z = signs[row]
    const y = ledge[row] + rowH * 0.445
    g.font = `${fs}px "Saira Stencil One"`
    const a = `${z.alt}  ${z.name}`.toUpperCase()
    const b = z.rule.toUpperCase()
    const wa = g.measureText(a).width
    const wb = g.measureText(b).width
    const pad = fs * 0.7
    const total = wa + wb + pad * 4
    const x = cx - total / 2
    const bh = fs * 1.62
    const plank: Pt[] = [[x - 3, y - bh / 2], [x + total * 0.5, y - bh / 2 - 1.5], [x + total + 3, y - bh / 2 + 1], [x + total, y + bh / 2], [x + total * 0.4, y + bh / 2 + 1.5], [x, y + bh / 2 - 1]]
    trace(g, plank)
    g.fillStyle = C.paper
    g.fill()
    g.fillStyle = [C.indigo2, C.red, C.ochre][row]
    g.beginPath()
    g.moveTo(x + wa + pad * 2, y - bh / 2 - 1)
    g.lineTo(x + total + 2, y - bh / 2 + 1)
    g.lineTo(x + total, y + bh / 2)
    g.lineTo(x + wa + pad * 2 - 5, y + bh / 2 + 1)
    g.fill()
    carvedOutline(g, plank, 1.8, r)
    g.textBaseline = 'middle'
    g.textAlign = 'left'
    g.fillStyle = C.ink
    g.fillText(a, x + pad, y + 1)
    g.fillStyle = row === 2 ? C.ink : C.paper
    g.fillText(b, x + wa + pad * 3, y + 1)
    speckle(g, x, y - bh / 2, total, bh, 34, r, 'rgba(60,30,20,.45)', 1.8)
  }

  if (H - ledge[2] > rowH * 0.6) halftone(g, 0, ledge[2] + rowH * 0.5, W, H - ledge[2] - rowH * 0.5, 6, 0.3, '#0e0c12', (_, y) => (y - ledge[2] - rowH * 0.5) / (H - ledge[2] - rowH * 0.5) * 1.6)
  return { sky: skyCanvas, land }
}
