import { TRAITS, VARIETIES, YAM } from './data.ts'
import { hash, maker } from './rng.ts'
import type { Genes, Lineage, TraitId } from './types.ts'

const registry = new Map<string, Lineage>()
for (const v of VARIETIES) registry.set(v.id, v)
registry.set(YAM.id, YAM)

export function lineage(id: string): Lineage {
  const l = registry.get(id)
  if (!l) throw new Error(`Unknown lineage ${id}`)
  return l
}
export function hasLineage(id: string) {
  return registry.has(id)
}
export function register(l: Lineage) {
  registry.set(l.id, l)
}

const MUTATIONS: TraitId[] = ['twin', 'neon', 'ancestral', 'stampede', 'mimic', 'floral', 'gourmet']

function mix(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16)
  const pb = parseInt(b.slice(1), 16)
  const ch = (s: number) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t)
  return '#' + [16, 8, 0].map((s) => ch(s).toString(16).padStart(2, '0')).join('')
}

const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/**
 * A pair of parents always produces the same child, so a cross written down in the
 * Ledger stays useful in every later run.
 */
export function crossbreed(aId: string, bId: string): Lineage {
  const [x, y] = [aId, bId].sort()
  const id = 'x' + hash(`${x}*${y}`).toString(36)
  const known = registry.get(id)
  if (known) return known
  const a = lineage(x)
  const b = lineage(y)
  const r = maker(hash(id + 'genes'))
  const gen = Math.max(a.gen, b.gen) + 1
  const mutated = r() < 0.34

  const cap = Math.min(4, 2 + Math.floor(gen / 2))
  const traits: TraitId[] = []
  const add = (t: TraitId | undefined) => t && !traits.includes(t) && traits.length < cap && traits.push(t)
  const pick = (l: Lineage) => l.traits[Math.floor(r() * l.traits.length)]
  add(pick(a))
  add(pick(b))
  for (const t of [...a.traits, ...b.traits]) add(t)
  if (mutated) {
    const pool = MUTATIONS.filter((t) => !traits.includes(t))
    const m = pool[Math.floor(r() * pool.length)]
    if (m) traits.push(m)
  }

  const [front, back] = r() < 0.5 ? [a, b] : [b, a]
  const g = (k: keyof Genes) => (r() < 0.5 ? a : b).genes[k]
  const genes: Genes = {
    shape: front.genes.shape,
    skin: mix(a.genes.skin, b.genes.skin, 0.25 + r() * 0.5),
    skin2: mutated ? (r() < 0.5 ? '#ffd21f' : '#b44bff') : (g('skin2') as string),
    pattern: back.genes.pattern === 'plain' ? 'splash' : back.genes.pattern,
    flesh: mutated ? (r() < 0.5 ? '#a92cff' : '#ffd21f') : mix(a.genes.flesh, b.genes.flesh, r()),
    ring: mutated ? '#ffd21f' : (g('ring') as string),
    flower: mutated ? '#b44bff' : (g('flower') as string),
    eyes: Math.round((a.genes.eyes + b.genes.eyes) / 2) + 1,
    seed: hash(id) % 9973,
  }
  let name = title(front.head) + (/[aeiou']$/.test(front.head) && /^[aeiou]/.test(back.tail) ? back.tail.slice(1) : back.tail)
  if (gen > 1) name = name.length > 13 ? name.slice(0, 12).replace(/[^a-zñá]+$/i, '') : name
  const t0 = TRAITS[traits[0]]
  const t1 = TRAITS[traits[traits.length - 1]]
  const eps = [...new Set([a.epithet, b.epithet])]
  const child: Lineage = {
    id,
    name: gen > 1 ? `${name} ${'I'.repeat(Math.min(gen, 3))}${gen > 3 ? '+' : ''}` : name,
    sci: `Solanum × ${eps.join('-').slice(0, 26)}`,
    epithet: eps[0],
    gloss: `the ${t0.adj} ${t1.noun}`.toLowerCase(),
    blurb: mutated
      ? `Nobody planned this. ${a.name} looked at ${b.name}, the wind changed, and now there is a third thing.`
      : `Has its mother’s ${['eyes', 'temper', 'starch', 'debts'][Math.floor(r() * 4)]} and its father’s ${['skin', 'lawyer', 'stubbornness', 'moisture content'][Math.floor(r() * 4)]}.`,
    yield: Math.round(((a.yield + b.yield) / 2) * 1.35 + 2),
    flavor: Math.round(((a.flavor + b.flavor) / 2) * 1.35 + 1),
    traits,
    rarity: 'hybrid',
    genes,
    gen,
    parents: [x, y],
    mutated,
    head: title(front.head),
    tail: back.tail,
  }
  registry.set(id, child)
  return child
}
