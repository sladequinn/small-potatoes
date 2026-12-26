import type { ClaimId, EvidenceId } from './types.ts'

export interface Evidence {
  id: EvidenceId
  name: string
  detail: string
  /** How to come by it, in the player's own terms. */
  how: string
  found: string
  icon: string
}

/** The facts are real. The people waving them are not. */
export const EVIDENCE: Record<EvidenceId, Evidence> = {
  label: {
    id: 'label', name: 'The can’s own fine print', how: 'Tear down a billboard',
    detail: 'US labelling rules: anything sold as “yams” that isn’t must also say “sweet potato.” It does. In 4-point type.',
    found: 'There is a can glued to the back of the billboard, as a sort of trophy. You read the bottom of it by torchlight. Then you read it again.',
    icon: 'M6 2h12v3H6zM5 6h14v12H5zM6 19h12v3H6zM8 9v6h8V9zm1.500 1.500h5v1h-5zm0 2h3v1h-3z',
  },
  flower: {
    id: 'flower', name: 'A pressed flower', how: 'Grow the sweet potato for one harvest',
    detail: 'From your own plant. Trumpet-shaped, purple throat: a morning glory, family Convolvulaceae. True yams are Dioscoreaceae.',
    found: 'It has flowered. You press one between two pages of the Ledger. Five petals fused into a trumpet, purple in the throat. No yam ever wore that.',
    icon: 'M12 1l3 5 6-1-2 5 4 4-6 1 0 6-5-3-5 3 0-6-6-1 4-4-2-5 6 1zm0 7a3.500 3.500 0 100 7 3.500 3.500 0 000-7z',
  },
  memo: {
    id: 'memo', name: 'A Louisiana marketing memo, 1930s', how: 'Have an inspector visit',
    detail: 'Growers agree to call their soft orange sweet potatoes “yams,” so shoppers can tell them from the dry pale kind.',
    found: 'The inspector left his folder on the wall. Most of it is lunch receipts. One page is from Louisiana, in the 1930s, and it is not a lunch receipt.',
    icon: 'M4 2h12l4 4v16H4zM7 8h10v1.500H7zm0 4h10v1.500H7zm0 4h6v1.500H7z',
  },
  botanist: {
    id: 'botanist', name: 'A letter from a botanist', how: 'Breed 3 hybrids in one run',
    detail: 'A true yam, she writes, is a starchy West African tuber with skin like bark. It can weigh as much as a person. It is not even in the same order as this.',
    found: 'A botanist in Lima has heard about your hybrids. She sends four pages. The first is congratulations. The other three are about yams, and she is furious.',
    icon: 'M2 5h20v14H2zM4 7v1l8 5 8-5V7l-8 5z',
  },
  fax: {
    id: 'fax', name: 'A misdialled fax', how: 'Double the quota in one season',
    detail: 'From Chip Yamworth III, to somebody who isn’t you: “Delist the purple ones before anybody tastes them. Keep saying yam. It’s working.”',
    found: 'Chip has had a bad quarter and a trembling finger. The fax was meant for Marketing. It has come to a shed in the Andes.',
    icon: 'M6 2h12v6H6zM3 9h18v9h-3v4H6v-4H3zm5 6v5h8v-5zm9-4v2h2v-2z',
  },
  chef: {
    id: 'chef', name: 'A chef’s blind tasting notes', how: 'Host a midnight tasting menu',
    detail: 'Forty diners, forty blindfolds. Forty out of forty told a sweet potato from a real yam. One asked to be left alone with it.',
    found: 'The chef kept score on the back of the menu. Everybody could tell the difference. Everybody. Even Dennis.',
    icon: 'M7 3a4 4 0 015-1 4 4 0 015 1 4 4 0 012 8l-1 5H6l-1-5a4 4 0 012-8zM6 18h12v3H6z',
  },
  seedlist: {
    id: 'seedlist', name: 'Great-aunt Hilaria’s seed list', how: 'End a season with 9 varieties alive',
    detail: 'Thousands of named Andean potatoes, grown here for thousands of years. She has annotated it. There isn’t one yam in it.',
    found: 'Nine varieties in one season. You find the old list at the bottom of the seed chest, because you finally needed the bottom of the seed chest.',
    icon: 'M5 2h14v20H5zM8 5v2h2V5zm3 0v2h5V5zM8 9v2h2V9zm3 0v2h5V9zm-3 4v2h2v-2zm3 0v2h5v-2zm-3 4v2h2v-2zm3 0v2h5v-2z',
  },
}
export const EVIDENCE_IDS = Object.keys(EVIDENCE) as EvidenceId[]

export interface Claim { id: ClaimId; slide: string; claim: string; hits: Partial<Record<EvidenceId, string>> }
export const CLAIMS: Record<ClaimId, Claim> = {
  can: {
    id: 'can', slide: 'THE CAN IS ALWAYS RIGHT', claim: 'It says YAM on the can. A can cannot lie. That is what cans are for.',
    hits: {
      label: 'You read the bottom of the can aloud. “Sweet potatoes.” Somebody in row nine says “huh.”',
      memo: 'It says yam because a committee in Louisiana decided it should. You have the minutes. The can has no further comment.',
    },
  },
  family: {
    id: 'family', slide: 'ONE BIG HAPPY FAMILY™', claim: 'Sweet potatoes, yams, they’re cousins! Same family. Look at them hugging!',
    hits: {
      flower: 'Two different families. Two different orders. You hold up the flower and the botanists in the back stand, all four of them.',
      botanist: 'You read page two of the letter. She has underlined “not even slightly related” until the pen went through.',
    },
  },
  nobody: {
    id: 'nobody', slide: 'NOBODY DID THIS', claim: 'And who decided to call it a yam, hm? Nobody! It’s just tradition! It’s folklore!',
    hits: {
      memo: 'It was a marketing decision and you brought the memo. He reads it twice. He is sweating beige.',
      fax: '“Keep saying yam. It’s working.” You ask him whose handwriting that is. He says folklore’s.',
    },
  },
  taste: {
    id: 'taste', slide: 'YOUR TONGUE AGREES', claim: 'Eyes closed, nobody on Earth could tell a yam from a sweet potato. We tested it. On me.',
    hits: {
      chef: 'Forty out of forty, blindfolded. You read out the names. Dennis is in the audience. Dennis waves.',
      label: 'You suggest closing his eyes and reading the ingredients instead. The first one is sweet potatoes. There isn’t a second one.',
    },
  },
  choice: {
    id: 'choice', slide: 'THE FREE MARKET HAS SPOKEN', claim: 'Shoppers had every potato in the world to pick from, and they picked ours. That’s called freedom.',
    hits: {
      fax: '“Delist the purple ones before anybody tastes them.” The purple ones, you explain, are in your other pocket. You pass them round.',
      seedlist: 'You unroll the list of what they could have been picking from. It reaches the fire exit.',
    },
  },
  ancient: {
    id: 'ancient', slide: 'YAMS BUILT THESE MOUNTAINS', claim: 'The mighty yam has fed the Andes for thousands of years. Look, we drew a llama eating one.',
    hits: {
      seedlist: 'You read out the names of what actually fed the Andes. It takes nine minutes. Nobody leaves.',
      botanist: 'The yam he means is West African, she writes, and has never met a llama. You show him the paragraph about the llama.',
    },
  },
}
export const CLAIM_IDS = Object.keys(CLAIMS) as ClaimId[]
export const answers = (claim: ClaimId, held: EvidenceId[]) => held.filter((e) => CLAIMS[claim].hits[e])

/** Always in your coat. Neither is evidence, but either gets you off the slide. */
export const DISTRACTIONS = [
  { id: 'haiku', name: 'A strongly worded haiku', detail: '“Orange, yes, and sweet / but the vine knows its own name / your honour, please look.”', text: 'Polite applause. It was a good haiku. It wasn’t evidence, but by the time it’s over he has lost his place and moved on.' },
  { id: 'alpaca', name: 'An alpaca', detail: 'Character witness. Has seen things. Will not elaborate.', text: 'The alpaca chews. The jury of agronomists finds this moving but inconclusive. Chip clicks to the next slide, quickly.' },
] as const
