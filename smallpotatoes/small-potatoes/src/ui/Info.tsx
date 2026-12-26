import type { ComponentChildren } from 'preact'
import { campaignOf } from '../game/chip.ts'
import { COMBOS, RELICS, SOILS, TRAITS } from '../game/data.ts'
import { dullness } from '../game/engine.ts'
import { EVIDENCE } from '../game/evidence.ts'
import * as R from '../game/run.ts'
import type { RelicId, Run, SoilId } from '../game/types.ts'
import { closeInfo } from './actions.ts'
import { Glyph, RelicIcon, Sheet, TraitIcon } from './bits.tsx'
import { CaseFile } from './Case.tsx'
import { fmt, fmtF, money, S, type Topic } from './store.ts'

interface Page { title: string; icon?: ComponentChildren; what: ComponentChildren; get?: ComponentChildren; use?: ComponentChildren; now?: ComponentChildren; labels?: [string, string] }

const COIN = 'M12 2a10 10 0 100 20 10 10 0 000-20zm-1.500 4h3v2h3v2.500h-6v1h6V17h-3v2h-3v-2h-3v-2.500h6v-1h-6V8h3z'
const EYE = 'M12 5c6 0 10 7 10 7s-4 7-10 7S2 12 2 12s4-7 10-7zm0 3a4 4 0 100 8 4 4 0 000-8zm0 2.500a1.500 1.500 0 110 3 1.500 1.500 0 010-3z'
const SEED = 'M6 4h12v3H6zM4 8h16l-2 13H6zm8 3c-3 2-3 5 0 7 3-2 3-5 0-7z'
const LINK = 'M2 8h7v8H2zm13 0h7v8h-7zM9 11h6v2H9z'
const Badge = ({ d, bg }: { d: string; bg: string }) => <span class="info-icon" style={{ background: bg }}><Glyph d={d} size={44} /></span>

function page(run: Run, topic: Topic): Page {
  const dull = Math.round(dullness(run.share) * 100)
  if (topic.startsWith('relic:')) {
    const r = RELICS[topic.slice(6) as RelicId]
    return { title: r.name, icon: <RelicIcon r={r.id} size={44} />, what: r.text, use: `It works by itself for as long as you own it. You can sell it at the market for ${money(R.sellValue(r.id))}.`, now: r.quip }
  }
  switch (topic) {
    case 'chuno': return {
      title: 'Chuño', icon: <Badge d={TRAITS.freezedry.icon} bg="#4f6d8c" />,
      what: 'Say CHOON-yo. Potatoes freeze-dried by the mountain at night. They keep for years, so the underground takes them as money.',
      get: <>Plant a <b>Freeze-Drier</b>, like Ruk’i, on the top terrace. You earn 1 each time it is harvested there.</>,
      use: <>Spend it at the market on billboards and tasting menus. 1 chuño does the work of {money(2)}.{run.relics.includes('salt') ? <b> You own Ancestral Salt, which pays you for hoarding it, so spend carefully.</b> : ' There is no prize for saving it.'}</>,
      now: `You have ${run.chuno}.`,
    }
    case 'share': return {
      title: 'Big Yam’s share', icon: <Badge d="M4 20V10h4v10zm6 0V4h4v16zm6 0v-7h4v7z" bg="#d94f00" />,
      what: <>How much of the market Big Yam controls. Above 20%, people forget what food tastes like and your <b>ordinary potatoes lose Flavor</b>. At 100% you lose the farm.</>,
      labels: ['Why it moves', 'How to fight it'],
      get: 'It climbs every season, and by 3% whenever one of your varieties dies out.',
      use: <>Tear down billboards ({R.BILLBOARD_SHARE}% off each), sell at least double your quota, or grow <b>hybrids</b>, which keep all their Flavor.</>,
      now: `Big Yam controls ${Math.round(run.share)}% of the market. Your ordinary potatoes ${dull ? `lose ${dull}% of their Flavor.` : 'keep all their Flavor.'}`,
    }
    case 'heat': return {
      title: 'Inspector heat', icon: <Badge d={EYE} bg="#d94f00" />,
      what: <>How suspicious Big Yam is of you. At <b>{R.HEAT_LIMIT}</b>, a man with a clipboard visits at the start of next season.</>,
      labels: ['What raises it', 'What he does'],
      get: 'Each billboard or tasting menu adds 1. Forging papers at the market takes 2 away.',
      use: <>Pay him {money(4)} and he leaves. Comply and he tapes off one Valley plot for the season. Or hide everything under the alpaca and hope.</>,
      now: `Heat is ${run.heat} of ${R.HEAT_LIMIT}. ${run.heat >= R.HEAT_LIMIT ? 'He is on his way.' : `${R.HEAT_LIMIT - run.heat} more and he visits.`} After a visit it drops back to 0.`,
    }
    case 'seeds': return {
      title: 'Your seeds', icon: <Badge d={SEED} bg="#4a5426" />,
      what: <>Every seed you own. Each harvest you draw {R.HAND_SIZE} of them. Afterwards, whatever survived comes back.</>,
      labels: ['Copy a seed', 'Remove a seed'],
      get: 'Adds another of the same variety. Copy anything you only have one of, so a single frost can’t make it extinct.',
      use: 'Takes one out for good. With fewer dull seeds, your best ones turn up more often.',
      now: `You own ${Object.values(run.seeds).filter((x) => x !== 'yam').length} seeds of ${R.livingLineages(run)} varieties.`,
    }
    case 'soil': {
      const here = [...new Set(run.soils.filter(Boolean))] as SoilId[]
      return {
        title: 'Special plots', icon: <Badge d={SOILS.spring.icon} bg="#2c5580" />,
        what: 'Some plots have something odd in the ground. They move every season, and what you plant on them, or beside them, matters.',
        now: here.length ? <ul class="info-list">{here.map((s) => <li key={s}><span class="ticon" style={{ background: SOILS[s].color, color: '#120f12' }}><Glyph d={SOILS[s].icon} size={20} /></span><span><b>{SOILS[s].name}.</b> {SOILS[s].text}</span></li>)}</ul> : 'None this season.',
      }
    }
    case 'combos': {
      const known = COMBOS.filter((c) => S.ledger.combos.includes(c.id))
      return {
        title: 'Good neighbours', icon: <Badge d={LINK} bg="#b3202c" />,
        what: <>Certain traits set each other off. Plant one <b>next to</b> the other and the pair pays a bonus, once per harvest. Fat gold dots join a working pair.</>,
        now: <><p>You’ve found {known.length} of {COMBOS.length}. The Ledger keeps the list.</p><ul class="info-list">{known.slice(-3).map((c) => <li key={c.id}><TraitIcon t={c.pair[0]} size={18} /><TraitIcon t={c.pair[1]} size={18} /><span><b>{c.name}.</b> {c.text}</span></li>)}</ul></>,
      }
    }
    case 'case': return {
      title: 'The case against Big Yam', icon: <Badge d={EVIDENCE.memo.icon} bg="#7d1420" />,
      what: 'If your sweet potato survives, you take it to the Agricultural Expo and argue with Chip Yamworth III on stage. He has three slides. You’ll need something to answer each one.',
      get: 'Evidence turns up as you farm and make trouble. The market lists what is still out there, and sometimes sells a piece.',
      use: 'Read his slides in the market and collect what answers them. Each slide has two good answers. A haiku and an alpaca can each get you past one, at a cost.',
      now: <><p>You can answer {R.answerable(run)} of 3.</p><CaseFile run={run} /></>,
    }
    case 'quota': return {
      title: 'Market quota', icon: <Badge d="M4 2h16v20H4zM7 6h10v2H7zm0 5h10v2H7zm0 5h6v2H7z" bg="#b3202c" />,
      what: `Sell this much across ${R.HARVESTS} harvests or lose the farm. It goes up every season.`,
      use: `Beat it early and each harvest left over pays ${money(2)}. Sell double and Big Yam loses 4% of the market. Sell five times over and it loses 8%.`,
      now: `${fmt(run.score)} sold of ${fmt(run.quota)}.`,
    }
    case 'score': {
      const f = R.forecast(run)
      return {
        title: 'Yield × Flavor', icon: <Badge d={TRAITS.yield.icon} bg="#a35a16" />,
        what: <>Every plant adds <b class="yv">Yield</b> and <b class="fv">Flavor</b>. Your harvest is one times the other, so you want plenty of both.</>,
        use: 'The harvest climbs from the valley to the peak. Anything that multiplies is worth most near the end, so put it high up.',
        now: `Right now: ${fmt(f.yield)} × ${fmtF(f.flavor)} = ${fmt(f.score)}. The forecast is always exact.`,
      }
    }
    case 'harvests': return { title: 'Harvests', icon: <Badge d="M4 4c8-3 16 2 16 10l-4-1c0-5-5-8-10-6zM3 21l8-9 2 2-8 9z" bg="#b3202c" />, what: `You get ${R.HARVESTS} harvests a season. After each one you draw fresh seeds.`, use: `Beat the quota with harvests to spare and each is worth ${money(2)}.`, now: `${run.harvestsLeft} left this season.` }
    case 'compost': return { title: 'Compost', icon: <Badge d="M5 8h14l-2 14H7zM4 5h16v2H4zM9 2h6v2H9z" bg="#4a5426" />, what: 'Swaps a seed in your hand for another one. The old seed isn’t lost, it goes to the bottom of the pile.', use: 'Pick a seed, then press Compost. Use it to go looking for a variety your best plot needs.', now: run.campaign === 'rebrand' ? 'Banned this season, by Big Yam.' : `${run.compostsLeft} left this season.` }
    case 'cash': return { title: 'Cash', icon: <Badge d={COIN} bg="#6d5418" />, what: 'Pays for relics, seeds and mischief at the market after each season.', get: `Beating a quota pays, and so do unused harvests and Gourmet potatoes. You also earn ${money(1)} interest for every ${money(5)} you’re holding, up to ${money(5)}.`, use: 'Relics are the best thing you can buy early. They work every harvest for the rest of the run.', now: `You have ${money(run.cash)}.` }
    default: {
      const c = campaignOf(run)
      return { title: 'This season’s campaign', icon: <Badge d="M3 9v6h4l8 5V4L7 9zm14-1v8c3-1 3-7 0-8z" bg="#d94f00" />, what: <><b>{c.title}.</b> {c.effect}</>, use: 'It ends with the season. Chip picks the next one by looking at what you leaned on, so what you do now is what he’ll go after.', now: run.fax ? `Chip wrote: “${run.fax}”` : undefined }
    }
  }
}

export function Info({ run }: { run: Run }) {
  const { topic, first } = S.info!
  const p = page(run, topic)
  const [a, b] = p.labels ?? ['How to get it', 'What to do with it']
  return (
    <Sheet key={topic} label={p.title} class="dark info-sheet" onClose={closeInfo}>
      <div class="info">
        {first && <span class="stamp">New</span>}
        <header>{p.icon}<h2>{p.title}</h2></header>
        <p class="info-what">{p.what}</p>
        {(p.get || p.use) && <dl>
          {p.get && <div><dt>{a}</dt><dd>{p.get}</dd></div>}
          {p.use && <div><dt>{b}</dt><dd>{p.use}</dd></div>}
        </dl>}
        {p.now && <div class="info-now">{p.now}</div>}
        <button class="btn red big" data-autofocus onClick={closeInfo}>Got it</button>
        {first && <small class="info-again">Tap its name or number any time to see this again.</small>}
      </div>
    </Sheet>
  )
}
