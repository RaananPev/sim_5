async function request(path, options) {
  const response = await fetch(path, options)
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.detail ?? `Server error (${response.status})`)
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
