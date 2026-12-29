import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App.jsx'

const answer = (status, body) =>
  Promise.resolve(new Response(body === null ? null : JSON.stringify(body), { status }))

// What the fake server does with GET and POST. Each test can replace either.
let onGet, onPost, posted

beforeEach(() => {
  posted = []
  onGet = () => answer(200, [])
  onPost = (area) => answer(201, { id: posted.length, ...area })
  vi.stubGlobal('fetch', (path, { method = 'GET', body } = {}) => {
    if (method === 'GET') return onGet()
    posted.push(JSON.parse(body))
    return onPost(posted.at(-1))
  })
  // The picture is shown at half size, 10px from the left and 20px from the top.
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    left: 10, top: 20, width: 960, height: 540,
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function draw(name) {
  const picture = document.querySelector('svg')
  for (const [clientX, clientY] of [[110, 120], [210, 120], [160, 220]]) {
    fireEvent.click(picture, { clientX, clientY })
  }
  fireEvent.change(screen.getByLabelText('Area name'), { target: { value: name } })
}

const CORNERS = [{ x: 200, y: 200 }, { x: 400, y: 200 }, { x: 300, y: 400 }]
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save' }))

test('corners are sent in original picture coordinates', async () => {
  render(<App />)
  await screen.findByText('No areas yet')
  draw('A')
  save()
  await screen.findByText('Saved "A"')
  expect(posted).toEqual([{ name: 'A', kind: 'lane', corners: CORNERS }])
})

test('a failed save keeps the drawing, and trying again sends all of it', async () => {
  onPost = () => Promise.reject(new TypeError('Failed to fetch'))
  render(<App />)
  await screen.findByText('No areas yet')
  draw('A')
  save()
  await screen.findByText('Not saved: The server did not answer')
  expect(document.querySelector('.pending')).not.toBeNull()

  onPost = (area) => answer(201, { id: 1, ...area })
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  await screen.findByText('Saved "A"')
  expect(posted[1]).toEqual({ name: 'A', kind: 'lane', corners: CORNERS })
  expect(document.querySelector('.pending')).toBeNull()
})

test('a rejected area shows the reason and can be edited', async () => {
  onPost = () => answer(409, { detail: 'An area named "A" already exists' })
  render(<App />)
  await screen.findByText('No areas yet')
  draw('A')
  save()
  await screen.findByText('Not saved: An area named "A" already exists')
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
  expect(screen.getByLabelText('Area name').value).toBe('A')
  expect(document.querySelectorAll('circle')).toHaveLength(3)
})

test('another area can be drawn while one is still saving', async () => {
  let finishSave
  onPost = (area) =>
    new Promise((resolve) => {
      finishSave = () => resolve(answer(201, { id: 1, ...area }))
    })
  render(<App />)
  await screen.findByText('No areas yet')
  draw('A')
  save()
  draw('B')
  finishSave()
  await screen.findByText('Saved "A"')
  expect(screen.getByLabelText('Area name').value).toBe('B')
  expect(document.querySelectorAll('circle')).toHaveLength(3)
})

test('a name that is already used is not sent', async () => {
  onGet = () => answer(200, [{ id: 1, name: 'Left Lane', kind: 'lane', corners: CORNERS }])
  render(<App />)
  await waitFor(() => screen.getByRole('button', { name: 'Remove' }))
  draw('left lane')
  screen.getByText('An area named "Left Lane" already exists')
  expect(screen.getByRole('button', { name: 'Save' }).disabled).toBe(true)
})

test('a failed load does not look like an empty list', async () => {
  onGet = () => answer(502, null)
  render(<App />)
  await screen.findByText(/Could not load the saved areas/)
  expect(screen.queryByText('No areas yet')).toBeNull()
})
