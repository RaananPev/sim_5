const TIMEOUT_MS = 30_000

async function request(path, options) {
  let response
  try {
    response = await fetch(path, { ...options, signal: AbortSignal.timeout(TIMEOUT_MS) })
  } catch {
    throw new Error('The server did not answer')
  }
  if (!response.ok) {
    // Our server always explains errors. No explanation means it was not reached.
    const body = await response.json().catch(() => null)
    const error = new Error(body?.detail ?? `The server is not available (${response.status})`)
    error.status = response.status
    throw error
  }
  return response.status === 204 ? null : response.json()
}

export const getAreas = () => request('/areas')

export const addArea = (area) =>
  request('/areas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(area),
  })

export const removeArea = (id) => request(`/areas/${id}`, { method: 'DELETE' })
