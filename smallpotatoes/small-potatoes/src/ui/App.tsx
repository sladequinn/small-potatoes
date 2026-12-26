import { useLayoutEffect, useRef } from 'preact/hooks'
import { audio } from '../audio/audio.ts'
import { VARIETIES } from '../game/data.ts'
import type { Rect } from '../render/mountain.ts'
import { Stage } from '../render/stage.ts'
import { closeInfo, compost, harvest, hurryUp, select } from './actions.ts'
import { Campaign, Crate, Ending, ExpoInvite, GameOver, Inspector, PayoutSlip, Reveals } from './Events.tsx'
import { Expo } from './Expo.tsx'
import { FarmPicker } from './FarmPicker.tsx'
import { Coach, Ghost, Hand, Hud, Peek, Plots, Rail } from './Field.tsx'
import { Info } from './Info.tsx'
import { LedgerBook } from './Ledger.tsx'
import { Market } from './Market.tsx'
import { Menu } from './Menu.tsx'
import { PosterSheet } from './Poster.tsx'
import { Title } from './Title.tsx'
import { bump, isWide, S, setSettings, useStore } from './store.ts'

/** Where the mountain goes, given what the interface leaves free. */
function fieldRect(title: boolean): Rect {
  const W = innerWidth
  const H = innerHeight
  const wide = isWide()
  if (title) return wide ? { x: W * 0.55, y: H * 0.12, w: W * 0.41, h: H * 0.8 } : { x: 0, y: H * 0.5, w: W, h: H * 0.5 }
  const box = (q: string) => document.querySelector(q)?.getBoundingClientRect()
  const hand = box('.hand-zone')
  const hud = box('.hud')
  const rail = box('.rail')
  const bottom = (hand?.top ?? H * 0.78) - 4
  if (wide) {
    const x = (hud?.right ?? 270) + 6
    // A sideways phone keeps a strip at the top for the line that explains your seed.
    const y = H <= 520 ? 42 : 14
    return { x, y, w: (rail?.left ?? W - 230) - x - 6, h: bottom - y }
  }
  const top = Math.max(hud?.bottom ?? 120, rail?.bottom ?? 0) + 10
  return { x: 0, y: top, w: W, h: Math.max(150, bottom - top) }
}

export function App() {
  useStore()
  const ref = useRef<HTMLCanvasElement>(null)
  const run = S.run
  const title = S.screen === 'title' || !run

  useLayoutEffect(() => {
    const pin = new URLSearchParams(location.search).has('hq')
    const st = (S.stage = new Stage(ref.current!, pin))
    st.calm = S.settings.calm
    setSettings({})
    let raf = 0
    const onResize = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        st.resize(fieldRect(S.screen === 'title'))
        bump()
      })
    }
    addEventListener('resize', onResize)
    const wake = () => audio.wake()
    const waking = ['pointerdown', 'pointerup', 'click'] as const
    for (const w of waking) addEventListener(w, wake)
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).tagName === 'INPUT') return
      if (e.key === 'Escape') {
        if (S.poster) S.poster = ''
        else if (S.ledgerOpen) S.ledgerOpen = null
        else if (S.menuOpen) S.menuOpen = false
        else if (S.info) return closeInfo()
        else if (S.pickingFarm) S.pickingFarm = false
        else if (S.sel !== null) S.sel = null
        else return
        audio.click()
        return bump()
      }
      const field = S.screen === 'run' && S.run?.phase === 'field' && !S.reveals.length && !S.menuOpen && !S.ledgerOpen && !S.info && !S.poster && !S.pickingFarm
      if (!field) return
      if (e.key === ' ' && !(e.target as HTMLElement).closest('.card, .plot, .btn')) {
        e.preventDefault()
        if (S.busy) hurryUp()
        else void harvest()
      } else if (/^[1-9]$/.test(e.key)) {
        const u = S.run!.hand[Number(e.key) - 1]
        if (u) select(u)
      } else if (e.key === 'c') compost()
      else if (e.key === 'h') void harvest()
      else if (e.key === 'l') {
        S.ledgerOpen = { tab: 'lineages', id: '' }
        audio.paper()
        bump()
      }
    }
    addEventListener('keydown', key)
    return () => {
      st.destroy()
      removeEventListener('resize', onResize)
      for (const w of waking) removeEventListener(w, wake)
      removeEventListener('keydown', key)
    }
  }, [])

  useLayoutEffect(() => {
    const st = S.stage!
    if (title) Object.assign(st.view, { farm: 'terraces', soils: Array(12).fill(null), pairs: [] })
    st.resize(fieldRect(title))
    if (title) {
      const show = ['ruki', 'ajanhuiri', 'huamantanga', 'yanapina', 'huayro', 'pukasonqo', 'tumbay', 'yungay', 'leona', 'canchan', 'cacho', 'peruanita']
      Object.assign(st.view, { board: show.filter((id) => VARIETIES.some((v) => v.id === id)), hazards: Array(12).fill(null), doomed: {}, tags: Array(12).fill(null), hover: -1, share: 45, exposed: false, yam: null, links: true })
      st.heatTarget = 0
    }
    bump()
  }, [title])

  // On small screens the header's height depends on what this season has going on.
  const hudH = useRef(0)
  useLayoutEffect(() => {
    if (title) return
    const h = Math.round(document.querySelector('.hud')!.getBoundingClientRect().bottom) + 6
    if (h === hudH.current) return
    hudH.current = h
    document.documentElement.style.setProperty('--hud-h', `${h}px`)
    S.stage!.resize(fieldRect(false))
    bump()
  })

  return (
    <>
      <canvas class="stage" ref={ref} aria-hidden="true" onClick={hurryUp} />
      {title ? <Title /> : (
        <div class={`game ${S.busy ? 'is-busy' : ''}`}>
          <Hud run={run} />
          <Rail run={run} />
          {run.phase === 'field' && <Plots run={run} />}
          <Hand run={run} />
          {run.phase === 'field' && <Peek run={run} />}
          {run.phase === 'field' && <Coach run={run} />}
          <Ghost run={run} />
          {S.slam && <div key={S.slam.n} class={`slam ${S.slam.tone}`}><span>{S.slam.text}</span></div>}
          {S.reveals.length ? <Reveals /> : <>
            {run.phase === 'campaign' && <Campaign run={run} />}
            {run.phase === 'inspector' && <Inspector run={run} />}
            {run.phase === 'payout' && <PayoutSlip run={run} />}
            {run.phase === 'crate' && <Crate run={run} />}
            {run.phase === 'expoInvite' && <ExpoInvite run={run} />}
            {run.phase === 'market' && <Market run={run} />}
            {run.phase === 'expo' && <Expo run={run} />}
            {run.phase === 'gameover' && <GameOver run={run} />}
            {run.phase === 'ending' && <Ending run={run} />}
          </>}
        </div>
      )}
      {!title && S.info && <Info run={run} />}
      {S.pickingFarm && <FarmPicker />}
      {S.menuOpen && <Menu />}
      {S.ledgerOpen && <LedgerBook />}
      {S.poster && <PosterSheet id={S.poster} />}
    </>
  )
}
