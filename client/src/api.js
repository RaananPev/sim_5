async function request(options) {
  const response = await fetch('/areas', options)
  if (!response.ok) throw new Error(`Server error (${response.status})`)
  return response.json()
}

export const getAreas = () => request()

export const addArea = (area) =>
  request({
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(area),
  })
