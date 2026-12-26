import { useEffect, useState } from 'preact/hooks'
import { audio } from '../audio/audio.ts'
import { lineage } from '../game/lineage.ts'
import { paintPoster } from '../render/poster.ts'
import { Sheet } from './bits.tsx'
import { bump, S } from './store.ts'

export function PosterSheet({ id }: { id: string }) {
  const [file, setFile] = useState<{ url: string; file: File } | null>(null)
  const [failed, setFailed] = useState(false)
  const l = lineage(id)
  useEffect(() => {
    let url = ''
    let live = true
    // Let the sheet appear first: printing takes a moment on a phone.
    const t = setTimeout(() => paintPoster(id).toBlob((b) => {
      if (!live) return
      if (!b) return setFailed(true)
      const name = `${l.name.normalize('NFD').replace(/[^a-z ]/gi, '').trim().replace(/ +/g, '-').toLowerCase()}-seed-packet.png`
      url = URL.createObjectURL(b)
      setFile({ url, file: new File([b], name, { type: 'image/png' }) })
      audio.stamp(0.5)
    }, 'image/png'), 60)
    return () => {
      live = false
      clearTimeout(t)
      if (url) URL.revokeObjectURL(url)
    }
  }, [id])
  const close = () => {
    audio.paper()
    S.poster = ''
    bump()
  }
  const sharing = file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file.file] })
  return (
    <Sheet label={`${l.name} seed packet`} class="dark poster-sheet" onClose={close}>
      <div class="poster">
        {file ? <img src={file.url} alt={`A printed seed packet for ${l.name}`} /> : <div class="printing">{failed ? 'The press has jammed. Close this and try again.' : 'Inking the plates'}</div>}
        <div class="row">
          {file && <a class="btn red big" href={file.url} download={file.file.name} onClick={() => audio.click()}>Save image</a>}
          {sharing && <button class="btn paper big" onClick={() => void navigator.share({ files: [file.file], title: l.name, text: `${l.name}. Not a yam.` }).catch(() => undefined)}>Share</button>}
          <button class="btn slate big" data-autofocus onClick={close}>Close</button>
        </div>
      </div>
    </Sheet>
  )
}
