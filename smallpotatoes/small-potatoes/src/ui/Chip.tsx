/** Chip Yamworth III: airbrushed, laminated, and increasingly damp. */
export function Exec({ sweat, rattled }: { sweat: number; rattled: boolean }) {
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

/** A curling slip of thermal paper with Chip's opinion on it. */
export const Fax = ({ children, sweat = 0 }: { children: string; sweat?: number }) => (
  <div class="fax"><Exec sweat={sweat} rattled={sweat > 1} /><p><small>FAX FROM: C. YAMWORTH III</small>{children}</p></div>
)
