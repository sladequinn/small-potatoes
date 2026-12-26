import { answers, CLAIMS, EVIDENCE } from '../game/evidence.ts'
import type { EvidenceId, Run } from '../game/types.ts'
import { Glyph } from './bits.tsx'

export const EvidenceIcon = ({ e, size = 18 }: { e: EvidenceId; size?: number }) => <span class="ticon evidence"><Glyph d={EVIDENCE[e].icon} size={size} /></span>

/** Chip's three slides, and what you have or could get to answer each one. */
export function CaseFile({ run }: { run: Run }) {
  return (
    <ol class="case-file">
      {run.claims.map((c, i) => {
        const held = answers(c, run.evidence)
        return (
          <li key={c} class={held.length ? 'ready' : ''}>
            <small>Slide {i + 1}{held.length > 0 && <b> You can answer this</b>}</small>
            <q>{CLAIMS[c].claim}</q>
            {held.length
              ? held.map((e) => <p key={e}><EvidenceIcon e={e} /><span>{EVIDENCE[e].name}</span></p>)
              : (Object.keys(CLAIMS[c].hits) as EvidenceId[]).map((e, k) => <p key={e} class="todo"><EvidenceIcon e={e} /><span>{k > 0 && 'Or: '}{EVIDENCE[e].how}</span></p>)}
          </li>
        )
      })}
    </ol>
  )
}
