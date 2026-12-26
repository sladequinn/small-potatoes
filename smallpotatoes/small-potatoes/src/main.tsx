import { render } from 'preact'
import '@fontsource/saira-stencil-one/latin.css'
import '@fontsource/saira-stencil-one/latin-ext.css'
import '@fontsource/zilla-slab/latin-400.css'
import '@fontsource/zilla-slab/latin-400-italic.css'
import '@fontsource/zilla-slab/latin-600.css'
import '@fontsource/zilla-slab/latin-700.css'
import '@fontsource/reenie-beanie/latin.css'
import '@fontsource/comic-neue/latin-700.css'
import './styles.css'
import { grainTile } from './render/ink.ts'
import { App } from './ui/App.tsx'
import { S } from './ui/store.ts'

const root = document.documentElement.style
root.setProperty('--grain', `url(${grainTile()})`)
root.setProperty('--grain-dark', `url(${grainTile(220, true)})`)

// The mountain and logo draw text onto canvas, so the faces must exist first.
const faces = ['24px "Saira Stencil One"', '700 24px "Comic Neue"', '24px "Zilla Slab"'].map((f) => document.fonts.load(f, 'Ñame ×'))
void Promise.race([Promise.allSettled(faces), new Promise((r) => setTimeout(r, 2500))]).then(() => {
  document.getElementById('boot')?.remove()
  render(<App />, document.getElementById('app')!)
})

if (import.meta.env.DEV) Object.assign(window, { SP: S })
