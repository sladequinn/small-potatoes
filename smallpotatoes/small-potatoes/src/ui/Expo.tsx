import { useEffect, useRef, useState } from 'preact/hooks'
import { CLAIMS, DISTRACTIONS, EVIDENCE } from '../game/evidence.ts'
import * as R from '../game/run.ts'
import { maker } from '../game/rng.ts'
import type { EvidenceId, Run } from '../game/types.ts'
import { audio } from '../audio/audio.ts'
import { proceed } from './actions.ts'
import { Art, Sheet } from './bits.tsx'
import { Exec } from './Chip.tsx'
import { S, save } from './store.ts'

/** Where Big Yam's stock lands after each slide you demolish. */
const CRASH = [71, 38, 9]
interface Exhibit { id: string; name: string; detail: string; distraction?: string }

function Ticker({ hist }: { hist: number[] }) {
  const r = maker(hist.length)
  const pts: [number, number][] = []
  hist.forEach((v, i) => {
    const prev = hist[Math.max(0, i - 1)]
    for (let k = 0; k < 9; k++) pts.push([i * 9 + k, prev + (v - prev) * Math.min(1, k / 5) + (v > 0 ? (r() - 0.5) * 6 : 0)])
  })
  const w = Math.max(40, pts.length)
  const now = hist[hist.length - 1]
  return (
    <div class={`ticker ${now < 40 ? 'falling' : ''}`}>
      <div><b>YAM</b><span>NYSE</span><strong>{now}%</strong></div>
      <svg viewBox={`0 0 ${w} 110`} preserveAspectRatio="none" role="img" aria-label={`Big Yam stock at ${now} percent`}>
        <polyline points={pts.map(([x, y]) => `${x},${106 - Math.max(0, y)}`).join(' ')} fill="none" stroke="currentColor" stroke-width="3" vector-effect="non-scaling-stroke" />
      </svg>
    </div>
  )
}

export function Expo({ run }: { run: Run }) {
  const [round, setRound] = useState(0)
  const [hist, setHist] = useState([96, 100])
  const [lives, setLives] = useState(3)
  const [line, setLine] = useState<{ text: string; good: boolean; on: boolean } | null>(null)
  const [used, setUsed] = useState<string[]>([])
  const [tried, setTried] = useState<string[]>([])
  const [cut, setCut] = useState(0)
  const [shaking, setShaking] = useState(false)
  const primary = useRef<HTMLButtonElement>(null)
  const last = round >= run.claims.length
  const q = CLAIMS[run.claims[Math.min(round, run.claims.length - 1)]]
  const [hits, setHits] = useState(0)
  const coat: Exhibit[] = [
    ...run.evidence.map((e) => EVIDENCE[e]),
    ...DISTRACTIONS.filter((x) => !used.includes(x.id)).map((x) => ({ ...x, distraction: x.text })),
  ].filter((x) => !tried.includes(x.id))
  useEffect(() => { if (line || last) primary.current?.focus({ preventScroll: true }) }, [line, last])

  const jolt = () => {
    if (S.settings.calm) return
    setShaking(true)
    setTimeout(() => setShaking(false), 380)
  }
  const present = (x: Exhibit) => {
    const hit = q.hits[x.id as EvidenceId]
    const stock = hist[hist.length - 1]
    if (hit) {
      audio.crash(hits)
      jolt()
      setHist([...hist, CRASH[hits]])
      setHits(hits + 1)
      setLine({ text: hit, good: true, on: true })
      return
    }
    audio.jingle()
    setLives(lives - 1)
    if (x.distraction) {
      setUsed([...used, x.id])
      setHist([...hist, stock - 4])
      setLine({ text: x.distraction, good: false, on: true })
    } else {
      setHist([...hist, Math.min(100, stock + 9)])
      setTried([...tried, x.id])
      setLine({ text: 'True, but it doesn’t answer what he just said. He smiles with all of his teeth.', good: false, on: false })
    }
  }
  const next = () => {
    audio.click()
    if (lives <= 0) return proceed(() => R.loseExpo(run))
    if (line?.on) {
      setRound(round + 1)
      setTried([])
    }
    setLine(null)
  }
  const slice = () => {
    const c = cut + 1
    setCut(c)
    jolt()
    audio.stamp(0.4 + c * 0.2)
    if (c === 3) {
      audio.nuke()
      setHist([...hist, 0, 0])
      S.ledger.justice++
      run.share = 0
      save()
    }
  }
  return (
    <Sheet label="The Agricultural Expo" class="expo-sheet">
      <div class={`expo ${shaking ? 'jolt' : ''}`}>
        <header>
          <h2>Agricultural Expo ’96</h2>
          <Ticker hist={hist} />
          <div class="lives" aria-label={`${lives} credibility left`}><span>Credibility</span>{[0, 1, 2].map((i) => <i key={i} class={i < lives ? 'on' : ''} />)}</div>
        </header>
        {!last ? (
          <>
            <div class="podium">
              <div class="slide"><small>SLIDE {round + 1} OF 3: {q.slide}</small><p>“{q.claim}”</p></div>
              <Exec sweat={hits} rattled={!!line?.good} />
              <p class="nameplate">Chip Yamworth III, SVP Tuber Semantics</p>
            </div>
            {line ? (
              <div class={`verdict ${line.good ? 'good' : ''}`} role="status">
                <p>{lives <= 0 ? 'Security takes your badge and your sweet potato. The keynote continues. There will be other crates.' : line.text}</p>
                <button ref={primary} class="btn red big" onClick={next}>{lives <= 0 ? 'Take the bus home' : line.good ? 'Press him' : line.on ? 'Next slide' : 'Try something else'}</button>
              </div>
            ) : (
              <div class="exhibits">
                <h3>What answers him?</h3>
                <div>
                  {coat.map((x) => <button key={x.id} class={`exhibit ${x.distraction ? 'distraction' : ''}`} onClick={() => present(x)}><b>{x.name}</b><span>{x.detail}</span>{x.distraction && <em>Not evidence. Skips the slide, costs 1 credibility.</em>}</button>)}
                  {!coat.length && <button class="exhibit distraction" onClick={() => present({ id: 'shrug', name: '', detail: '' })}><b>Shrug</b><span>You have nothing. You shrug beautifully.</span></button>}
                </div>
              </div>
            )}
          </>
        ) : (
          <div class={`finale cut${cut}`}>
            <h3>{['One thing left in your coat.', 'The room goes quiet.', 'Somebody screams “it’s orange!”', 'NOT A YAM.'][cut]}</h3>
            <div class="exhibit-a"><Art id="yam" kind="whole" /><Art id="yam" kind="whole" /><Art id="yam" kind="slice" /></div>
            <button ref={primary} class="btn red big" onClick={() => (cut < 3 ? slice() : proceed(() => R.winExpo(run), () => audio.discover()))}>{['Slam Exhibit A on the podium', 'Cut it open', 'Read out its family name', 'Accept the apology of an entire industry'][cut]}</button>
          </div>
        )}
      </div>
      <svg class="crowd" viewBox="0 0 1200 120" preserveAspectRatio="xMidYMax slice" aria-hidden="true">{Array.from({ length: 26 }, (_, i) => <path key={i} d={`M${i * 48 - 30} 130v-${22 + ((i * 7) % 5) * 5}q4-22 20-24a17 19 0 1118 0q18 2 22 24v60z`} fill={i % 2 ? '#0b080c' : '#171016'} />)}</svg>
    </Sheet>
  )
}
