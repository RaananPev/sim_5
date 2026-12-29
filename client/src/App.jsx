import { useEffect, useState } from 'react'
import { addArea, getAreas, removeArea } from './api.js'

const PICTURE_URL = 'https://picsum.photos/1920/1080'
const WIDTH = 1920
const HEIGHT = 1080
const KINDS = {
  lane: { label: 'Lane', color: '#1e90ff' },
  crosswalk: { label: 'Crosswalk', color: '#2ecc40' },
  waiting_area: { label: 'Waiting area', color: '#ff4fc3' },
}

const clamp = (value, max) => Math.min(Math.max(value, 0), max)
const toPoints = (corners) => corners.map(({ x, y }) => `${x},${y}`).join(' ')

export default function App() {
  const [areas, setAreas] = useState([])
  const [loadStatus, setLoadStatus] = useState('Loading saved areas…')
  const [corners, setCorners] = useState([])
  const [name, setName] = useState('')
  const [kind, setKind] = useState('lane')
  const [saving, setSaving] = useState(false)
  const [saveStatus, setSaveStatus] = useState('')
  const [removingIds, setRemovingIds] = useState([])
  const [removeStatus, setRemoveStatus] = useState('')

  // Why the area cannot be saved yet, or '' when it can. Bad input is never sent.
  const trimmedName = name.trim()
  const sameName = areas.find((area) => area.name.toLowerCase() === trimmedName.toLowerCase())
  let problem = ''
  if (corners.length < 3) {
    problem = `Click at least 3 corners on the picture (${corners.length} so far)`
  } else if (!trimmedName) {
    problem = 'Enter a name'
  } else if (sameName && !saving) {
    problem = `An area named "${sameName.name}" already exists`
  }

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
    const x = clamp(((event.clientX - box.left) / box.width) * WIDTH, WIDTH)
    const y = clamp(((event.clientY - box.top) / box.height) * HEIGHT, HEIGHT)
    setCorners((current) => [...current, { x, y }])
    setSaveStatus('')
  }

  async function save(event) {
    event.preventDefault()
    setSaving(true)
    setSaveStatus('Saving…')
    try {
      const saved = await addArea({ name: trimmedName, kind, corners })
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

  async function remove(area) {
    setRemovingIds((current) => [...current, area.id])
    setRemoveStatus('')
    try {
      await removeArea(area.id)
      setAreas((current) => current.filter(({ id }) => id !== area.id))
      setRemoveStatus(`Removed "${area.name}"`)
    } catch (error) {
      setRemoveStatus(`Could not remove "${area.name}": ${error.message}`)
    } finally {
      setRemovingIds((current) => current.filter((id) => id !== area.id))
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
          {Object.entries(KINDS).map(([value, { label }]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <button disabled={saving || problem !== ''}>Save</button>
        <span>{problem}</span>
      </form>
      <p role="status">{[loadStatus, saveStatus, removeStatus].filter(Boolean).join(' · ')}</p>
      <div className="picture">
        <img src={PICTURE_URL} alt="Camera view" />
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} onClick={addCorner}>
          {areas.map((area) => (
            <polygon
              key={area.id}
              className="area"
              points={toPoints(area.corners)}
              style={{ color: KINDS[area.kind].color }}
            >
              <title>{area.name}</title>
            </polygon>
          ))}
          <polygon className="draft" points={toPoints(corners)} />
          {corners.map(({ x, y }, index) => (
            <circle key={index} cx={x} cy={y} r="8" />
          ))}
        </svg>
      </div>
      <h2>Areas</h2>
      <ul>
        {areas.map((area) => (
          <li key={area.id}>
            <span className="swatch" style={{ background: KINDS[area.kind].color }} />
            {area.name} ({KINDS[area.kind].label})
            <button disabled={removingIds.includes(area.id)} onClick={() => remove(area)}>
              {removingIds.includes(area.id) ? 'Removing…' : 'Remove'}
            </button>
          </li>
        ))}
      </ul>
    </main>
  )
}
