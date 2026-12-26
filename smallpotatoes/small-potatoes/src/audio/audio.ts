type Mood = 'off' | 'title' | 'field' | 'market' | 'yam' | 'victory'

const semis = (n: number, base = 220) => base * Math.pow(2, n / 12)
const PENTA = [0, 3, 5, 7, 10]
/** Note `i` of an A-minor pentatonic ladder. */
const ladder = (i: number, base = 220) => semis(PENTA[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5), base)

// Bars of a huayno-ish turnaround: chord tones in semitones above A2.
const CHORDS = [[0, 7, 12, 15, 19], [3, 10, 15, 19, 22], [-2, 5, 10, 14, 17], [0, 7, 12, 15, 19]]
const MELODY = [
  [7, -1, 5, 7, 10, -1, 12, -1], [12, -1, 10, 7, 5, -1, 7, -1], [5, -1, 3, 5, 7, 5, 3, -1], [0, -1, 3, -1, 0, -1, -1, -1],
  [12, 15, 12, 10, 7, -1, 10, -1], [10, -1, 7, 10, 12, -1, 15, -1], [14, 12, 10, -1, 7, -1, 5, -1], [7, -1, 3, 5, 0, -1, -1, -1],
]

class Sound {
  private ctx: AudioContext | null = null
  private master!: GainNode
  private sfx!: GainNode
  private music!: GainNode
  private wet!: GainNode
  private wind!: GainNode
  private noise!: AudioBuffer
  private plucks = new Map<string, AudioBuffer>()
  private mood: Mood = 'title'
  private next = 0
  private tick = 0
  private level = 0.8
  private musicOn = true

  /** Browsers only allow audio after a gesture, so every entry point calls this. */
  wake() {
    if (this.ctx) {
      if (this.ctx.state !== 'running') void this.ctx.resume()
      return
    }
    const Ctor = window.AudioContext
    if (!Ctor) return
    const c = (this.ctx = new Ctor())
    const comp = c.createDynamicsCompressor()
    comp.threshold.value = -14
    comp.ratio.value = 5
    comp.attack.value = 0.003
    comp.release.value = 0.16
    this.master = c.createGain()
    this.master.gain.value = this.level
    // The compressor adds makeup gain, so the loudest harvests would clip without this.
    const trim = c.createGain()
    trim.gain.value = 0.86
    this.master.connect(comp).connect(trim).connect(c.destination)
    this.sfx = c.createGain()
    this.sfx.gain.value = 0.9
    this.sfx.connect(this.master)
    this.music = c.createGain()
    this.music.gain.value = this.musicOn ? 0.42 : 0
    this.music.connect(this.master)

    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
    const d = this.noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1

    const ir = c.createBuffer(2, c.sampleRate * 1.9, c.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const x = ir.getChannelData(ch)
      for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 3.2)
    }
    const conv = c.createConvolver()
    conv.buffer = ir
    this.wet = c.createGain()
    this.wet.gain.value = 0.33
    this.wet.connect(conv).connect(this.master)

    const src = c.createBufferSource()
    src.buffer = this.noise
    src.loop = true
    const bp = c.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 420
    bp.Q.value = 1.4
    const lfo = c.createOscillator()
    lfo.frequency.value = 0.09
    const depth = c.createGain()
    depth.gain.value = 240
    lfo.connect(depth).connect(bp.frequency)
    this.wind = c.createGain()
    this.wind.gain.value = 0.05
    src.connect(bp).connect(this.wind).connect(this.music)
    src.start()
    lfo.start()

    this.next = c.currentTime + 0.1
    window.setInterval(() => this.schedule(), 60)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void c.suspend()
      else void c.resume()
    })
  }
  volume(v: number) {
    this.level = v
    if (this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03)
  }
  setMusic(on: boolean) {
    this.musicOn = on
    if (this.ctx) this.music.gain.setTargetAtTime(on ? 0.42 : 0, this.ctx.currentTime, 0.1)
  }
  setMood(m: Mood) {
    this.mood = m
  }

  private env(t: number, peak: number, a: number, d: number, out: AudioNode = this.sfx, wet = 0) {
    const g = this.ctx!.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a)
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d)
    g.connect(out)
    if (wet) {
      const w = this.ctx!.createGain()
      w.gain.value = wet
      g.connect(w).connect(this.wet)
    }
    return g
  }
  private osc(type: OscillatorType, f: number, t: number, peak: number, a: number, d: number, o: { to?: number; out?: AudioNode; wet?: number; glide?: number } = {}) {
    const s = this.ctx!.createOscillator()
    s.type = type
    s.frequency.setValueAtTime(f, t)
    if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide ?? d))
    s.connect(this.env(t, peak, a, d, o.out, o.wet))
    s.start(t)
    s.stop(t + a + d + 0.05)
  }
  private hiss(t: number, peak: number, a: number, d: number, type: BiquadFilterType, f: number, o: { to?: number; q?: number; out?: AudioNode; wet?: number } = {}) {
    const s = this.ctx!.createBufferSource()
    s.buffer = this.noise
    const b = this.ctx!.createBiquadFilter()
    b.type = type
    b.frequency.setValueAtTime(f, t)
    if (o.to) b.frequency.exponentialRampToValueAtTime(o.to, t + a + d)
    b.Q.value = o.q ?? 0.8
    s.connect(b).connect(this.env(t, peak, a, d, o.out, o.wet))
    s.start(t, Math.random())
    s.stop(t + a + d + 0.05)
  }
  /** Karplus-Strong string: a noise burst circulating through a decaying delay line. */
  private string(f: number, t: number, vel: number, bright: number, out: AudioNode, wet = 0.4) {
    const c = this.ctx!
    const key = `${f.toFixed(1)}|${bright}`
    let buf = this.plucks.get(key)
    if (!buf) {
      const sr = c.sampleRate
      const n = Math.floor(sr * 1.1)
      buf = c.createBuffer(1, n, sr)
      const o = buf.getChannelData(0)
      const N = Math.max(2, Math.round(sr / f))
      const ring = new Float32Array(N)
      for (let i = 0; i < N; i++) ring[i] = Math.random() * 2 - 1
      let prev = 0
      for (let i = 0; i < n; i++) {
        const j = i % N
        const x = ring[j]
        o[i] = x
        ring[j] = (x * bright + prev * (1 - bright)) * 0.9945
        prev = x
      }
      this.plucks.set(key, buf)
    }
    const s = c.createBufferSource()
    s.buffer = buf
    const g = c.createGain()
    g.gain.value = vel
    s.connect(g).connect(out)
    const w = c.createGain()
    w.gain.value = wet
    g.connect(w).connect(this.wet)
    s.start(t)
  }
  private flute(f: number, t: number, d: number, vel: number) {
    const c = this.ctx!
    const o = c.createOscillator()
    o.type = 'triangle'
    o.frequency.setValueAtTime(f * 0.965, t)
    o.frequency.exponentialRampToValueAtTime(f, t + 0.07)
    const v = c.createOscillator()
    v.frequency.value = 5.1
    const vd = c.createGain()
    vd.gain.setValueAtTime(0, t)
    vd.gain.linearRampToValueAtTime(f * 0.009, t + d)
    v.connect(vd).connect(o.frequency)
    const g = c.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(vel, t + 0.06)
    g.gain.setValueAtTime(vel, t + d * 0.6)
    g.gain.linearRampToValueAtTime(0, t + d)
    o.connect(g).connect(this.music)
    const w = c.createGain()
    w.gain.value = 0.75
    g.connect(w).connect(this.wet)
    o.start(t)
    v.start(t)
    o.stop(t + d + 0.05)
    v.stop(t + d + 0.05)
    this.hiss(t, vel * 0.42, 0.04, d * 0.7, 'bandpass', f * 2, { q: 5, out: this.music, wet: 0.5 })
  }

  private schedule() {
    const c = this.ctx!
    if (c.state !== 'running') return
    if (this.next < c.currentTime - 0.5) this.next = c.currentTime + 0.05
    while (this.next < c.currentTime + 0.18) {
      this.step(this.next, this.tick++)
      const swing = this.tick % 2 ? 1.1 : 0.9
      this.next += ({ title: 0.27, field: 0.235, market: 0.25, yam: 0.17, victory: 0.19, off: 0.25 }[this.mood]) * swing
    }
  }
  private step(t: number, i: number) {
    if (!this.musicOn || this.mood === 'off') return
    const beat = i % 8
    const bar = Math.floor(i / 8)
    if (this.mood === 'yam') {
      // Infomercial bossa on a cheap keyboard.
      const ch = [[0, 4, 7, 11], [5, 9, 12, 16], [2, 5, 9, 12], [7, 11, 14, 17]][bar % 4]
      if (beat % 2 === 0) this.osc('square', semis(ch[beat / 2] + 12, 261.6), t, 0.035, 0.005, 0.16, { out: this.music })
      if (beat === 0 || beat === 3 || beat === 6) this.osc('triangle', semis(ch[0], 65.4), t, 0.2, 0.005, 0.2, { out: this.music })
      this.hiss(t, beat % 2 ? 0.02 : 0.04, 0.001, 0.03, 'highpass', 8000, { out: this.music })
      return
    }
    const ch = CHORDS[bar % 4]
    const quiet = this.mood === 'title'
    const pat = [0, 2, 3, 4, 2, 4, 3, 2]
    if (!(quiet && beat % 2)) this.string(semis(ch[pat[beat]] + 12, 110), t, beat % 4 === 0 ? 0.3 : 0.17, 0.62, this.music)
    if (this.mood !== 'market' && beat === 0) this.string(semis(ch[0], 110), t, 0.3, 0.4, this.music)
    const drum = this.mood === 'market' ? [0, 4] : [0, 3, 4]
    if (!quiet && drum.includes(beat)) this.osc('sine', beat ? 92 : 74, t, beat ? 0.18 : 0.32, 0.004, 0.17, { to: 42, out: this.music })
    if (this.mood === 'market') {
      if (beat % 2 === 0) this.osc('triangle', semis(ch[beat === 4 ? 1 : 0], 55), t, 0.2, 0.01, 0.3, { out: this.music })
      if (beat === 2 || beat === 6) this.hiss(t, 0.045, 0.002, 0.05, 'highpass', 6000, { out: this.music })
    }
    const phrase = bar % 16
    if (phrase >= (quiet ? 4 : 8) && phrase < 16 && !(this.mood === 'market' && phrase % 4 > 1)) {
      const n = MELODY[phrase % 8][beat]
      if (n >= 0) this.flute(semis(n, 440), t, beat % 2 ? 0.3 : 0.52, quiet ? 0.085 : 0.065)
    }
    if (this.mood === 'victory' && beat % 2 === 0) this.string(semis(ch[(beat / 2) % 5] + 24, 110), t, 0.2, 0.7, this.music)
  }

  private go(f: (t: number) => void) {
    if (!this.ctx || this.ctx.state !== 'running') return
    f(this.ctx.currentTime + 0.002)
  }
  hover() { this.go((t) => this.hiss(t, 0.05, 0.002, 0.03, 'bandpass', 2600, { q: 2 })) }
  pick(i = 0) { this.go((t) => { this.string(ladder(5 + i), t, 0.36, 0.6, this.sfx, 0.2); this.hiss(t, 0.09, 0.002, 0.05, 'highpass', 3000) }) }
  click() { this.go((t) => { this.osc('triangle', 190, t, 0.3, 0.002, 0.07, { to: 90 }); this.hiss(t, 0.14, 0.001, 0.03, 'bandpass', 1500) }) }
  thud() {
    this.go((t) => {
      this.osc('sine', 135, t, 0.85, 0.003, 0.2, { to: 42 })
      this.hiss(t, 0.42, 0.002, 0.11, 'lowpass', 720, { to: 160 })
      this.hiss(t + 0.03, 0.12, 0.004, 0.14, 'bandpass', 1900, { q: 0.6 })
    })
  }
  pull() { this.go((t) => { this.hiss(t, 0.3, 0.02, 0.1, 'bandpass', 500, { to: 1700 }); this.osc('sine', 90, t, 0.3, 0.005, 0.1, { to: 190 }) }) }
  paper() { this.go((t) => { this.hiss(t, 0.18, 0.01, 0.09, 'highpass', 2600); this.hiss(t + 0.07, 0.14, 0.01, 0.12, 'highpass', 3600) }) }
  /** One link of the harvest chain. Climbs the ladder and grows an octave, then a fifth, as it goes. */
  chime(i: number, power: number) {
    this.go((t) => {
      const step = i < 22 ? i : 17 + ((i - 17) % 5)
      const f = ladder(step)
      const v = 0.2 + Math.min(0.24, power * 0.24)
      this.string(f, t, v * 1.25, 0.72, this.sfx, 0.55)
      this.osc('sine', f * 2, t, v * 0.55, 0.003, 0.45, { wet: 0.5 })
      this.osc('sine', f * 5.4, t, v * 0.12, 0.002, 0.14)
      if (i > 6) this.osc('triangle', f * 0.5, t, v * 0.5, 0.004, 0.25)
      if (i > 12) this.osc('sine', f * 3, t, v * 0.3, 0.004, 0.4, { wet: 0.6 })
      this.osc('sine', 110 + Math.min(i, 20) * 3, t, 0.2 + power * 0.3, 0.002, 0.09, { to: 45 })
    })
  }
  tickYield() { this.go((t) => this.osc('triangle', 300 + Math.random() * 30, t, 0.13, 0.002, 0.06, { to: 210 })) }
  mult(i: number, x: number) {
    this.go((t) => {
      const f = ladder(Math.min(20, i))
      for (const [k, v] of [[1, 0.17], [1.5, 0.12], [2, 0.12]]) this.osc('sawtooth', f * k, t, v * Math.min(1.4, 0.6 + x * 0.3), 0.004, 0.24, { wet: 0.6 })
      this.osc('sine', 170, t, 0.7, 0.002, 0.24, { to: 38 })
      this.hiss(t, 0.24, 0.002, 0.13, 'bandpass', 1400, { to: 5200 })
    })
  }
  stamp(power = 0.5) {
    this.go((t) => {
      this.osc('sine', 150 + 40 * power, t, 1, 0.002, 0.3 + power * 0.4, { to: 30 })
      this.hiss(t, 0.7, 0.001, 0.1, 'lowpass', 2600, { to: 300 })
      for (const [f, v] of [[311, 0.13], [466, 0.1], [742, 0.07], [1187, 0.045]]) this.osc('square', f, t, v * (0.5 + power), 0.001, 0.12 + power * 0.32, { wet: 0.8 })
    })
  }
  nuke() {
    this.go((t) => {
      this.osc('sine', 90, t, 1, 0.004, 1.7, { to: 22 })
      this.hiss(t, 0.8, 0.004, 1.3, 'lowpass', 4200, { to: 90, wet: 0.7 })
      PENTA.forEach((n, i) => {
        this.osc('sawtooth', semis(n + 12), t + i * 0.045, 0.1, 0.01, 1.2, { wet: 0.9 })
        this.string(semis(n + 24), t + i * 0.045, 0.4, 0.75, this.sfx, 0.8)
      })
    })
  }
  cash() { this.go((t) => { this.osc('square', 988, t, 0.07, 0.002, 0.07); this.osc('square', 1319, t + 0.07, 0.07, 0.002, 0.2, { wet: 0.3 }) }) }
  freeze() { this.go((t) => { for (let i = 0; i < 6; i++) this.osc('sine', 1700 + Math.random() * 2600, t + i * 0.028, 0.09, 0.002, 0.2, { wet: 0.9 }); this.hiss(t, 0.2, 0.01, 0.3, 'highpass', 5000) }) }
  death() { this.go((t) => { this.osc('sawtooth', 196, t, 0.2, 0.01, 0.42, { to: 65 }); this.hiss(t, 0.28, 0.01, 0.26, 'bandpass', 900, { to: 200 }) }) }
  toll() { this.go((t) => { for (let k = 0; k < 3; k++) for (const [m, v] of [[1, 0.3], [2.02, 0.16], [2.74, 0.12], [4.1, 0.05]]) this.osc('sine', 98 * m, t + k * 1.15, v, 0.005, 2.3, { wet: 0.9 }) }) }
  deny() { this.go((t) => { this.osc('square', 130, t, 0.13, 0.003, 0.09); this.osc('square', 104, t + 0.1, 0.13, 0.003, 0.14) }) }
  tear() { this.go((t) => { for (let i = 0; i < 9; i++) this.hiss(t + i * 0.035 + Math.random() * 0.02, 0.34, 0.002, 0.045, 'bandpass', 900 + i * 380, { q: 1.4 }); this.osc('sine', 100, t + 0.34, 0.8, 0.003, 0.3, { to: 34 }) }) }
  discover() { this.go((t) => { [0, 2, 4, 5, 7, 9].forEach((n, i) => { this.string(ladder(n + 5), t + i * 0.075, 0.4, 0.7, this.sfx, 0.7); this.osc('sine', ladder(n + 10), t + i * 0.075, 0.09, 0.004, 0.5, { wet: 0.8 }) }) }) }
  jingle() { this.go((t) => { [0, 4, 7, 12, 11, 12].forEach((n, i) => { this.osc('square', semis(n, 523), t + i * 0.1, 0.07, 0.003, i === 5 ? 0.5 : 0.1); this.osc('triangle', semis(n - 12, 523), t + i * 0.1, 0.1, 0.003, 0.12) }) }) }
  crash(i: number) { this.go((t) => { this.osc('sawtooth', semis(12 - i * 2, 440), t, 0.17, 0.005, 0.5, { to: semis(-12 - i * 2, 440), wet: 0.4 }); this.stamp(0.8) }) }
  fail() { this.go((t) => { [7, 5, 3, 0].forEach((n, i) => this.flute(semis(n - 12, 440), t + i * 0.36, i === 3 ? 1.3 : 0.4, 0.3)) }) }
}

export const audio = new Sound()
