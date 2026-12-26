import { SOILS } from '../game/data.ts'
import { geometry } from '../game/engine.ts'
import { lineage } from '../game/lineage.ts'
import { maker } from '../game/rng.ts'
import type { FarmId, Hazard, SoilId } from '../game/types.ts'
import { C, carvedOutline, gouge, trace, type Ctx, type Pt } from './ink.ts'
import { bakeMountain, drawAlpaca, layoutFor, type Layout, type Rect } from './mountain.ts'
import { Press } from './press.ts'
import { clusterSprite, plantSprite, tuberSprite } from './tuber.ts'

export interface Tag { text: string; tone: 'good' | 'best' | 'bad' | 'flat' }
export interface View {
  farm: FarmId
  soils: (SoilId | null)[]
  /** Plots whose traits complete a named pair. */
  pairs: [number, number][]
  board: (string | null)[]
  hazards: Hazard[]
  doomed: Record<number, 'frost' | 'blight'>
  tags: (Tag | null)[]
  hover: number
  selected: boolean
  share: number
  exposed: boolean
  yam: { growth: number; cover: number } | null
  links: boolean
}
export type PopKind = 'yield' | 'flavor' | 'mult' | 'note' | 'bad' | 'chuno' | 'cash'

interface Pop { x: number; y: number; text: string; kind: PopKind; age: number; life: number; size: number; rot: number }
interface Bit { x: number; y: number; vx: number; vy: number; g: number; age: number; life: number; size: number; rot: number; vr: number; color: string; shape: number }
interface Flyer { id: string; x: number; y: number; tx: number; ty: number; t: number; dur: number; lift: number; spin: number }
interface Beam { from: number; to: number; age: number; color: string }

const ease = (t: number) => 1 - Math.pow(1 - t, 3)
const TAU = Math.PI * 2

export class Stage {
  layout!: Layout
  view: View = {
    farm: 'terraces', soils: Array(12).fill(null), pairs: [],
    board: Array(12).fill(null), hazards: Array(12).fill(null), doomed: {}, tags: Array(12).fill(null), hover: -1,
    selected: false, share: 22, exposed: false, yam: null, links: true,
  }
  heat = 0
  heatTarget = 0
  /** Set by the app from the player's settings and prefers-reduced-motion. */
  calm = false
  private readonly out: HTMLCanvasElement
  private readonly buf = document.createElement('canvas')
  private readonly g: Ctx
  private readonly press: Press
  private readonly flat: Ctx | null
  private bg: { sky: HTMLCanvasElement; land: HTMLCanvasElement } | null = null
  private field: Rect = { x: 0, y: 0, w: 100, h: 100 }
  private pops: Pop[] = []
  private bits: Bit[] = []
  private fly: Flyer[] = []
  private beams: Beam[] = []
  private anim: { kind: 'plant' | 'hit' | 'dead' | 'flat'; t: number }[] = Array.from({ length: 12 }, () => ({ kind: 'hit', t: 9 }))
  private snow = Array.from({ length: 90 }, (_, i) => ({ x: Math.random(), y: Math.random(), s: 0.6 + (i % 5) * 0.45, v: 0.02 + Math.random() * 0.05 }))
  private shakeAmt = 0
  private flashAmt = 0
  private neg = 0
  private tint: [number, number, number] = [1, 0.82, 0.12]
  private last = 0
  private time = 0
  private slow = 0
  private maxDpr = 2
  private usePress = true
  private raf = 0
  private pinned = false
  private readonly glyphs = new Map<SoilId, Path2D>()

  constructor(out: HTMLCanvasElement, pinQuality = false) {
    this.out = out
    this.pinned = pinQuality
    this.press = new Press(out)
    this.flat = this.press.ok ? null : out.getContext('2d')
    this.g = this.buf.getContext('2d', { alpha: false })!
    const loop = (t: number) => {
      this.raf = requestAnimationFrame(loop)
      this.frame(t)
    }
    this.raf = requestAnimationFrame(loop)
  }
  destroy() {
    cancelAnimationFrame(this.raf)
  }

  resize(field: Rect) {
    const W = window.innerWidth
    const H = window.innerHeight
    const dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr)
    const f = this.field
    if (this.bg && this.layout.W === W && this.layout.H === H && this.layout.dpr === dpr && this.layout.farm === this.view.farm && f.x === field.x && f.y === field.y && f.w === field.w && f.h === field.h) return
    this.field = field
    this.layout = layoutFor(W, H, dpr, field, this.view.farm)
    for (const c of [this.out, this.buf]) {
      c.width = Math.round(W * dpr)
      c.height = Math.round(H * dpr)
    }
    this.bg = bakeMountain(this.layout)
  }

  /** Rebuild the mountain if the run has moved to a different farm. */
  refit() {
    if (this.bg && this.layout.farm !== this.view.farm) this.resize({ ...this.field })
  }

  hit(x: number, y: number) {
    const L = this.layout
    if (!L) return -1
    return L.plots.findIndex((p) => Math.abs(x - p.x) < L.pw / 2 && y > p.top - p.plant * 1.02 && y < p.top + p.soil * 1.12)
  }
  center(p: number): Pt {
    const q = this.layout.plots[p]
    return p < 0 || !q ? [this.layout.cx, this.layout.plots[4].top] : [q.x, q.top]
  }

  planted(p: number) {
    this.anim[p] = { kind: 'plant', t: 0 }
    const [x, y] = this.center(p)
    this.dirt(x, y, 14, 1)
  }
  strike(p: number, kind: 'hit' | 'dead' | 'flat', power: number) {
    if (p < 0) return
    this.anim[p] = { kind, t: 0 }
    const [x, y] = this.center(p)
    if (kind === 'hit') this.dirt(x, y + 10, 8 + power * 10, 0.8 + power * 0.7)
    else if (kind === 'dead') this.puff(x, y - 10, geometry(this.view.farm).row[p] === 0 ? C.snow : '#5b5a3a', 22)
  }
  beam(from: number, links: number[], color: string) {
    for (const to of links) this.beams.push({ from: to, to: from, age: 0, color })
  }
  pop(p: number, text: string, kind: PopKind, size = 1) {
    const [x, y] = this.center(p)
    const L = this.layout
    const near = this.pops.filter((q) => q.age < 0.3 && Math.abs(q.x - x) < L.pw * 0.7).length
    this.pops.push({
      x: x + (Math.random() - 0.5) * L.pw * 0.26, y: y - L.rowH * 0.12 - near * 24 * Math.min(1.3, size), text, kind, age: 0,
      life: kind === 'mult' ? 1.1 : 0.85, size: size * Math.max(0.68, Math.min(1.15, L.pw / 150)), rot: (Math.random() - 0.5) * 0.22,
    })
    if (this.pops.length > 26) this.pops.shift()
  }
  private bit(b: Partial<Bit> & { x: number; y: number; color: string }) {
    if (this.bits.length > 520) return
    this.bits.push({ vx: 0, vy: 0, g: 900, age: 0, life: 0.8, size: 4, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 12, shape: 0, ...b })
  }
  dirt(x: number, y: number, n: number, k: number) {
    for (let i = 0; i < n; i++) {
      this.bit({ x: x + (Math.random() - 0.5) * 50, y, vx: (Math.random() - 0.5) * 260 * k, vy: -(120 + Math.random() * 260) * k, size: 2 + Math.random() * 5, color: [C.ink, '#4a2c1c', C.terra2, C.ochre][i % 4], life: 0.5 + Math.random() * 0.4 })
    }
  }
  puff(x: number, y: number, color: string, n: number) {
    for (let i = 0; i < n; i++) this.bit({ x, y, vx: (Math.random() - 0.5) * 200, vy: -Math.random() * 140, g: -40, size: 3 + Math.random() * 6, color, shape: 1, life: 0.6 + Math.random() * 0.6 })
  }
  sparks(x: number, y: number, n: number, k: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU
      const v = (160 + Math.random() * 520) * k
      this.bit({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, g: 520, size: 4 + Math.random() * 8 * k, color: i % 3 ? C.gold : C.purple, shape: i % 2 ? 2 : 0, life: 0.7 + Math.random() * 0.7 })
    }
  }
  shake(n: number) {
    if (!this.calm) this.shakeAmt = Math.min(22, Math.max(this.shakeAmt, n))
  }
  flash(n: number, tint: [number, number, number] = [1, 0.82, 0.12]) {
    this.flashAmt = this.calm ? n * 0.25 : n
    this.tint = tint
  }
  negative(n: number) {
    if (!this.calm) this.neg = n
  }
  /** Send this harvest's tubers flying to a point on screen (the scoreboard). */
  haul(plots: number[], tx: number, ty: number) {
    plots.forEach((p, i) => {
      const id = this.view.board[p]
      if (!id) return
      const [x, y] = this.center(p)
      for (let k = 0; k < 3; k++) {
        this.fly.push({ id, x: x + (k - 1) * 22, y: y + 20, tx: tx + (Math.random() - 0.5) * 60, ty: ty + (Math.random() - 0.5) * 30, t: -i * 0.045 - k * 0.03, dur: 0.55 + Math.random() * 0.15, lift: 90 + Math.random() * 120, spin: (Math.random() - 0.5) * 9 })
      }
    })
  }

  private frame(now: number) {
    if (!this.bg || document.hidden) return
    const raw = (now - this.last) / 1000
    this.last = now
    const dt = Math.min(0.05, raw)
    this.time += dt
    if (!this.pinned && raw < 0.3) {
      this.slow = this.slow * 0.96 + (raw > 0.026 ? 0.04 : 0)
      if (this.slow > 0.7) {
        this.slow = 0
        if (this.maxDpr > 1.25 && this.layout.dpr > 1.25) {
          this.maxDpr = 1.25
          this.resize({ ...this.field })
        } else this.usePress = false
      }
    }
    this.heat += (this.heatTarget - this.heat) * Math.min(1, dt * 5)
    this.shakeAmt *= Math.pow(0.0009, dt)
    this.flashAmt *= Math.pow(0.0025, dt)
    this.neg *= Math.pow(0.0008, dt)
    this.paint(dt)
    if (this.press.ok) {
      const on = this.usePress
      this.press.draw(this.buf, this.layout.dpr, on ? this.heat : 0, this.flashAmt, this.neg, this.tint)
    } else if (this.flat) {
      this.flat.drawImage(this.buf, 0, 0)
    }
  }

  private paint(dt: number) {
    const g = this.g
    const L = this.layout
    const { dpr, W, H, pw, rowH, cx } = L
    const v = this.view
    const t = this.time
    g.setTransform(1, 0, 0, 1, 0, 0)
    const sh = this.shakeAmt
    const ox = sh > 0.2 ? Math.round((Math.random() - 0.5) * sh * dpr) : 0
    const oy = sh > 0.2 ? Math.round((Math.random() - 0.5) * sh * dpr) : 0
    g.drawImage(this.bg!.sky, 0, 0)
    g.setTransform(dpr, 0, 0, dpr, ox, oy)

    if (this.heat > 0.12) {
      g.save()
      g.globalAlpha = Math.min(0.5, this.heat * 0.5)
      const R = Math.hypot(W, H)
      const y = L.plots[4].top
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * TAU + t * 0.25
        g.fillStyle = i % 2 ? C.purple : C.gold
        g.beginPath()
        g.moveTo(cx, y)
        g.lineTo(cx + Math.cos(a) * R, y + Math.sin(a) * R)
        g.lineTo(cx + Math.cos(a + 0.09 + this.heat * 0.06) * R, y + Math.sin(a + 0.09 + this.heat * 0.06) * R)
        g.fill()
      }
      g.restore()
    }

    this.clouds(g, t)
    this.condor(g, t)
    this.billboard(g, Math.min(cx + Math.max(pw * 2.62, L.half[0] + pw * 0.5), W - 6), L.plots[0].top - rowH * 0.02, pw)
    g.drawImage(this.bg!.land, 0, 0, W, H)
    const blink = t % 4.1 < 0.13
    drawAlpaca(g, cx + L.half[1] - pw * 0.24, L.plots[4].top + 2, pw * 0.21, blink, Math.sin(t * 7) * (Math.sin(t * 0.7) > 0 ? 1 : 0))

    if (v.links) this.links(g, t)
    for (let p = 0; p < 12; p++) this.plot(g, p, dt, t)
    this.drawBeams(g, dt)
    this.weather(g, dt, t)
    this.drawFlyers(g, dt)
    this.drawBits(g, dt)
    for (let p = 0; p < 12; p++) this.tag(g, p)
    this.drawPops(g, dt)
  }

  private clouds(g: Ctx, t: number) {
    const { W, H } = this.layout
    for (let i = 0; i < 4; i++) {
      const w = W * (0.16 + (i % 3) * 0.05)
      const x = ((t * (5 + i * 2.2) + i * W * 0.31) % (W + w * 2)) - w
      const y = H * (0.1 + i * 0.075)
      for (let k = 0; k < 4; k++) {
        const r = maker(i * 10 + k)
        gouge(g, Array.from({ length: 8 }, (_, j): Pt => [x + (j / 7) * w * (0.6 + r() * 0.05 + k * 0.1) + k * 9, y + k * 6 + Math.sin(j * 1.1 + k) * 2.4]), 4.6, r, k % 2 ? 'rgba(169,199,214,.5)' : 'rgba(228,235,230,.62)')
      }
    }
  }
  private condor(g: Ctx, t: number) {
    const { cx, pw, rowH, plots } = this.layout
    const a = t * 0.16
    const x = cx + Math.cos(a) * pw * 2.4
    const y = plots[0].top - rowH * 0.42 + Math.sin(a * 2) * 26
    const s = pw * 0.12
    const f = Math.sin(t * 1.3) * 0.18
    g.fillStyle = C.ink
    g.beginPath()
    g.moveTo(x - s * 2, y - s * (0.3 + f))
    g.lineTo(x - s * 1.1, y - s * (0.5 + f))
    g.lineTo(x, y - s * 0.12)
    g.lineTo(x + s * 1.1, y - s * (0.5 + f))
    g.lineTo(x + s * 2, y - s * (0.3 + f))
    g.lineTo(x + s * 1.2, y - s * 0.02)
    g.lineTo(x + s * 0.2, y + s * 0.18)
    g.lineTo(x, y + s * 0.5)
    g.lineTo(x - s * 0.2, y + s * 0.18)
    g.lineTo(x - s * 1.2, y - s * 0.02)
    g.fill()
    g.fillStyle = C.paper
    g.fillRect(x - s * 0.1, y - s * 0.16, s * 0.2, s * 0.08)
  }

  /** Big Yam's only honest instrument: the sign grows with its market share. */
  private billboard(g: Ctx, right: number, base: number, pw: number) {
    const { share, exposed } = this.view
    const k = exposed ? 0.8 : 0.52 + share * 0.0055
    const w = pw * k
    const h = w * 0.62
    const x = right - w / 2
    const y = base - pw * 0.1 - h
    g.fillStyle = '#6a6a6e'
    g.fillRect(x - w * 0.32, y + h, w * 0.07, pw * 0.9)
    g.fillRect(x + w * 0.25, y + h, w * 0.07, pw * 0.9)
    if (exposed || share <= 0) {
      g.strokeStyle = '#6a6a6e'
      g.lineWidth = 3
      g.strokeRect(x - w / 2, y, w, h)
      g.save()
      g.translate(x, y + h / 2)
      g.rotate(-0.16)
      g.fillStyle = C.red
      g.font = `${w * 0.17}px "Saira Stencil One"`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText('NOT A YAM', 0, 0)
      g.restore()
      return
    }
    const gr = g.createLinearGradient(0, y, 0, y + h)
    gr.addColorStop(0, '#ffb070')
    gr.addColorStop(0.48, '#ff7a10')
    gr.addColorStop(0.5, '#ff5a00')
    gr.addColorStop(1, '#ff8c2e')
    g.fillStyle = '#ffffff'
    g.fillRect(x - w / 2 - 2, y - 2, w + 4, h + 4)
    g.fillStyle = gr
    g.fillRect(x - w / 2, y, w, h)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = '#fff'
    g.font = `italic 900 ${w * 0.215}px "Arial Black", Arial, sans-serif`
    g.fillText('BIG YAM', x, y + h * 0.36)
    g.font = `700 ${w * 0.1}px "Comic Neue", sans-serif`
    g.fillStyle = '#5a1e00'
    g.fillText(share > 60 ? 'YOU’RE WELCOME™' : 'IT’S ALL YAM™', x, y + h * 0.7)
    g.fillStyle = 'rgba(255,255,255,.28)'
    g.beginPath()
    g.ellipse(x, y + h * 0.06, w * 0.48, h * 0.22, 0, 0, Math.PI)
    g.fill()
  }

  private links(g: Ctx, t: number) {
    const { board, hover, doomed, pairs, farm } = this.view
    const L = this.layout
    const near = geometry(farm).near
    for (let a = 0; a < 12; a++) {
      if (!board[a] || doomed[a]) continue
      for (const b of near[a]) {
        if (b < a || !board[b] || doomed[b] || board[a] === board[b]) continue
        const pair = pairs.some(([x, y]) => (x === a && y === b) || (x === b && y === a))
        const hot = hover === a || hover === b || pair
        const [x0, y0] = this.center(a)
        const [x1, y1] = this.center(b)
        const my = Math.min(y0, y1) - L.plots[a].plant * (y0 === y1 ? 0.75 : 0.2)
        const mx = (x0 + x1) / 2 + (y0 === y1 ? 0 : (x1 - x0) * 0.35)
        g.fillStyle = hot ? C.gold : C.paper
        g.globalAlpha = hot ? 1 : 0.62
        const n = 9
        for (let i = 0; i < n; i++) {
          const u = (i + ((t * 1.6) % 1)) / n
          const q = 1 - u
          const x = q * q * x0 + 2 * q * u * mx + u * u * x1
          const y = q * q * (y0 - 14) + 2 * q * u * my + u * u * (y1 - 14)
          g.beginPath()
          g.arc(x, y, (pair ? 4.6 : hot ? 3.1 : 2) * (0.5 + Math.sin(u * Math.PI) * 0.6), 0, 7)
          g.fill()
        }
        g.globalAlpha = 1
      }
    }
  }

  private plot(g: Ctx, p: number, dt: number, t: number) {
    const L = this.layout
    const q = L.plots[p]
    const { board, hazards, hover, selected, doomed, yam, soils } = this.view
    const id = board[p]
    const a = this.anim[p]
    a.t += dt
    const x = q.x - q.w / 2

    if (hover === p) {
      g.strokeStyle = selected || id ? C.paper : 'rgba(234,223,196,.55)'
      g.lineWidth = 3
      g.strokeRect(x - 1, q.top - 1, q.w + 2, q.soil + 1)
    }

    if (soils[p]) this.soil(g, q, soils[p], !id && !this.view.tags[p])

    if (hazards[p] === 'blight') {
      const r = maker(p + 3)
      for (let i = 0; i < 16; i++) {
        const bx = x + r() * q.w
        const by = q.top + q.soil * r() * 0.96
        const s = (3 + r() * 6) * (1 + Math.sin(t * 2 + i) * 0.14)
        g.fillStyle = i % 3 ? 'rgba(122,140,44,.8)' : 'rgba(22,26,10,.8)'
        g.beginPath()
        g.arc(bx, by, s, 0, 7)
        g.fill()
      }
      for (let i = 0; i < 5; i++) {
        const u = (t * 0.35 + i * 0.21) % 1
        g.globalAlpha = 1 - u
        g.fillStyle = '#a9b94a'
        g.beginPath()
        g.arc(q.x + Math.sin(i * 2.4 + t) * q.w * 0.35, q.top - u * q.plant * 0.6, 2.6, 0, 7)
        g.fill()
      }
      g.globalAlpha = 1
    }

    if (id) {
      const sprite = plantSprite(id, q.w * 1.02 * L.dpr, q.plant * 1.12 * L.dpr)
      const cluster = clusterSprite(id, q.w * L.dpr, q.soil * L.dpr)
      let sy = 1
      let sx = 1
      let lift = 0
      let alpha = 1
      if (a.kind === 'plant' && a.t < 0.42) {
        const u = a.t / 0.42
        sy = u < 0.35 ? u / 0.35 * 1.22 : 1.22 - 0.22 * ease((u - 0.35) / 0.65)
        sx = 2 - sy
      } else if (a.kind === 'hit' && a.t < 0.4) {
        const u = a.t / 0.4
        const s = Math.sin(u * Math.PI)
        sy = 1 + s * 0.24
        sx = 1 - s * 0.12
        lift = s * q.soil * 0.24
      } else if (a.kind === 'dead') {
        const u = Math.min(1, a.t / 0.5)
        sy = 1 - 0.65 * ease(u)
        alpha = 1 - 0.45 * u
      } else if (a.kind === 'flat') {
        sy = 0.34
        sx = 1.18
      }
      const doom = doomed[p] && a.kind !== 'dead'
      g.save()
      g.globalAlpha = alpha
      const cs = 1 + lift / q.soil * 0.5
      g.drawImage(cluster, q.x - q.w * cs / 2, q.top - lift + (1 - cs) * q.soil * 0.5, q.w * cs, q.soil * cs)
      g.translate(q.x, q.top + 3)
      const sway = Math.sin(t * 1.4 + p * 1.7) * 0.035 + (doom ? Math.sin(t * 22 + p) * 0.02 : 0)
      g.transform(sx, 0, sway, sy, 0, 0)
      const w = q.w * 1.02
      const h = q.plant * 1.12
      if (doom || a.kind === 'dead') g.filter = 'grayscale(.85) brightness(.8)'
      g.drawImage(sprite, -w / 2, -h, w, h)
      g.filter = 'none'
      g.restore()
      if (id === 'yam' && yam) this.yamBadge(g, q.x, q.top + q.soil * 0.86, yam)
    }

    if (hazards[p] === 'tape') {
      g.save()
      g.translate(q.x, q.top + q.soil * 0.4)
      for (const rot of [-0.28, 0.24]) {
        g.save()
        g.rotate(rot)
        const h = Math.max(13, L.rowH * 0.075)
        g.fillStyle = C.yam
        g.fillRect(-q.w * 0.54, -h / 2, q.w * 1.08, h)
        g.fillStyle = '#fff'
        g.font = `900 ${h * 0.66}px Arial, sans-serif`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText('BIG YAM™ PROPERTY', 0, 1, q.w)
        g.restore()
      }
      g.restore()
    }
  }

  /** Special ground: tinted edge and an icon, moved to the corner once something grows there. */
  private soil(g: Ctx, q: Layout['plots'][number], kind: SoilId, open: boolean) {
    const s = SOILS[kind]
    const x = q.x - q.w / 2
    g.strokeStyle = s.color
    g.lineWidth = 3.5
    g.setLineDash([9, 5])
    g.strokeRect(x + 4, q.top + 4, q.w - 8, q.soil - 8)
    g.setLineDash([])
    const named = open && q.w > 96
    const size = open ? q.soil * (named ? 0.4 : 0.62) : Math.max(17, q.soil * 0.34)
    const ix = open ? q.x - size / 2 : x - size * 0.2
    const iy = open ? q.top + q.soil * (named ? 0.13 : 0.19) : q.top - size * 0.35
    if (!open) {
      g.fillStyle = C.ink
      g.fillRect(ix - 3, iy - 3, size + 6, size + 6)
    }
    let path = this.glyphs.get(kind)
    if (!path) this.glyphs.set(kind, (path = new Path2D(s.icon)))
    g.save()
    g.translate(ix, iy)
    g.scale(size / 24, size / 24)
    g.fillStyle = s.color
    g.fill(path, 'evenodd')
    g.restore()
    if (named) {
      g.font = `${Math.min(17, q.w * 0.115)}px "Saira Stencil One"`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillStyle = s.color
      g.fillText(s.name.toUpperCase(), q.x, q.top + q.soil * 0.74, q.w - 14)
    }
  }

  private yamBadge(g: Ctx, x: number, y: number, yam: { growth: number; cover: number }) {
    const ok = yam.cover >= 3
    const fs = Math.max(9, this.layout.pw * 0.082)
    g.font = `${fs}px "Saira Stencil One"`
    const txt = ok ? `HIDDEN · ${yam.growth}/3 GROWN` : `COVER ${yam.cover}/3`
    const w = g.measureText(txt).width + 12
    g.fillStyle = ok ? C.moss2 : C.red
    g.fillRect(x - w / 2, y - fs * 0.8, w, fs * 1.6)
    g.fillStyle = C.paper
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(txt, x, y + 1)
  }

  private tag(g: Ctx, p: number) {
    const tag = this.view.tags[p]
    if (!tag) return
    const L = this.layout
    const q = L.plots[p]
    const hot = this.view.hover === p
    const fs = Math.max(11, Math.min(19, L.pw * 0.125)) * (hot ? 1.18 : 1)
    g.font = `${fs}px "Saira Stencil One"`
    const w = Math.min(L.pw * 1.02, g.measureText(tag.text).width + fs)
    const h = fs * 1.5
    const y = q.top + q.soil * 0.48
    g.save()
    g.translate(q.x, y)
    g.rotate(hot ? 0 : ((p % 3) - 1) * 0.03)
    const box: Pt[] = [[-w / 2, -h / 2], [w / 2 + 2, -h / 2 + 1], [w / 2, h / 2], [-w / 2 - 2, h / 2 - 1]]
    trace(g, box)
    g.fillStyle = { good: C.paper, best: C.gold, bad: C.red, flat: '#a99a7c' }[tag.tone]
    g.fill()
    g.strokeStyle = C.ink
    g.lineWidth = 2
    g.stroke()
    g.fillStyle = tag.tone === 'bad' ? C.paper : C.ink
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(tag.text, 0, 1, w - 6)
    g.restore()
  }

  private weather(g: Ctx, dt: number, t: number) {
    const L = this.layout
    const top = L.plots[0].top - L.rowH * 0.8
    const h = L.rowH * 1.35
    const w = L.pw * 4.6
    g.fillStyle = C.snow
    g.beginPath()
    for (const s of this.snow) {
      s.y += s.v * dt * 3
      s.x += dt * (0.02 + 0.015 * Math.sin(t * 0.6 + s.s * 3))
      if (s.y > 1) s.y = 0
      if (s.x > 1) s.x = 0
      const x = L.cx - w / 2 + s.x * w
      const y = top + s.y * h
      const e = Math.min(1, (1 - s.y) * 4)
      g.moveTo(x + s.s * e, y)
      g.arc(x, y, s.s * e, 0, 7)
    }
    g.fill()
  }

  private drawBeams(g: Ctx, dt: number) {
    this.beams = this.beams.filter((b) => (b.age += dt) < 0.32)
    for (const b of this.beams) {
      const u = b.age / 0.32
      const [x0, y0] = this.center(b.from)
      const [x1, y1] = this.center(b.to)
      const r = maker(b.from * 13 + b.to)
      const pts = Array.from({ length: 9 }, (_, i): Pt => {
        const k = i / 8
        return [x0 + (x1 - x0) * k + (r() - 0.5) * 16, y0 - 18 + (y1 - y0) * k - Math.sin(k * Math.PI) * 26 + (r() - 0.5) * 14]
      })
      g.globalAlpha = 1 - u
      gouge(g, pts, 15 * (1 - u * 0.5), r, C.ink)
      gouge(g, pts, 9 * (1 - u * 0.5), r, b.color)
      g.globalAlpha = 1
    }
  }

  private drawFlyers(g: Ctx, dt: number) {
    this.fly = this.fly.filter((f) => (f.t += dt) < f.dur)
    for (const f of this.fly) {
      if (f.t < 0) continue
      const u = f.t / f.dur
      const e = u * u * (3 - 2 * u)
      const x = f.x + (f.tx - f.x) * e
      const y = f.y + (f.ty - f.y) * e - Math.sin(u * Math.PI) * f.lift
      const s = tuberSprite(f.id, 22 * this.layout.dpr)
      const w = (s.width / this.layout.dpr) * (1.1 - u * 0.5)
      const h = (s.height / this.layout.dpr) * (1.1 - u * 0.5)
      g.save()
      g.translate(x, y)
      g.rotate(f.spin * u)
      g.drawImage(s, -w / 2, -h / 2, w, h)
      g.restore()
    }
  }

  private drawBits(g: Ctx, dt: number) {
    this.bits = this.bits.filter((b) => (b.age += dt) < b.life)
    for (const b of this.bits) {
      b.vy += b.g * dt
      b.x += b.vx * dt
      b.y += b.vy * dt
      b.rot += b.vr * dt
      const k = 1 - b.age / b.life
      const s = b.size * (0.4 + 0.6 * k)
      g.fillStyle = b.color
      g.beginPath()
      if (b.shape === 1) g.arc(b.x, b.y, s, 0, 7)
      else {
        const n = b.shape === 2 ? 8 : 4
        for (let i = 0; i < n; i++) {
          const a = b.rot + (i / n) * TAU
          const q = b.shape === 2 && i % 2 ? s * 0.38 : s
          const px = b.x + Math.cos(a) * q
          const py = b.y + Math.sin(a) * q * (b.shape ? 1 : 0.7)
          if (i) g.lineTo(px, py)
          else g.moveTo(px, py)
        }
      }
      g.fill()
    }
  }

  private drawPops(g: Ctx, dt: number) {
    this.pops = this.pops.filter((p) => (p.age += dt) < p.life)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.lineJoin = 'round'
    for (const p of this.pops) {
      const inn = Math.min(1, p.age / 0.09)
      const out = Math.max(0, (p.age - p.life * 0.72) / (p.life * 0.28))
      const s = (1.9 - 0.9 * ease(inn)) * p.size
      const fs = 25 * s
      const y = p.y - p.age * 34
      g.save()
      g.globalAlpha = Math.min(1, inn * 2) * (1 - out)
      g.translate(p.x, y)
      g.rotate(p.rot)
      g.font = `${fs}px "Saira Stencil One"`
      const w = g.measureText(p.text).width
      if (p.kind === 'mult') {
        const r = maker(p.text.length + Math.round(p.life * 10))
        const R = Math.max(w * 0.72, fs * 1.15)
        const star = Array.from({ length: 26 }, (_, i): Pt => {
          const a = (i / 26) * TAU
          const q = R * (i % 2 ? 0.76 : 1.08 + r() * 0.2)
          return [Math.cos(a) * q, Math.sin(a) * q * 0.72]
        })
        g.translate(3, 3)
        trace(g, star)
        g.fillStyle = C.purple
        g.fill()
        g.translate(-3, -3)
        carvedOutline(g, star, 3, r)
        g.fillStyle = C.gold
      } else if (p.kind === 'flavor' || p.kind === 'bad' || p.kind === 'chuno' || p.kind === 'cash') {
        g.fillStyle = { flavor: C.red, bad: C.ink, chuno: C.indigo2, cash: C.moss2 }[p.kind]
        g.fillRect(-w / 2 - fs * 0.34, -fs * 0.66, w + fs * 0.68, fs * 1.3)
        g.strokeStyle = C.ink
        g.lineWidth = 2.5
        g.strokeRect(-w / 2 - fs * 0.34, -fs * 0.66, w + fs * 0.68, fs * 1.3)
        g.fillStyle = C.paper
      } else {
        g.fillStyle = p.kind === 'note' ? C.paper : C.ochre2
      }
      if (p.kind !== 'flavor' && p.kind !== 'bad') {
        g.lineWidth = fs * 0.24
        g.strokeStyle = C.ink
        g.strokeText(p.text, 0, 1)
      }
      g.fillText(p.text, 0, 1)
      g.restore()
    }
  }

  /** Whether a lineage's art should glow on the UI side. */
  static special(id: string) {
    const l = lineage(id)
    return l.rarity === 'rare' || !!l.mutated
  }
}
