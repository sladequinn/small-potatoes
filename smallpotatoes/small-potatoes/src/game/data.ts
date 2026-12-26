import type { CampaignId, ComboId, FarmId, Lineage, Relic, RelicId, SoilId, TraitId } from './types.ts'

export interface TraitInfo {
  name: string
  text: string
  short: string
  adj: string
  noun: string
  /** 24x24 icon path, shared by the DOM chips and the canvas. */
  icon: string
}

export const TRAITS: Record<TraitId, TraitInfo> = {
  yield: {
    name: 'High Yield', short: '+10 Yield per neighbour', text: '+10 Yield for every neighbour, whatever it is.',
    adj: 'Bountiful', noun: 'Landlord',
    icon: 'M12 2l4 6h-3v4h6l-4 5h-2v5h-2v-5H9l-4-5h6V8H8z',
  },
  neon: {
    name: 'Neon Flesh', short: '+3 Flavor per different neighbour', text: '+3 Flavor for every neighbour of a different variety.',
    adj: 'Radiant', noun: 'Lantern',
    icon: 'M12 1l2.2 6.2L20 4l-3.2 5.8L23 12l-6.2 2.2L20 20l-5.8-3.2L12 23l-2.2-6.2L4 20l3.2-5.8L1 12l6.2-2.2L4 4l5.8 3.2z',
  },
  frost: {
    name: 'Frost-Proof', short: 'Keeps neighbours alive in frost', text: 'Survives the Freeze Line and keeps every neighbour alive up there too.',
    adj: 'Unbothered', noun: 'Blanket',
    icon: 'M11 2h2v5l3-3 1.5 1.5L13 10v1h1l4.500-4.500L20 8l-3 3h5v2h-5l3 3-1.500 1.500L14 13h-1v1l4.500 4.500L16 20l-3-3v5h-2v-5l-3 3-1.500-1.500L11 14v-1h-1l-4.500 4.500L4 16l3-3H2v-2h5L4 8l1.500-1.500L10 11h1v-1L6.500 5.500 8 4l3 3z',
  },
  freezedry: {
    name: 'Freeze-Drier', short: '×2 and 1 chuño at the Freeze Line', text: 'At the Freeze Line it freeze-dries into chuño: ×2 Flavor, and you bank 1 chuño to spend at the market.',
    adj: 'Bitter', noun: 'Mummy',
    icon: 'M5 3h14l-5 8v2l5 8H5l5-8v-2zM9 6l3 4 3-4z',
  },
  blight: {
    name: 'Blight-Immune', short: 'Keeps neighbours safe from blight', text: 'Neither it nor its neighbours can catch blight. +15 Yield on the Valley Floor.',
    adj: 'Smug', noun: 'Apothecary',
    icon: 'M12 1l9 4v7c0 6-4.500 9.500-9 11-4.500-1.500-9-5-9-11V5zM10.500 7v3.500H7v3h3.500V17h3v-3.500H17v-3h-3.500V7z',
  },
  twin: {
    name: 'Twin-Eyed', short: 'Harvested twice', text: 'Harvested twice. Everything it does, it does again.',
    adj: 'Repeating', noun: 'Echo',
    icon: 'M7 5a6 7 0 100 14A6 7 0 007 5zm0 4a2 3 0 110 6 2 3 0 010-6zM17 5a6 7 0 100 14 6 7 0 000-14zm0 4a2 3 0 110 6 2 3 0 010-6z',
  },
  mimic: {
    name: 'Gossip', short: 'Copies its neighbours’ traits', text: 'Copies every trait its neighbours have. Denies everything.',
    adj: 'Whispering', noun: 'Informant',
    icon: 'M2 4h20v13h-9l-6 5v-5H2zM6 9v3h3V9zm5 0v3h3V9zm5 0v3h3V9z',
  },
  stampede: {
    name: 'Stampede', short: '×2 Flavor, tramples the plot to its right', text: '×2 Flavor, anywhere. Tramples the plot to its right, which then scores nothing.',
    adj: 'Charging', noun: 'Bull',
    icon: 'M1 4c3 0 4 3 6 4h10c2-1 3-4 6-4-1 5-3 7-5 8l-2 8-4 3-4-3-2-8C4 11 2 9 1 4zm8 8v2h2v-2zm4 0v2h2v-2z',
  },
  ancestral: {
    name: 'Ancestral', short: '×0.1 Flavor per variety on the mountain', text: 'Multiplies Flavor by 0.1 more for each different variety planted. Seven varieties is ×1.7.',
    adj: 'Venerable', noun: 'Grandmother',
    icon: 'M10 2h4v4h4v4h4v4h-4v4h-4v4h-4v-4H6v-4H2v-4h4V6h4zM10 10v4h4v-4z',
  },
  floral: {
    name: 'Floozy', short: '+2 Flavor per link, doubles hybrid odds', text: 'Pollinates with abandon: +2 Flavor per different neighbour, and doubles its odds of making hybrids.',
    adj: 'Promiscuous', noun: 'Bouquet',
    icon: 'M12 9a4 4 0 010-8 4 4 0 010 8zm3 3a4 4 0 118 0 4 4 0 01-8 0zm-3 3a4 4 0 110 8 4 4 0 010-8zm-3-3a4 4 0 11-8 0 4 4 0 018 0zm3-2a2 2 0 100 4 2 2 0 000-4z',
  },
  gourmet: {
    name: 'Gourmet', short: 'Pays $1,000 when harvested', text: 'Pays $1,000 every time it is harvested. $2,000 on the Mid-Slope, where the restaurants are.',
    adj: 'Expensive', noun: 'Banker',
    icon: 'M10 1h4v3h5v4h-8v2h8v10h-5v3h-4v-3H5v-4h9v-2H5V4h5z',
  },
}

const base = (l: Omit<Lineage, 'gen'>): Lineage => ({ ...l, gen: 0 })

export const VARIETIES: Lineage[] = [
  base({
    id: 'yungay', name: 'Yungay', sci: 'Solanum tuberosum', epithet: 'tuberosum', gloss: 'the reliable cousin',
    blurb: 'Shows up early. Brings a folding chair. Has never once been the interesting one, and everybody eats because of it.',
    yield: 26, flavor: 1, traits: ['yield'], rarity: 'common', head: 'Yunga', tail: 'unga',
    genes: { shape: 'oblong', skin: '#d9a05a', skin2: '#b3202c', pattern: 'spectacled', flesh: '#f0d489', ring: '#e2b75c', flower: '#e9dcc0', eyes: 5, seed: 11 },
  }),
  base({
    id: 'canchan', name: 'Canchán', sci: 'Solanum tuberosum', epithet: 'tuberosum', gloss: 'pink, and vaccinated',
    blurb: 'Blight has written it several letters. Canchán does not write back.',
    yield: 20, flavor: 2, traits: ['blight'], rarity: 'common', head: 'Can', tail: 'chán',
    genes: { shape: 'round', skin: '#cf5a4a', skin2: '#e9b48c', pattern: 'spectacled', flesh: '#efe0bd', ring: '#d98f7a', flower: '#cf5a4a', eyes: 6, seed: 23 },
  }),
  base({
    id: 'huayro', name: 'Huayro', sci: 'Solanum × chaucha', epithet: 'chaucha', gloss: 'soaks up any sauce, any rumour',
    blurb: 'Soaks up sauce, sunlight and the attentions of every bee in the district.',
    yield: 16, flavor: 3, traits: ['floral'], rarity: 'common', head: 'Huay', tail: 'ayro',
    genes: { shape: 'oblong', skin: '#8c2f33', skin2: '#d9a05a', pattern: 'splash', flesh: '#ecd59a', ring: '#a83e3e', flower: '#a9c7d6', eyes: 7, seed: 37 },
  }),
  base({
    id: 'ruki', name: "Ruk'i", sci: 'Solanum juzepczukii', epithet: 'juzepczukii', gloss: 'inedible until murdered by weather',
    blurb: 'Too bitter to eat fresh. Freeze it, stamp on it, dry it in the sun, and it will outlive you.',
    yield: 14, flavor: 1, traits: ['freezedry'], rarity: 'common', head: "Ruk'", tail: "uk'i",
    genes: { shape: 'oblong', skin: '#5b6b86', skin2: '#2b3650', pattern: 'bands', flesh: '#dfe8e4', ring: '#8fa9c4', flower: '#2c5580', eyes: 6, seed: 41 },
  }),
  base({
    id: 'ajanhuiri', name: 'Ajanhuiri', sci: 'Solanum ajanhuiri', epithet: 'ajanhuiri', gloss: 'has never owned a coat',
    blurb: 'Grows where the sheep give up. Regards frost as a kind of applause.',
    yield: 15, flavor: 2, traits: ['frost'], rarity: 'common', head: 'Ajan', tail: 'huiri',
    genes: { shape: 'finger', skin: '#3d5f86', skin2: '#dfe8e4', pattern: 'splash', flesh: '#e6e3d3', ring: '#6d93b5', flower: '#dfe8e4', eyes: 8, seed: 53 },
  }),
  base({
    id: 'tumbay', name: 'Tumbay', sci: 'Solanum goniocalyx', epithet: 'goniocalyx', gloss: 'butter, but a vegetable',
    blurb: 'So yellow and floury that Lima sends a car for it.',
    yield: 18, flavor: 4, traits: ['gourmet'], rarity: 'common', head: 'Tum', tail: 'umbay',
    genes: { shape: 'round', skin: '#c8792b', skin2: '#8a4a1c', pattern: 'plain', flesh: '#f2b63c', ring: '#d98a1f', flower: '#e9dcc0', eyes: 11, seed: 67 },
  }),
  base({
    id: 'yanapina', name: 'Yana Piña', sci: 'Solanum tuberosum Andigenum', epithet: 'andigenum', gloss: 'black pinecone, lit from inside',
    blurb: 'Looks like something you would find in a fire. Cut it open and it looks like something you would find in a nightclub.',
    yield: 14, flavor: 3, traits: ['neon'], rarity: 'uncommon', head: 'Yana', tail: 'piña',
    genes: { shape: 'pinecone', skin: '#2a2030', skin2: '#6a2aa8', pattern: 'plain', flesh: '#a92cff', ring: '#f2d8ff', flower: '#b44bff', eyes: 14, seed: 79 },
  }),
  base({
    id: 'pumamaki', name: 'Puma Maki', sci: 'Solanum stenotomum', epithet: 'stenotomum', gloss: 'puma’s paw, two swipes',
    blurb: 'Shaped like a paw. You will think you have finished digging it up. You have not.',
    yield: 15, flavor: 3, traits: ['twin'], rarity: 'uncommon', head: 'Puma', tail: 'maki',
    genes: { shape: 'paw', skin: '#7d3a26', skin2: '#e0a86a', pattern: 'spectacled', flesh: '#efd9a8', ring: '#a34a2a', flower: '#cf5a4a', eyes: 6, seed: 83 },
  }),
  base({
    id: 'waqachi', name: 'Qhachun Waqachi', sci: 'Solanum stenotomum', epithet: 'stenotomum', gloss: 'makes the daughter-in-law weep',
    blurb: 'Traditionally handed to a prospective daughter-in-law to peel. Knows everything about everybody.',
    yield: 12, flavor: 3, traits: ['mimic'], rarity: 'uncommon', head: 'Qhachun', tail: 'waqachi',
    genes: { shape: 'pinecone', skin: '#a3283a', skin2: '#e7b2a0', pattern: 'spectacled', flesh: '#f0d2c0', ring: '#c23a4a', flower: '#b3202c', eyes: 15, seed: 97 },
  }),
  base({
    id: 'cacho', name: 'Cacho de Toro', sci: 'Solanum tuberosum Andigenum', epithet: 'andigenum', gloss: 'bull’s horn',
    blurb: 'Not planted so much as released.',
    yield: 16, flavor: 2, traits: ['stampede'], rarity: 'uncommon', head: 'Cacho', tail: 'toro',
    genes: { shape: 'horn', skin: '#3a2a26', skin2: '#c8792b', pattern: 'bands', flesh: '#e9cf98', ring: '#7d3a26', flower: '#8c1622', eyes: 6, seed: 101 },
  }),
  base({
    id: 'pukasonqo', name: 'Puka Sonqo', sci: 'Solanum tuberosum Andigenum', epithet: 'andigenum', gloss: 'red heart',
    blurb: 'Red all the way through. Remembers every potato that came before it, and will name them.',
    yield: 14, flavor: 4, traits: ['ancestral'], rarity: 'rare', head: 'Puka', tail: 'sonqo',
    genes: { shape: 'oblong', skin: '#8c1622', skin2: '#ffd21f', pattern: 'spectacled', flesh: '#e0243a', ring: '#ffd9c7', flower: '#ffd21f', eyes: 7, seed: 113 },
  }),
  base({
    id: 'peruanita', name: 'Peruanita', sci: 'Solanum goniocalyx', epithet: 'goniocalyx', gloss: 'two-tone, two-faced',
    blurb: 'Half gold, half red, wholly convinced it is the main character.',
    yield: 17, flavor: 4, traits: ['floral', 'gourmet'], rarity: 'uncommon', head: 'Peru', tail: 'anita',
    genes: { shape: 'round', skin: '#d99a4e', skin2: '#8c1622', pattern: 'splash', flesh: '#f2c65a', ring: '#e2a03c', flower: '#e9dcc0', eyes: 8, seed: 127 },
  }),
  base({
    id: 'leona', name: 'Leona', sci: 'Solanum tuberosum Andigenum', epithet: 'andigenum', gloss: 'the lioness',
    blurb: 'Purple mane, golden heart. Has been asked to leave three farmers’ markets.',
    yield: 20, flavor: 5, traits: ['neon', 'twin'], rarity: 'rare', head: 'Leo', tail: 'leona',
    genes: { shape: 'paw', skin: '#4a1f78', skin2: '#ffd21f', pattern: 'spectacled', flesh: '#ffd21f', ring: '#a92cff', flower: '#ffd21f', eyes: 8, seed: 131 },
  }),
  base({
    id: 'huamantanga', name: 'Huamantanga', sci: 'Solanum tuberosum Andigenum', epithet: 'andigenum', gloss: 'where the falcon perches',
    blurb: 'Grown high, eaten slowly, discussed for weeks.',
    yield: 22, flavor: 3, traits: ['frost', 'yield'], rarity: 'uncommon', head: 'Huaman', tail: 'tanga',
    genes: { shape: 'round', skin: '#8d7a62', skin2: '#2c5580', pattern: 'spectacled', flesh: '#eadfba', ring: '#a8956f', flower: '#a9c7d6', eyes: 9, seed: 149 },
  }),
]

export const YAM: Lineage = base({
  id: 'yam', name: '“Louisiana Yam”', sci: 'Ipomoea batatas', epithet: 'batatas', gloss: 'a sweet potato, under duress',
  blurb: 'Not a yam. Not even a potato. A morning glory with a storage root and a very good lawyer.',
  yield: 5, flavor: 5, traits: [], rarity: 'contraband', head: 'Yam', tail: 'yam',
  genes: { shape: 'taper', skin: '#c4552a', skin2: '#7a2d1a', pattern: 'plain', flesh: '#ff7a1a', ring: '#ffb066', flower: '#d9a3e6', eyes: 4, seed: 666 },
})

export const RELICS: Record<RelicId, Relic> = {
  manure: { id: 'manure', name: 'Alpaca Manure', text: 'Every empty plot touching a harvested plant gives +12 Yield.', quip: 'Artisanal. Single-origin. Still warm.', price: 5, tier: 1 },
  glacial: { id: 'glacial', name: 'Glacial Runoff', text: 'Each Mid-Slope harvest also gives ×1.2 Flavor.', quip: 'Technically the glacier’s idea.', price: 7, tier: 2 },
  salt: { id: 'salt', name: 'Ancestral Salt', text: 'Ends each harvest with ×0.1 more Flavor for every chuño you hold.', quip: 'From Maras. Do not ask which Mara.', price: 6, tier: 2 },
  cards: { id: 'cards', name: 'Grandmother’s Index Cards', text: 'Starts each harvest with +1 Flavor per lineage alive in your seed bag.', quip: 'Cross-referenced by grudge.', price: 5, tier: 1 },
  bees: { id: 'bees', name: 'Contraband Bumblebees', text: 'Cross-pollination counts double.', quip: 'They came in through the diplomatic pouch.', price: 6, tier: 1 },
  quipu: { id: 'quipu', name: 'Quipu of Debts', text: 'Every third plant harvested is harvested again.', quip: 'The knots say you owe a goat.', price: 7, tier: 2 },
  altimeter: { id: 'altimeter', name: 'Tampered Altimeter', text: 'Every plot counts as Mid-Slope as well: Flavor doubles everywhere.', quip: 'Altitude is a social construct.', price: 7, tier: 2 },
  chaski: { id: 'chaski', name: 'Chaski Relay', text: 'The last plant harvested is harvested two more times.', quip: 'He ran here from Cusco to say “again.”', price: 9, tier: 3 },
  moonshine: { id: 'moonshine', name: 'Moonshine Fertiliser', text: '×2.5 Flavor if you harvest four plants or fewer.', quip: 'Four potatoes. Eighty proof.', price: 6, tier: 2 },
  neonsign: { id: 'neonsign', name: 'Stolen Neon Sign', text: 'Neon Flesh also gives ×1.25 Flavor.', quip: 'It said VACANCY. It meant it.', price: 6, tier: 2 },
  vaccine: { id: 'vaccine', name: 'Expired Blight Vaccine', text: 'Blight can’t kill. Blighted plants give ×1.5 Flavor instead.', quip: 'What doesn’t kill you is legally distinct from medicine.', price: 6, tier: 2 },
  permit: { id: 'permit', name: 'Forged Monoculture Permit', text: 'Identical neighbours give each other +5 Flavor.', quip: 'Signed by “Mr. Government.”', price: 5, tier: 1 },
  llama: { id: 'llama', name: 'Tax-Exempt Llama', text: '+$1,000 for every second plant harvested on the Valley Floor.', quip: 'Ordained in four provinces.', price: 5, tier: 1 },
  blanket: { id: 'blanket', name: 'Great-Aunt’s Blanket', text: 'Nothing dies at the Freeze Line.', quip: 'Knitted from spite and vicuña.', price: 8, tier: 3 },
  charango: { id: 'charango', name: 'One-String Charango', text: 'Each plant gives +1 Flavor more than the plant before it.', quip: 'It’s the notes you can’t play.', price: 6, tier: 1 },
  vinyl: { id: 'vinyl', name: 'Billboard Vinyl Poncho', text: 'Ends each harvest with ×1 to ×2 Flavor: the lower Big Yam’s share, the higher.', quip: 'Waterproof. Smells of defeat.', price: 7, tier: 2 },
  books: { id: 'books', name: 'Double-Entry Bookkeeping', text: 'Every × trigger also adds +30 Yield.', quip: 'One set for them. One set for the potatoes.', price: 7, tier: 2 },
  idol: { id: 'idol', name: 'Many-Eyed Idol', text: 'Hybrids are harvested twice.', quip: 'It blinks when you breed something regrettable.', price: 9, tier: 3 },
  compost: { id: 'compost', name: 'Opinionated Compost', text: 'Starts each harvest with +8 Yield for every seed you have ever composted.', quip: 'It has notes on your technique.', price: 5, tier: 1 },
  bell: { id: 'bell', name: 'Funeral Bell', text: 'Ends each harvest with ×0.25 more Flavor for every plant you have ever lost.', quip: 'It tolls for tubers.', price: 7, tier: 2 },
  vault: { id: 'vault', name: 'Seed Vault Key', text: 'Plants that die leave their seed behind. Nothing you own can go extinct.', quip: 'Svalbard wants it back.', price: 7, tier: 2 },
  quota: { id: 'quota', name: 'Counterfeit Quota Form', text: 'Quotas are 15% lower.', quip: 'Filed in triplicate, in crayon.', price: 6, tier: 1 },
}

export interface Campaign {
  id: CampaignId
  title: string
  slogan: string
  effect: string
  offer: string
}

export const CAMPAIGNS: Record<CampaignId, Campaign> = {
  none: { id: 'none', title: 'BIG YAM™ IS LISTENING', slogan: 'Have you considered eating something beige?', effect: 'No interference this season. They haven’t noticed you yet.', offer: 'Act now! Supplies are infinite and identical.' },
  ban: { id: 'ban', title: 'PRODUCT RECALL', slogan: 'We have received one complaint. It was from us.', effect: '', offer: 'Return it for a full refund of our feelings!' },
  patent: { id: 'patent', title: 'WE PATENTED MIXING', slogan: 'If two potatoes love each other very much, that’s infringement.', effect: 'Hybrids lose Flavor to Big Yam just like ordinary potatoes this season.', offer: 'License your own seeds today!' },
  beige: { id: 'beige', title: 'BEIGE IS THE NEW BEIGE', slogan: 'Colour in food is a known cause of having opinions.', effect: 'Neon Flesh does nothing this season.', offer: 'Buy one Beige, get one Beige!' },
  uniform: { id: 'uniform', title: 'ORDINANCE 12B: UNIFORMITY', slogan: 'Two different potatoes were seen touching. Never again.', effect: 'Each plant cross-pollinates with one neighbour at most.', offer: 'Report a mingling tuber. Win a visor!' },
  fries: { id: 'fries', title: 'FREE FRY FRIDAYS™', slogan: 'It’s Friday every day, if you stop checking.', effect: 'The Market Quota is 20% higher this season.', offer: 'Limit 400 per child!' },
  roads: { id: 'roads', title: 'HIGHWAY IMPROVEMENT', slogan: 'We’re putting a drive-thru through your drive.', effect: 'Two Mid-Slope plots are taped off all season.', offer: 'Now with 60% more off-ramp!' },
  duster: { id: 'duster', title: 'COMPLIMENTARY CROP DUSTING', slogan: 'You didn’t ask. You didn’t have to.', effect: 'Blight threatens three Valley plots at every harvest.', offer: 'Free sample! Then more free sample!' },
  club: { id: 'club', title: 'YAM CLUB PLUS™', slogan: 'Members save. Non-members are saved for later.', effect: 'You draw one fewer seed each harvest.', offer: 'Only 4 easy payments of forever!' },
  coupon: { id: 'coupon', title: 'COUPON BLITZ ’96', slogan: '50 cents off. Off what? Don’t worry about it.', effect: 'Big Yam gains an extra 8% market share right now.', offer: 'Clip! Save! Obey!' },
  rebrand: { id: 'rebrand', title: 'THEY’RE ALL YAMS NOW', slogan: 'Sweet potato? There’s no such thing. There never was.', effect: 'You can’t compost seeds this season.', offer: 'Ask your grocer to stop asking!' },
}

export const PLOTS = 12
export const SEASONS = 8

export const ZONES = [
  { alt: '4,200 m', name: 'Freeze Line', rule: '×1.5 Flavor if it survives', short: 'kills the unprepared' },
  { alt: '3,500 m', name: 'Mid-Slope', rule: 'doubles Flavor', short: 'the culinary heartland' },
  { alt: '2,500 m', name: 'Valley Floor', rule: 'doubles Yield', short: 'warm, blighted, watched' },
] as const

export interface Farm {
  id: FarmId
  name: string
  pitch: string
  rules: string[]
  /** Plots per terrace, top to bottom. Always twelve in all. */
  sizes: [number, number, number]
  /** Sideways nudge per terrace, in plots, so equal rows still interlock. */
  shift: [number, number, number]
  freeze: number
  valley: number
  blight: boolean
  share: number
  cash: number
  chuno: number
  extra: string[]
  billboard: number
  quota: number
}
const farm = (f: Partial<Farm> & Pick<Farm, 'id' | 'name' | 'pitch' | 'rules' | 'sizes'>): Farm => ({
  shift: [0, 0, 0], freeze: 1.5, valley: 2, blight: true, share: 20, cash: 4, chuno: 0, extra: [], billboard: 1, quota: 1, ...f,
})
export const FARMS: Record<FarmId, Farm> = {
  terraces: farm({ id: 'terraces', name: 'The Old Terraces', pitch: 'Great-aunt Hilaria’s place. Crumbling, but in the right order.', rules: ['The classic mountain. A bit of everything.'], sizes: [3, 4, 5] }),
  glacier: farm({ id: 'glacier', name: 'The Cold Shoulder', pitch: 'Mostly Freeze Line. The previous owner is still up there, technically.', rules: ['Five Freeze Line plots, each a gentler ×1.3', 'Starts with 2 extra Ajanhuiri and 2 chuño'], sizes: [5, 4, 3], freeze: 1.3, extra: ['ajanhuiri', 'ajanhuiri'], chuno: 2, quota: 1 }),
  flooded: farm({ id: 'flooded', name: 'The Drowned Valley', pitch: 'The river took a field and left a lot of very good mud.', rules: ['Four Valley plots, but they triple Yield', 'Too wet for blight'], sizes: [3, 5, 4], valley: 3, blight: false, quota: 1 }),
  suburb: farm({ id: 'suburb', name: 'The Cul-de-Sac', pitch: 'Big Yam built a housing estate around it. The billboards face your bedroom.', rules: ['Big Yam starts with 40% of the market', 'Billboards cost half as much to tear down', 'Starts with $4,000 extra'], sizes: [4, 4, 4], shift: [-0.25, 0.25, -0.25], share: 40, cash: 8, billboard: 0.5, quota: 1 }),
}
export const FARM_IDS = Object.keys(FARMS) as FarmId[]

/** Altitude signs, with this farm's own numbers. */
export function zones(id: FarmId) {
  const f = FARMS[id]
  return [
    { ...ZONES[0], rule: `×${f.freeze} Flavor if it survives` },
    ZONES[1],
    { ...ZONES[2], rule: f.valley === 3 ? 'triples Yield' : 'doubles Yield' },
  ]
}

export interface Soil { id: SoilId; name: string; text: string; icon: string; color: string }
export const SOILS: Record<SoilId, Soil> = {
  spring: { id: 'spring', name: 'Warm Spring', text: 'Whatever grows here is harvested twice.', color: '#a9c7d6', icon: 'M12 1c4 6 7 9 7 14a7 7 0 01-14 0c0-5 3-8 7-14zm-3 13a3.500 3.500 0 003 4v-2a2 2 0 01-1.500-2z' },
  shrine: { id: 'shrine', name: 'Old Shrine', text: '×2 Flavor if it touches three or more different varieties.', color: '#dda253', icon: 'M9 2h6v4h3v4h3v12h-6v-6H9v6H3V10h3V6h3z' },
  guano: { id: 'guano', name: 'Guano Patch', text: 'Every plant touching this plot gives +20 Yield.', color: '#eadfc4', icon: 'M4 21c-3-4 1-7 4-7-1-4 3-6 5-5 0-3 2-5 5-6-1 4 2 5 1 8 4 1 4 7 1 10z' },
  hive: { id: 'hive', name: 'Beehive', text: 'Cross-pollination on this plot counts four times.', color: '#c8792b', icon: 'M8 3h8l2 3H6zM5 7h14v3H5zm-1 4h16v4H4zm1 5h14v3H5zm3 4h8v2H8zM10 12v2h4v-2z' },
}

/** Named pairs of traits. Put one next to the other and the pair pays once per harvest. */
export interface Combo { id: ComboId; name: string; pair: [TraitId, TraitId]; text: string; quip: string; yield?: number; flavor?: number; mult?: number; cash?: number; chuno?: number }
export const COMBOS: Combo[] = [
  { id: 'crop', name: 'Healthy Crop', pair: ['yield', 'blight'], text: '+40 Yield', yield: 40, quip: 'The one combination a doctor would approve.' },
  { id: 'storage', name: 'Cold Storage', pair: ['frost', 'freezedry'], text: '×1.3 Flavor', mult: 1.3, quip: 'Pre-Columbian. Still under warranty.' },
  { id: 'club', name: 'Nightclub', pair: ['neon', 'floral'], text: '×1.3 Flavor', mult: 1.3, quip: 'There is a dress code. It is mud.' },
  { id: 'bouquet', name: 'Edible Bouquet', pair: ['floral', 'gourmet'], text: '+5 Flavor and $1,000', flavor: 5, cash: 1, quip: 'Lima will pay for anything on a slate.' },
  { id: 'disco', name: 'Grandmother’s Disco', pair: ['neon', 'ancestral'], text: '×1.5 Flavor', mult: 1.5, quip: 'She has asked you to turn it up.' },
  { id: 'echo', name: 'Echo Chamber', pair: ['twin', 'mimic'], text: '×1.5 Flavor', mult: 1.5, quip: 'It agrees with itself, twice.' },
  { id: 'bulls', name: 'Running of the Bulls', pair: ['stampede', 'yield'], text: '+80 Yield', yield: 80, quip: 'The council has asked for a form.' },
  { id: 'starter', name: 'Chilled Starter', pair: ['gourmet', 'frost'], text: '+6 Flavor', flavor: 6, quip: 'Served on a rock. The rock is extra.' },
  { id: 'reunion', name: 'Family Reunion', pair: ['ancestral', 'mimic'], text: '×1.4 Flavor', mult: 1.4, quip: 'By dessert, everyone knows everything.' },
]

export const STARTING_BAG = [
  'yungay', 'yungay', 'yungay', 'canchan', 'canchan', 'huayro', 'huayro', 'huayro',
  'ruki', 'ruki', 'ajanhuiri', 'ajanhuiri', 'tumbay', 'tumbay', 'yanapina',
]
/** The first hand of a run is fixed so every synergy in the tutorial is on the table. */
export const FIRST_HAND = ['yungay', 'huayro', 'yanapina', 'ruki', 'canchan', 'ajanhuiri', 'tumbay']

export const SEASON_NAMES = [
  'The Suspicious Thaw', 'The Long Drizzle', 'The Season of Bees', 'The Dry Argument',
  'The Orange Fog', 'The Second Frost', 'The Year of the Clipboard', 'The Last Harvest Fair',
]
