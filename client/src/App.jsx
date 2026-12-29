import { useEffect, useRef, useState } from 'react'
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
  const [loadState, setLoadState] = useState('loading') // loading | ready | failed
  const [loadError, setLoadError] = useState('')
  const [pictureState, setPictureState] = useState('loading') // loading | ready | failed
  const [corners, setCorners] = useState([])
  const [name, setName] = useState('')
  const [kind, setKind] = useState('lane')
  // Areas sent to the server but not saved yet: { key, name, kind, corners, error }.
  // No error means the save is still running. They stay here until they are saved.
  const [pending, setPending] = useState([])
  const nextKey = useRef(1)
  const [savedName, setSavedName] = useState('')
  const [removingIds, setRemovingIds] = useState([])
  const [removeErrors, setRemoveErrors] = useState({}) // area id -> message
  const [removeStatus, setRemoveStatus] = useState('')

  // Why the area cannot be saved yet, or '' when it can. Bad input is never sent.
  const trimmedName = name.trim()
  const hasSameName = (area) => area.name.toLowerCase() === trimmedName.toLowerCase()
  const sameName = areas.find(hasSameName)
  const samePendingName = pending.find(hasSameName)
  let problem = ''
  if (corners.length < 3) {
    problem = `Click at least 3 corners on the picture (${corners.length} so far)`
  } else if (!trimmedName) {
    problem = 'Enter a name'
  } else if (sameName) {
    problem = `An area named "${sameName.name}" already exists`
  } else if (samePendingName) {
    problem = `An area named "${samePendingName.name}" is already waiting to be saved`
  }

  const formInUse = corners.length > 0 || name !== ''
  const quotedNames = (list) => list.map((area) => `"${area.name}"`).join(', ')
  const saving = pending.filter((area) => !area.error)
  const failed = pending.filter((area) => area.error)

  async function load() {
    setLoadState('loading')
    try {
      const loaded = await getAreas()
      // Keep an area saved while the load was still running.
      const ids = new Set(loaded.map((area) => area.id))
      setAreas((current) => [...loaded, ...current.filter((area) => !ids.has(area.id))])
      setLoadState('ready')
    } catch (error) {
      setLoadError(error.message)
      setLoadState('failed')
    }
  }

  useEffect(() => {
    load()
  }, [])

  function addCorner(event) {
    // Screen position -> position on the original 1920x1080 picture.
    const box = event.currentTarget.getBoundingClientRect()
    const x = clamp(((event.clientX - box.left) / box.width) * WIDTH, WIDTH)
    const y = clamp(((event.clientY - box.top) / box.height) * HEIGHT, HEIGHT)
    setCorners((current) => [...current, { x, y }])
  }

  function save(event) {
    event.preventDefault()
    send({ key: nextKey.current++, name: trimmedName, kind, corners })
    setCorners([])
    setName('')
  }

  async function send({ key, name, kind, corners }) {
    const area = { key, name, kind, corners, error: '' }
    setPending((current) =>
      current.some((other) => other.key === key)
        ? current.map((other) => (other.key === key ? area : other))
        : [...current, area],
    )
    try {
      const saved = await addArea({ name, kind, corners })
      setPending((current) => current.filter((other) => other.key !== key))
      setAreas((current) => [...current.filter(({ id }) => id !== saved.id), saved])
      setSavedName(saved.name)
    } catch (error) {
      setPending((current) =>
        current.map((other) => (other.key === key ? { ...area, error: error.message } : other)),
      )
    }
  }

  // Only offered while the form is empty, so it never overwrites another drawing.
  function edit(area) {
    setCorners(area.corners)
    setName(area.name)
    setKind(area.kind)
    setPending((current) => current.filter(({ key }) => key !== area.key))
  }

  async function remove(area) {
    const dropFromList = () =>
      setAreas((current) => current.filter(({ id }) => id !== area.id))

    setRemovingIds((current) => [...current, area.id])
    setRemoveErrors((current) => ({ ...current, [area.id]: '' }))
    setRemoveStatus('')
    try {
      await removeArea(area.id)
      dropFromList()
      setRemoveStatus(`Removed "${area.name}"`)
    } catch (error) {
      if (error.status === 404) {
        dropFromList()
        setRemoveStatus(`"${area.name}" was already removed`)
      } else {
        setRemoveErrors((current) => ({ ...current, [area.id]: error.message }))
      }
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
          onChange={(event) => setName(event.target.value)}
        />
        <select
          aria-label="Kind"
          value={kind}
          onChange={(event) => setKind(event.target.value)}
        >
          {Object.entries(KINDS).map(([value, { label }]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <button disabled={problem !== ''}>Save</button>
        <span>{problem}</span>
      </form>
      <div className="message">
        {saving.length > 0 && <p role="status">Saving {quotedNames(saving)}…</p>}
        {savedName && <p role="status" className="success">Saved "{savedName}"</p>}
        {failed.length > 0 && (
          <p role="alert" className="error">
            Not saved: {quotedNames(failed)}. Your drawing is kept, see the list below.
          </p>
        )}
      </div>
      <div className="picture">
        {pictureState === 'loading' && <p role="status">Loading picture…</p>}
        {pictureState === 'failed' && (
          <p role="alert" className="error">The camera picture could not be loaded</p>
        )}
        <img
          src={PICTURE_URL}
          alt=""
          onLoad={() => setPictureState('ready')}
          onError={() => setPictureState('failed')}
        />
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          onClick={addCorner}
        >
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
          {pending.map((area) => (
            <polygon
              key={area.key}
              className="area pending"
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
      {loadState === 'loading' && <p role="status">Loading saved areas…</p>}
      {loadState === 'failed' && (
        <p role="alert" className="error">
          Could not load the saved areas: {loadError}. <button onClick={load}>Try again</button>
        </p>
      )}
      {loadState === 'ready' && areas.length + pending.length === 0 && <p>No areas yet</p>}
      {removeStatus && <p role="status" className="success">{removeStatus}</p>}
      <ul>
        {areas.map((area) => (
          <li key={area.id}>
            <span className="swatch" style={{ background: KINDS[area.kind].color }} />
            {area.name} ({KINDS[area.kind].label})
            <button disabled={removingIds.includes(area.id)} onClick={() => remove(area)}>
              {removingIds.includes(area.id) ? 'Removing…' : 'Remove'}
            </button>
            {removeErrors[area.id] && (
              <span role="alert" className="error">Not removed: {removeErrors[area.id]}</span>
            )}
          </li>
        ))}
        {pending.map((area) => (
          <li key={`pending-${area.key}`}>
            <span className="swatch" style={{ background: KINDS[area.kind].color }} />
            {area.name} ({KINDS[area.kind].label})
            {area.error ? (
              <>
                <button onClick={() => send(area)}>Try again</button>
                <button disabled={formInUse} onClick={() => edit(area)}>Edit</button>
                <span className="error">Not saved: {area.error}</span>
                {formInUse && <span>(to edit it, first save the area you are drawing)</span>}
              </>
            ) : (
              <span>Saving…</span>
            )}
          </li>
        ))}
      </ul>
    </main>
  )
}
