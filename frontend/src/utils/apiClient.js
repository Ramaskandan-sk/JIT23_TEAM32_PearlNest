/**
 * Centralized API client attaching Bearer JWT authentication, handling
 * non-JSON errors gracefully, and emitting global session expiry events.
 */

export function getAuthToken() {
  try {
    return localStorage.getItem('perlnest_token') || ''
  } catch {
    return ''
  }
}

export async function safeParseJson(res) {
  const text = await res.text()
  if (!text) return {}
  try {
    return JSON.parse(text)
  } catch {
    return { error: text.slice(0, 200) }
  }
}

export async function apiFetch(url, options = {}) {
  const token = getAuthToken()
  const headers = new Headers(options.headers || {})

  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  // Only set JSON content type automatically when body is plain string/object and not FormData
  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has('Content-Type')
  ) {
    headers.set('Content-Type', 'application/json')
  }

  const res = await fetch(url, {
    ...options,
    headers,
  })

  if (res.status === 401 && token && !url.includes('/api/auth/login')) {
    window.dispatchEvent(new CustomEvent('perlnest:unauthorized'))
  }

  return res
}
