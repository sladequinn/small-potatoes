export type TraitId =
  | 'yield' | 'neon' | 'frost' | 'freezedry' | 'blight' | 'twin'
  | 'mimic' | 'stampede' | 'ancestral' | 'floral' | 'gourmet'

export type Rarity = 'common' | 'uncommon' | 'rare' | 'hybrid' | 'contraband'

export interface Genes {
  shape: 'round' | 'oblong' | 'finger' | 'pinecone' | 'horn' | 'paw' | 'taper'
  skin: string
  skin2: string
  pattern: 'plain' | 'spectacled' | 'splash' | 'bands'
  flesh: string
  ring: string
  flower: string
  eyes: number
  seed: number
}

export interface Lineage {
  id: string
  name: string
  sci: string
  epithet: string
  gloss: string
  blurb: string
  yield: number
  flavor: number
  traits: TraitId[]
  rarity: Rarity
  genes: Genes
  gen: number
  parents?: [string, string]
  mutated?: boolean
  head: string
  tail: string
}

export type RelicId =
  | 'manure' | 'glacial' | 'salt' | 'cards' | 'bees' | 'quipu' | 'altimeter' | 'chaski'
  | 'moonshine' | 'neonsign' | 'vaccine' | 'permit' | 'llama' | 'blanket' | 'charango'
  | 'vinyl' | 'books' | 'idol' | 'compost' | 'bell' | 'vault' | 'quota'

export interface Relic {
  id: RelicId
  name: string
  text: string
  quip: string
  price: number
  tier: 1 | 2 | 3
}

export type CampaignId = 'none' | 'ban' | 'patent' | 'beige' | 'uniform' | 'fries' | 'roads' | 'duster' | 'club' | 'coupon' | 'rebrand'

export type Hazard = 'blight' | 'tape' | null

export type FarmId = 'terraces' | 'glacier' | 'flooded' | 'suburb'
export type SoilId = 'spring' | 'shrine' | 'guano' | 'hive'
export type ComboId = 'crop' | 'storage' | 'club' | 'bouquet' | 'disco' | 'echo' | 'bulls' | 'starter' | 'reunion'
export type EvidenceId = 'label' | 'flower' | 'memo' | 'botanist' | 'fax' | 'chef' | 'seedlist'
export type ClaimId = 'can' | 'family' | 'nobody' | 'taste' | 'choice' | 'ancient'

export type StepKind =
  | 'yield' | 'flavor' | 'mult' | 'death' | 'cash' | 'chuno' | 'again' | 'trample' | 'yam' | 'combo'

export interface Step {
  plot: number
  kind: StepKind
  amt: number
  label: string
  links?: number[]
  relic?: RelicId
  trait?: TraitId
  combo?: ComboId
  cause?: 'frost' | 'blight'
  /** True on the first step of a plot's trigger; the presentation advances its chime ladder here. */
  head?: boolean
  yieldAfter: number
  flavorAfter: number
}

export interface HarvestResult {
  steps: Step[]
  yield: number
  flavor: number
  score: number
  cash: number
  chuno: number
  deaths: { plot: number; cause: 'frost' | 'blight' }[]
  survivors: number[]
  perPlot: Record<number, number>
  combos: ComboId[]
}

export type Phase =
  | 'campaign' | 'inspector' | 'field' | 'payout' | 'crate' | 'expoInvite'
  | 'market' | 'expo' | 'gameover' | 'ending'

export interface MarketState {
  relics: (RelicId | null)[]
  seeds: ({ lin: string; count: number; price: number } | null)[]
  rerollCost: number
  billboardCost: number
  tasted: boolean
  divided: number
  /** A second-hand piece of evidence, once the crate has turned up. */
  tip: EvidenceId | null
}

/** What Chip's people saw you do last season. It decides what he does next. */
export interface Habits {
  traits: Partial<Record<TraitId, number>>
  rows: [number, number, number]
  links: number
  composts: number
  billboards: number
  hybrids: number
  over: number
}

export interface Payout {
  base: number
  spare: number
  interest: number
  shareDrop: number
  total: number
}

export interface Run {
  v: 2
  farm: FarmId
  rng: number
  season: number
  phase: Phase
  quota: number
  score: number
  best: number
  harvestsLeft: number
  compostsLeft: number
  cash: number
  chuno: number
  share: number
  heat: number
  seeds: Record<number, string>
  nextUid: number
  draw: number[]
  hand: number[]
  discard: number[]
  board: (number | null)[]
  hazards: Hazard[]
  tape: number[]
  relics: RelicId[]
  counters: { composted: number; deaths: number }
  soils: (SoilId | null)[]
  campaign: CampaignId
  banned: TraitId | null
  /** Chip's covering note for this season's campaign. */
  fax: string
  habits: Habits
  evidence: EvidenceId[]
  claims: ClaimId[]
  combosSeen: ComboId[]
  heirloom: string | null
  usedCampaigns: CampaignId[]
  tasting: boolean
  hybrids: Record<string, Lineage>
  extinct: string[]
  discoveredThisRun: string[]
  market: MarketState | null
  payout: Payout | null
  yam: { status: 'none' | 'bag' | 'ground' | 'lost' | 'proof' | 'exposed'; uid: number; growth: number; offered: number }
  lastHarvest: number
  lossReason: 'quota' | 'share' | 'seeds' | null
  won: boolean
  survived: boolean
  tutorial: number
  harvestCount: number
}
