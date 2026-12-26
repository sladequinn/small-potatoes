import { campaignOf, nerves, reaction } from '../game/chip.ts'
import { SEASONS, TRAITS } from '../game/data.ts'
import { dullness } from '../game/engine.ts'
import { CLAIMS, EVIDENCE } from '../game/evidence.ts'
import { lineage } from '../game/lineage.ts'
import * as R from '../game/run.ts'
import type { Run } from '../game/types.ts'
import { audio } from '../audio/audio.ts'
import { closeReveal, found, newFarm, proceed, toTitle } from './actions.ts'
import { Art, Sheet, TraitIcon } from './bits.tsx'
import { CaseFile, EvidenceIcon } from './Case.tsx'
import { Fax } from './Chip.tsx'
import { bump, fmt, money, S } from './store.ts'
import { Will } from './Will.tsx'

export function Campaign({ run }: { run: Run }) {
  const c = campaignOf(run)
  const dull = Math.round(dullness(run.share) * 100)
  return (
    <Sheet label={`Big Yam campaign: ${c.title}`} class="yam-sheet">
      <div class="win95">
        <div class="win-bar"><span>YAMCEL 97 – [SEASON_{run.season}_SYNERGY.YAM]</span></div>
        <div class="win-cells" aria-hidden="true"><span />{['A', 'B', 'C', 'D', 'E'].map((x) => <span key={x}>{x}</span>)}</div>
        <div class="win-body">
          <div class="burst"><span>{c.offer}</span></div>
          <p class="win-kicker">BIG YAM™ is proud to announce</p>
          <h2 class="wordart">{c.title}</h2>
          <p class="win-slogan">“{c.slogan}”</p>
          {run.fax && <Fax sweat={nerves(run)}>{run.fax}</Fax>}
          <table>
            <tbody>
              <tr><th>What it does</th><td>{c.effect}</td></tr>
              <tr><th>We control</th><td>{Math.round(run.share)}% of the market, and rising</td></tr>
              <tr><th>So</th><td>{!dull ? 'People can still taste things. We’re working on it.' : run.campaign === 'patent' ? `All your potatoes lose ${dull}% of their Flavor.` : `Your potatoes lose ${dull}% of their Flavor. Hybrids don’t.`}</td></tr>
              <tr><th>Your quota</th><td>{fmt(run.quota)}</td></tr>
            </tbody>
          </table>
          <button class="win-btn" data-autofocus onClick={() => proceed(() => R.afterCampaign(run))}>OK (I COMPLY)</button>
          <p class="win-fine">Yams may contain sweet potato. Sweet potatoes may contain lawyers. Offer void where botany is taught.</p>
        </div>
      </div>
    </Sheet>
  )
}

export function Inspector({ run }: { run: Run }) {
  const go = (c: R.InspectorChoice) => {
    const text = R.resolveInspector(run, c)
    S.reveals = [{ kind: 'inspector', text }]
    if (R.give(run, 'memo')) found(['memo'])
    S.afterReveals = () => {
      R.deal(run)
      bump()
    }
    audio.stamp(0.4)
    bump()
  }
  return (
    <Sheet label="Corporate inspection" class="yam-sheet">
      <div class="win95 memo">
        <div class="win-bar"><span>FIELD COMPLIANCE – VISIT 1 OF 1,000</span></div>
        <div class="win-body">
          <h2 class="wordart small">SURPRISE INSPECTION!</h2>
          <p>A man in an orange visor is at the gate. He has heard things about you. He has a clipboard and he isn’t afraid to look at it.</p>
          <div class="choices">
            <button class="win-btn" disabled={run.cash < 4} onClick={() => go('papers')}>Show him forged papers<small>{money(4)}. He leaves.</small></button>
            <button class="win-btn" onClick={() => go('alpaca')}>Hide it all under the alpaca<small>55% he leaves. 45% he tapes off two Valley plots.</small></button>
            <button class="win-btn" onClick={() => go('comply')}>Comply<small>He tapes off one Valley plot.</small></button>
          </div>
        </div>
      </div>
    </Sheet>
  )
}

export function PayoutSlip({ run }: { run: Run }) {
  const p = run.payout!
  const over = run.score / run.quota
  return (
    <Sheet label="Season payout">
      <div class="receipt">
        <h2>Season {run.season} sold</h2>
        <p class="receipt-score">{fmt(run.score)}<small>against a quota of {fmt(run.quota)}{over >= 2 ? `. That’s ${over >= 100 ? fmt(over) : over.toFixed(1)}× what they asked for.` : '.'}</small></p>
        <ul>
          <li><span>Cooperative payment</span><b>{money(p.base)}</b></li>
          {p.spare > 0 && <li><span>Harvests you didn’t need</span><b>{money(p.spare)}</b></li>}
          {p.interest > 0 && <li><span>Interest under the mattress</span><b>{money(p.interest)}</b></li>}
          {p.shareDrop > 0 && <li class="good"><span>Big Yam loses shelf space</span><b>{Math.round(run.share + p.shareDrop)}% → {Math.round(run.share)}%</b></li>}
          <li class="sum"><span>Paid in coins</span><b>{money(p.total)}</b></li>
        </ul>
        {over >= 2 && !run.won && <Fax sweat={nerves(run)}>{reaction(run, 'over')}</Fax>}
        <button class="btn red big" data-autofocus onClick={() => proceed(() => R.afterPayout(run))}>Take the money</button>
      </div>
    </Sheet>
  )
}

export function Crate({ run }: { run: Run }) {
  const price = R.cratePrice(run)
  const again = run.yam.offered > 1
  return (
    <Sheet label="Black-market crate" class="dark">
      <div class="crate-card">
        <div class="crate"><span class="crate-label">LOUISIANA YAMS</span><span class="crate-sub">GROCERY GRADE · THIS SIDE UP</span><Art id="yam" /></div>
        <div class="crate-text">
          <h2>{again ? 'The crate is back' : 'A crate, after midnight'}</h2>
          <p>{again
            ? 'Same truck, same driver, same crate. “Last one got found,” he says. “Hide this one better.”'
            : 'A truck with no plates leaves it by the wall. The label says yams. You pry the lid. You are a potato farmer, and you know a morning glory root when you see one.'}</p>
          <p><b>That is a sweet potato.</b> If you can grow one to maturity and carry it on stage, there isn’t a lawyer in Iowa who can call it anything else.</p>
          <ul class="terms">
            <li>Plants on the Valley Floor only.</li>
            <li>Needs three harvests in the ground, with three planted neighbours each time.</li>
            <li>Any less cover and Big Yam digs it up.</li>
          </ul>
          <div class="row">
            <button class="btn red big" data-autofocus disabled={run.cash < price} onClick={() => proceed(() => { R.takeCrate(run); R.openMarket(run) }, () => audio.discover())}>Smuggle it in<small>{price ? money(price) : 'Free. Suspiciously.'}</small></button>
            <button class="btn slate big" onClick={() => proceed(() => { run.yam.status = 'lost'; R.openMarket(run) })}>Leave it on the truck<small>He may come back</small></button>
          </div>
        </div>
      </div>
    </Sheet>
  )
}

export function ExpoInvite({ run }: { run: Run }) {
  return (
    <Sheet label="Agricultural Expo invitation" class="dark">
      <div class="ticket">
        <div class="ticket-stub">ADMIT ONE <br />TUBER</div>
        <div class="ticket-body">
          <p class="kicker">Des Moines, 1996</p>
          <h2>The National Agricultural Expo</h2>
          <p>Big Yam is giving the keynote. The topic is “What Is a Yam? (Whatever We Say).” Questions will be taken from the floor.</p>
          <p>You have Exhibit A in your coat. It is the size of a shoe and it is not a yam. Chip Yamworth III has three slides, and you can answer <b>{R.answerable(run)}</b> of them.</p>
          <CaseFile run={run} />
          <div class="row">
            <button class="btn red big" data-autofocus onClick={() => proceed(() => { run.phase = 'expo' }, () => audio.stamp(0.8))}>Take the bus to Iowa<small>End this</small></button>
            {run.season < SEASONS && <button class="btn slate big" onClick={() => proceed(() => R.openMarket(run))}>Not yet<small>Keep farming. The Expo will wait.</small></button>}
          </div>
        </div>
      </div>
    </Sheet>
  )
}

export function Reveals() {
  const r = S.reveals[0]
  if (!r) return null
  if (r.kind === 'hybrid') {
    const l = r.lin
    const [a, b] = l.parents!
    return (
      <Sheet key={l.id} label={`New hybrid: ${l.name}`} class="dark">
        <div class={`specimen ${l.mutated ? 'mutated' : ''}`}>
          <div class="specimen-art"><Art id={l.id} kind="plate" />{r.isNew && <span class="stamp">New lineage</span>}</div>
          <div class="specimen-text">
            <p class="parents"><Art id={a} kind="whole" /><i>×</i><Art id={b} kind="whole" /><span>{lineage(a).name} crossed with {lineage(b).name}</span></p>
            <h2>{l.name}</h2>
            <p class="sci"><em>{l.sci}</em>, {l.gloss}</p>
            <p>{l.blurb}</p>
            <p class="stats"><b class="yv">{l.yield} Yield</b><b class="fv">{l.flavor} Flavor</b>{l.mutated && <b class="mv">Mutation</b>}</p>
            {l.traits.map((t) => <p key={t} class="tline"><TraitIcon t={t} size={18} /><span><b>{TRAITS[t].name}.</b> {TRAITS[t].short}</span></p>)}
            <div class="row">
              <button class="btn red big" data-autofocus onClick={() => closeReveal()}>Keep the seed<small>Goes in your bag</small></button>
              <button class="btn slate big" onClick={() => closeReveal(true)}>Sell it<small>{money(4)}, no questions</small></button>
            </div>
            <button class="link" onClick={() => { audio.paper(); S.poster = l.id; bump() }}>Print its seed packet</button>
          </div>
        </div>
      </Sheet>
    )
  }
  if (r.kind === 'evidence') {
    const x = EVIDENCE[r.id]
    const run = S.run!
    const slides = run.claims.map((c, i) => (CLAIMS[c].hits[r.id] ? i + 1 : 0)).filter(Boolean)
    return (
      <Sheet key={r.id} label={`Evidence: ${x.name}`} class="dark">
        <div class="evidence-card">
          <EvidenceIcon e={r.id} size={70} />
          <div>
            <p class="kicker">Evidence</p>
            <h2>{x.name}</h2>
            <p>{x.found}</p>
            <p class="fact">{x.detail}</p>
            <p class="use">{!run.yam.offered ? 'Keep hold of it. You’ll know when.' : slides.length ? `This answers slide ${slides.join(' and ')} of Chip’s talk.` : 'It doesn’t answer any of Chip’s slides. It is still very satisfying to own.'}</p>
            <button class="btn red big" data-autofocus onClick={() => closeReveal()}>Into the coat</button>
          </div>
        </div>
      </Sheet>
    )
  }
  if (r.kind === 'extinct') {
    const l = lineage(r.id)
    return (
      <Sheet key={r.id} label={`${l.name} is extinct`} class="grave-sheet">
        <div class="grave">
          <Art id={l.id} kind="plate" />
          <h2>{l.name}</h2>
          <p class="dates"><em>{l.sci}</em><br />{l.gen ? 'Season 1' : 'c. 5000 BC'} – Season {S.run!.season}</p>
          {r.heirloom && <p><b>It had been in the family for {r.heirloom === 1 ? 'two farmers' : `${r.heirloom + 1} farmers`}.</b></p>}
          <p>That was the last one. It isn’t in your bag and nobody at the market has seen it. You are now the only person who remembers what it tasted like.</p>
          <p class="cost">Big Yam gains 3% of the market.</p>
          {!S.run!.won && <Fax sweat={nerves(S.run!)}>{reaction(S.run!, 'extinct')}</Fax>}
          <button class="btn paper big" data-autofocus onClick={() => closeReveal()}>Close the page</button>
        </div>
      </Sheet>
    )
  }
  if (r.kind === 'inspector') {
    return (
      <Sheet label="Inspection result" class="yam-sheet">
        <div class="win95 memo"><div class="win-bar"><span>VISIT SUMMARY</span></div><div class="win-body"><p class="result">{r.text}</p><button class="win-btn" data-autofocus onClick={() => closeReveal()}>Back to work</button></div></div>
      </Sheet>
    )
  }
  const copy = {
    grew: { h: 'It’s growing', p: `Nobody looked twice. ${R.YAM_GROWTH - S.run!.yam.growth} more ${R.YAM_GROWTH - S.run!.yam.growth === 1 ? 'harvest' : 'harvests'} under cover and it’s ready for the stage. It stays in the ground, so plan around it.`, b: 'Cover it with leaves' },
    proof: { h: 'Exhibit A', p: 'You lift it out at night. Orange flesh, five-lobed leaves, a flower like a morning glory because it is one. Finish this season and there will be a bus to Iowa.', b: 'Wrap it in newspaper' },
    confiscated: { h: 'They found it', p: 'Not enough cover. An orange van, two men in visors, and a hole where your evidence was. The driver with no plates will probably try again after this season.', b: 'Fill in the hole' },
  }[r.what]
  return (
    <Sheet key={r.what} label={copy.h} class="dark">
      <div class={`grave yamcard ${r.what}`}>
        <Art id="yam" kind="plate" />
        <h2>{copy.h}</h2>
        <p>{copy.p}</p>
        <button class="btn red big" data-autofocus onClick={() => closeReveal()}>{copy.b}</button>
      </div>
    </Sheet>
  )
}

export function GameOver({ run }: { run: Run }) {
  const why = {
    quota: `You were ${fmt(Math.max(1, run.quota - run.score))} short.`,
    share: 'Big Yam controls 100% of the market. The town no longer remembers other foods.',
    seeds: 'You ran out of seeds. There is nothing left to plant.',
  }[run.lossReason ?? 'quota']
  return (
    <Sheet label="The farm is lost" class="yam-sheet">
      <div class="win95 foreclosure">
        <div class="win-bar"><span>FORECLOSE.EXE</span></div>
        <div class="win-body">
          <p class="win-kicker">Coming soon to this mountain</p>
          <h2 class="wordart">DRIVE-THRU #40,417</h2>
          <p class="why">{why}</p>
          <table>
            <tbody>
              <tr><th>Reached</th><td>Season {run.season}</td></tr>
              <tr><th>Best harvest</th><td>{fmt(run.best)}</td></tr>
              <tr><th>Hybrids bred</th><td>{run.discoveredThisRun.length}</td></tr>
              <tr><th>Lineages lost</th><td>{run.extinct.length ? run.extinct.map((x) => lineage(x).name).join(', ') : 'None'}</td></tr>
            </tbody>
          </table>
          <p>Your Ledger survives. They always forget to check the Ledger.</p>
          <Will run={run} />
          <div class="row">
            <button class="btn red big" data-autofocus onClick={newFarm}>Inherit another farm</button>
            <button class="btn paper big" onClick={toTitle}>Title screen</button>
          </div>
        </div>
      </div>
    </Sheet>
  )
}

export function Ending({ run }: { run: Run }) {
  const again = () => proceed(() => R.openMarket(run), () => audio.stamp(0.6))
  return (
    <Sheet label={run.won ? 'Botanical justice' : 'You survived'} class="dark">
      <div class={`newspaper ${run.won ? 'won' : ''}`}>
        <p class="masthead"><span>The Highland Tuber</span><small>{run.won ? 'Extra edition' : 'Page 14, below the crossword'}</small></p>
        <h2>{run.won ? 'IT WAS A SWEET POTATO' : 'LOCAL FARM STILL THERE'}</h2>
        <div class="columns">
          <div class="photo"><Art id={run.won ? 'yam' : 'leona'} kind="plate" /><small>{run.won ? 'Exhibit A, photographed moments before it was eaten.' : 'A potato, seen here not being a fry.'}</small>{run.won && <span class="stamp giant">Not a yam</span>}</div>
          <div>
            {run.won ? (
              <>
                <p>Des Moines. Big Yam’s stock fell to 0% on Friday after a farmer from the Peruvian highlands cut open a “Louisiana yam” on live television and read its family name aloud.</p>
                <p>“Convolvulaceae,” the farmer said. Several shareholders wept. The company’s senior vice president for tuber semantics was last seen in the car park, peeling the sticker off his own lunch.</p>
              </>
            ) : (
              <>
                <p>Eight seasons, eight quotas, one mountain. The terraces hold. The potatoes have names. The town can still, on a good day, taste them.</p>
                <p>Big Yam declined to comment, except to say that it is all yams. Somewhere there is a truck with no plates and a crate that says otherwise.</p>
              </>
            )}
            <p class="stats-line">Best harvest {fmt(run.best)}. Hybrids bred: {run.discoveredThisRun.length}. Lineages lost: {run.extinct.length}.</p>
          </div>
        </div>
        <Will run={run} />
        <div class="row">
          <button class="btn red big" data-autofocus onClick={again}>One more season<small>The quotas keep climbing</small></button>
          <button class="btn paper big" onClick={newFarm}>New farm</button>
          <button class="btn slate big" onClick={toTitle}>Title screen</button>
        </div>
      </div>
    </Sheet>
  )
}
