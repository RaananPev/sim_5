import { useEffect, useState } from 'react'
import { addArea, getAreas } from './api.js'

const PICTURE_URL = 'https://picsum.photos/1920/1080'
const WIDTH = 1920
const HEIGHT = 1080

const toPoints = (corners) => corners.map(({ x, y }) => `${x},${y}`).join(' ')

export default function App() {
  const [areas, setAreas] = useState([])
  const [loadStatus, setLoadStatus] = useState('Loading saved areas…')
  const [corners, setCorners] = useState([])
  const [name, setName] = useState('')
  const [kind, setKind] = useState('lane')
  const [saving, setSaving] = useState(false)
  const [saveStatus, setSaveStatus] = useState('')

  useEffect(() => {
    getAreas()
      .then((loaded) => {
        // Keep an area saved while the load was still running.
        const ids = new Set(loaded.map((area) => area.id))
        setAreas((current) => [...loaded, ...current.filter((area) => !ids.has(area.id))])
        setLoadStatus('')
      })
      .catch((error) => setLoadStatus(`Could not load saved areas: ${error.message}`))
  }, [])

  function addCorner(event) {
    if (saving) return
    // Screen position -> position on the original 1920x1080 picture.
    const box = event.currentTarget.getBoundingClientRect()
    const x = ((event.clientX - box.left) / box.width) * WIDTH
    const y = ((event.clientY - box.top) / box.height) * HEIGHT
    setCorners((current) => [...current, { x, y }])
    setSaveStatus('')
  }

  async function save(event) {
    event.preventDefault()
    setSaving(true)
    setSaveStatus('Saving…')
    try {
      const saved = await addArea({ name: name.trim(), kind, corners })
      setAreas((current) => [...current.filter((area) => area.id !== saved.id), saved])
      setCorners([])
      setName('')
      setSaveStatus(`Saved "${saved.name}"`)
    } catch (error) {
      setSaveStatus(`Could not save: ${error.message}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <main>
      <h1>Camera Zone Editor</h1>
      <form onSubmit={save}>
        <input
          aria-label="Area name"
          placeholder="Area name"
          value={name}
          disabled={saving}
          onChange={(event) => setName(event.target.value)}
        />
        <select
          aria-label="Kind"
          value={kind}
          disabled={saving}
          onChange={(event) => setKind(event.target.value)}
        >
          <option value="lane">Lane</option>
          <option value="crosswalk">Crosswalk</option>
          <option value="waiting_area">Waiting area</option>
        </select>
        <button disabled={saving || corners.length < 3 || !name.trim()}>Save</button>
        <span>{corners.length} corners (at least 3, and a name, to save)</span>
      </form>
      <p role="status">{[loadStatus, saveStatus].filter(Boolean).join(' · ')}</p>
      <div className="picture">
        <img src={PICTURE_URL} alt="Camera view" />
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} onClick={addCorner}>
          {areas.map((area) => (
            <polygon key={area.id} className="area" points={toPoints(area.corners)}>
              <title>{area.name}</title>
            </polygon>
          ))}
          <polygon className="draft" points={toPoints(corners)} />
          {corners.map(({ x, y }, index) => (
            <circle key={index} cx={x} cy={y} r="8" />
          ))}
        </svg>
      </div>
    </main>
  )
}
