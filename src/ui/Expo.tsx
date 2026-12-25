import { useEffect, useRef, useState } from 'preact/hooks'
import * as R from '../game/run.ts'
import { maker } from '../game/rng.ts'
import type { Run } from '../game/types.ts'
import { audio } from '../audio/audio.ts'
import { proceed } from './actions.ts'
import { Art, Sheet } from './bits.tsx'
import { S, save } from './store.ts'

interface Exhibit { id: string; name: string; detail: string }
const EXHIBITS: Exhibit[] = [
  { id: 'label', name: 'The can’s own fine print', detail: 'US labelling rules: anything sold as “yams” that isn’t must also say “sweet potato.” It does. In 4-point type.' },
  { id: 'flower', name: 'A pressed flower', detail: 'From your own plant. Trumpet-shaped, purple throat: a morning glory, family Convolvulaceae. True yams are Dioscoreaceae.' },
  { id: 'memo', name: 'A Louisiana marketing memo, 1930s', detail: 'Growers agree to call their soft orange sweet potatoes “yams,” so shoppers can tell them from the dry pale kind.' },
  { id: 'haiku', name: 'A strongly worded haiku', detail: '“Orange, yes, and sweet / but the vine knows its own name / your honour, please look.”' },
  { id: 'alpaca', name: 'An alpaca', detail: 'Character witness. Has seen things. Will not elaborate.' },
]
const ROUNDS = [
  { claim: 'It says YAM on the can. A can cannot lie. That is what cans are for.', slide: 'SLIDE 1: THE CAN IS ALWAYS RIGHT', answer: 'label', hit: 'You read the bottom of the can aloud. “Sweet potatoes.” Somebody in row nine says “huh.”', to: 71 },
  { claim: 'Fine. Sweet potatoes, yams, they’re cousins! Same family. Look at them hugging!', slide: 'SLIDE 2: ONE BIG HAPPY FAMILY™', answer: 'flower', hit: 'Two different families. Two different orders. You hold up the flower and the botanists in the back stand, all four of them.', to: 38 },
  { claim: 'And who decided to call it a yam, hm? Nobody! It’s just tradition! It’s folklore!', slide: 'SLIDE 3: NOBODY DID THIS', answer: 'memo', hit: 'It was a marketing decision and you brought the memo. He reads it twice. He is sweating beige.', to: 9 },
]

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

/** Chip Yamworth III: airbrushed, laminated, and increasingly damp. */
function Exec({ sweat, rattled }: { sweat: number; rattled: boolean }) {
  return (
    <svg class={`exec ${rattled ? 'rattled' : ''}`} viewBox="0 0 220 250" aria-hidden="true">
      <defs>
        <linearGradient id="tan" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd9a0" /><stop offset=".55" stop-color="#f0a45a" /><stop offset="1" stop-color="#c97430" /></linearGradient>
        <linearGradient id="gloss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc08a" /><stop offset=".48" stop-color="#ff7a10" /><stop offset=".52" stop-color="#e85000" /><stop offset="1" stop-color="#ff8c2e" /></linearGradient>
        <linearGradient id="suit" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#cbb27a" /><stop offset=".5" stop-color="#f2e4c0" /><stop offset="1" stop-color="#a8905a" /></linearGradient>
      </defs>
      <path d="M8 250c0-46 26-66 66-72h72c40 6 66 26 66 72z" fill="url(#suit)" stroke="#5a3a10" stroke-width="3" />
      <path d="M84 176l26 34 26-34-4 74H88z" fill="#fff" /><path d="M102 200h16l8 50h-32z" fill="url(#gloss)" stroke="#a83c00" stroke-width="2" />
      <path d="M90 150h40v34l-20 22-20-22z" fill="#d98a45" />
      <path d="M52 84c0-46 26-66 58-66s58 20 58 66c0 54-26 84-58 84S52 138 52 84z" fill="url(#tan)" stroke="#8a4a10" stroke-width="3" />
      <ellipse cx="86" cy="62" rx="16" ry="8" fill="#fff" opacity=".5" transform="rotate(-24 86 62)" />
      <circle cx="88" cy="92" r="9" fill="#fff" /><circle cx="134" cy="92" r="9" fill="#fff" /><circle cx={rattled ? 84 : 90} cy="93" r="4.5" /><circle cx={rattled ? 138 : 136} cy="93" r="4.5" />
      <path d={rattled ? 'M74 74l24-6M148 74l-24-6' : 'M74 78q12-10 26-3M148 78q-12-10-26-3'} stroke="#7a3f10" stroke-width="6" fill="none" stroke-linecap="round" />
      <path d="M110 96l-7 18h12" fill="none" stroke="#a85f20" stroke-width="3" />
      <path d={rattled ? 'M82 138q28-14 56 0l-4 10q-24-10-48 0z' : 'M76 122h68q-4 30-34 30t-34-30z'} fill="#fff" stroke="#7a2d00" stroke-width="3" />
      {!rattled && <path d="M88 122v20M100 122v28M110 122v30M120 122v28M132 122v20" stroke="#c9c9c9" stroke-width="1.500" />}
      <path d="M44 56c4-34 34-48 66-48s62 14 66 48q-66-18-132 0z" fill="url(#gloss)" stroke="#a83c00" stroke-width="3" /><path d="M36 58q74-24 148 0l6 10q-80-20-160 0z" fill="#ff8c2e" stroke="#a83c00" stroke-width="3" />
      <text x="110" y="40" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-style="italic" font-size="19" fill="#fff">YAM!</text>
      {Array.from({ length: sweat * 3 }, (_, i) => <path key={i} d={`M${62 + ((i * 37) % 96)} ${76 + ((i * 23) % 60)}q-5 8 0 11q5-3 0-11`} fill="#f7e6c4" stroke="#b89a60" stroke-width="1.500" />)}
    </svg>
  )
}

export function Expo({ run }: { run: Run }) {
  const [round, setRound] = useState(0)
  const [hist, setHist] = useState([96, 100])
  const [lives, setLives] = useState(3)
  const [line, setLine] = useState<{ text: string; good: boolean } | null>(null)
  const [used, setUsed] = useState<string[]>([])
  const [tried, setTried] = useState<string[]>([])
  const [cut, setCut] = useState(0)
  const [shaking, setShaking] = useState(false)
  const primary = useRef<HTMLButtonElement>(null)
  const last = round >= ROUNDS.length
  const q = ROUNDS[Math.min(round, ROUNDS.length - 1)]
  useEffect(() => { if (line || last) primary.current?.focus({ preventScroll: true }) }, [line, last])

  const jolt = () => {
    if (S.settings.calm) return
    setShaking(true)
    setTimeout(() => setShaking(false), 380)
  }
  const present = (x: Exhibit) => {
    if (x.id === q.answer) {
      audio.crash(round)
      jolt()
      setHist([...hist, q.to])
      setUsed([...used, x.id])
      setTried([])
      setLine({ text: q.hit, good: true })
    } else {
      const left = lives - 1
      audio.jingle()
      setLives(left)
      setHist([...hist, Math.min(100, hist[hist.length - 1] + 9)])
      setTried([...tried, x.id])
      setLine({
        good: false,
        text: x.id === 'alpaca' ? 'The alpaca chews. The jury of agronomists finds this moving but inconclusive.' : x.id === 'haiku' ? 'Polite applause. It was a good haiku. It wasn’t evidence.' : 'True, but it doesn’t answer what he just said. He smiles with all of his teeth.',
      })
    }
  }
  const next = () => {
    audio.click()
    if (lives <= 0) return proceed(() => R.loseExpo(run))
    if (line?.good) setRound(round + 1)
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
              <div class="slide"><small>{q.slide}</small><p>“{q.claim}”</p></div>
              <Exec sweat={round} rattled={!!line?.good} />
              <p class="nameplate">Chip Yamworth III, SVP Tuber Semantics</p>
            </div>
            {line ? (
              <div class={`verdict ${line.good ? 'good' : ''}`} role="status">
                <p>{lives <= 0 ? 'Security takes your badge and your sweet potato. The keynote continues. There will be other crates.' : line.text}</p>
                <button ref={primary} class="btn red big" onClick={next}>{lives <= 0 ? 'Take the bus home' : line.good ? 'Press him' : 'Try something else'}</button>
              </div>
            ) : (
              <div class="exhibits">
                <h3>Which exhibit answers him?</h3>
                <div>{EXHIBITS.filter((x) => !used.includes(x.id)).map((x) => <button key={x.id} class="exhibit" disabled={tried.includes(x.id)} onClick={() => present(x)}><b>{x.name}</b><span>{x.detail}</span></button>)}</div>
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
