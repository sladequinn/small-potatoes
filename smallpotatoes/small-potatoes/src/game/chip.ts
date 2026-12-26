import { CAMPAIGNS, COMBOS, TRAITS } from './data.ts'
import type { Campaign } from './data.ts'
import type { CampaignId, Habits, Run, TraitId } from './types.ts'

export const freshHabits = (): Habits => ({ traits: {}, rows: [0, 0, 0], links: 0, composts: 0, billboards: 0, hybrids: 0, over: 0 })

/** Never the traits that keep plants alive: a ban should cost you points, not your last heirloom. */
const BANNABLE: TraitId[] = ['yield', 'neon', 'twin', 'mimic', 'stampede', 'ancestral', 'floral', 'gourmet']

function favourite(h: Habits): [TraitId, number] | null {
  const top = BANNABLE.map((t): [TraitId, number] => [t, h.traits[t] ?? 0]).sort((a, b) => b[1] - a[1])[0]
  return top[1] > 0 ? top : null
}
const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`)

/** What Chip would do about you, how badly he wants to, and what he'd write on the fax. */
function grievances(run: Run): { id: CampaignId; weight: number; ban?: TraitId; fax: string }[] {
  const h = run.habits
  const fav = favourite(h)
  const out: ReturnType<typeof grievances> = []
  if (fav) {
    const [t, n] = fav
    out.push(t === 'neon'
      ? { id: 'beige', weight: n, ban: t, fax: `Purple, ${times(n)}. In one season. I had to sit down in a beige room. So now everywhere is a beige room.` }
      : { id: 'ban', weight: n, ban: t, fax: `You used ${TRAITS[t].name} ${times(n)} last season. I have a man who counts. He is very tired and he hates you.` })
  }
  if (h.links > 14) out.push({ id: 'uniform', weight: h.links / 4, fax: `${h.links} incidents of potatoes touching other potatoes. I’m not angry. The ordinance is angry.` })
  if (h.rows[1] >= 9) out.push({ id: 'roads', weight: h.rows[1] / 2, fax: 'You seem to like that middle terrace. I like it too. I like it as an off-ramp.' })
  if (h.rows[2] >= 11) out.push({ id: 'duster', weight: h.rows[2] / 2.5, fax: 'Lovely busy valley you’ve got. We flew over it. We’ll be flying over it again.' })
  if (h.composts >= 3) out.push({ id: 'rebrand', weight: h.composts * 1.6, fax: `You threw back ${h.composts} seeds. Picky! I’ve arranged for you to be less picky.` })
  if (h.hybrids >= 1) out.push({ id: 'patent', weight: 3 + h.hybrids * 3, fax: `A little bird says you bred ${h.hybrids === 1 ? 'something' : 'some things'}. Congratulations! I own ${h.hybrids === 1 ? 'it' : 'them'} now.` })
  if (h.billboards >= 1) out.push({ id: 'coupon', weight: 2 + h.billboards * 3, fax: 'Somebody pulled my face off a hillside. I’m not saying it was you. I’m saying: coupons.' })
  if (h.over >= 2) out.push({ id: 'fries', weight: Math.min(9, h.over * 2.5), fax: `You sold ${h.over >= 10 ? Math.round(h.over) : h.over.toFixed(1)}× what we asked for. Naturally, I asked for more.` })
  return out
}

const IDLE = [
  'I looked at your file and there was nothing in it, so I did this for fun.',
  'Nothing personal. I spun a wheel. The wheel is orange.',
  'My therapist says I should reach out to people. Here is me reaching out.',
  'You’ve been quiet. I don’t like quiet. It sounds like farming.',
]

/** Chip mostly answers what you did last season, and sometimes just has a bad morning. */
export function retaliate(run: Run, rand: () => number) {
  const all = grievances(run).filter((g) => !run.usedCampaigns.includes(g.id))
  if (all.length && rand() < 0.75) {
    let t = rand() * all.reduce((s, g) => s + g.weight ** 1.5, 0)
    const g = all.find((x) => (t -= x.weight ** 1.5) <= 0) ?? all[0]
    return { id: g.id, banned: g.ban ?? null, fax: g.fax }
  }
  const usable = (id: CampaignId) => id !== 'none' && id !== 'ban' && !(id === 'patent' && !Object.keys(run.hybrids).length)
  let pool = (Object.keys(CAMPAIGNS) as CampaignId[]).filter((c) => usable(c) && !run.usedCampaigns.includes(c))
  if (!pool.length) {
    run.usedCampaigns = []
    pool = (Object.keys(CAMPAIGNS) as CampaignId[]).filter(usable)
  }
  const id = pool[Math.floor(rand() * pool.length)]
  return { id, banned: id === 'beige' ? ('neon' as TraitId) : null, fax: IDLE[Math.floor(rand() * IDLE.length)] }
}

export function campaignOf(run: Run): Campaign {
  const c = CAMPAIGNS[run.campaign]
  if (run.campaign !== 'ban' || !run.banned) return c
  const name = TRAITS[run.banned].name
  return { ...c, title: `RECALL: ${name.toUpperCase()}`, effect: `${name} does nothing this season.` }
}

/** 0 is smug, 1 is rattled, 2 is unravelling. */
export const nerves = (run: Run) => (run.share >= 45 ? 0 : run.share >= 22 ? 1 : 2)

export const REACT = {
  billboard: [
    'That was my good side.',
    'I can see the hole from my helicopter. It is a very sad hole.',
    'Fine. FINE. I never liked outdoor advertising. I’m crying for an unrelated reason.',
  ],
  tasting: [
    'Twelve courses? I had one course. It was a fry. I was happy.',
    'I’ve heard people are “savouring” things. Please make them stop.',
    'A man in Accounts asked me what umami was. I had to let him go.',
  ],
  over: [
    'Enjoy it. I’ve asked for a bigger number next time. I love big numbers.',
    'My chart is supposed to go the other way. I’ve turned the chart round.',
    'I showed the board your sales. One of them clapped. I’ve written down which one.',
  ],
  extinct: [
    'Our condolences on your loss of product. We have a coupon for moments like this.',
    'I sent a fruit basket. It’s all yams. You know what I mean by yams.',
    'I was going to gloat and then I felt something. It has passed.',
  ],
}
export const reaction = (run: Run, k: keyof typeof REACT) => REACT[k][nerves(run)]

export const comboOf = (id: string) => COMBOS.find((c) => c.id === id)!
