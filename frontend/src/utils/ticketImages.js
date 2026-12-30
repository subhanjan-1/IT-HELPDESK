export const MAX_IMAGE_BYTES = 1 * 1024 * 1024
export const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']

export function parseImageUrls(raw) {
  if (!raw || typeof raw !== 'string') return []
  const trimmed = raw.trim()
  if (!trimmed) return []
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed)
      if (Array.isArray(parsed)) {
        return parsed.map((u) => String(u).trim()).filter(Boolean)
      }
    } catch {
      return [trimmed]
    }
  }
  return [trimmed]
}

export async function uploadTicketImages(apiBaseUrl, token, files) {
  if (!files || files.length === 0) return []
  const urls = await Promise.all(
    files.map(async (file) => {
      const formData = new FormData()
      formData.append('file', file)
      const res = await fetch(`${apiBaseUrl}/tickets/upload-image`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(body?.message || body?.detail || `Failed to upload ${file.name}.`)
      }
      return body?.data?.hosted_url || null
    })
  )
  return urls.filter(Boolean)
}
