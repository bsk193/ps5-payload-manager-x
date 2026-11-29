// The marker supports explicit LAN clients and browsers that omit Origin.
// It is not a secret or authentication credential. Foreign origins are rejected
// by the server even when they supply this marker.
export function apiFetch(url, options = {}) {
  const headers = new Headers(options.headers)
  headers.set('X-PLDMGR-Request', '1')
  // API responses are dynamic state; never read a stale one from the browser
  // cache. Without this a cold start after a console reboot could serve a
  // disk-cached GET (e.g. /profiles_get), making a just-saved edit look reverted.
  // Callers may still override via options.cache (the autoload poll passes it).
  return fetch(url, { cache: 'no-store', ...options, headers })
}

export function mutationFetch(url, options = {}) {
  return apiFetch(url, { ...options, method: 'POST' })
}

// Beacons cannot set custom headers. The server accepts them only with a
// matching browser Origin/Referer. Queue failures use the marked fetch path.
function saveOnExit(url, body) {
  try {
    if (typeof navigator !== 'undefined' && navigator.sendBeacon &&
        navigator.sendBeacon(url, new Blob([body], { type: 'application/json' }))) {
      return true
    }
  } catch { /* fall through to keepalive fetch */ }
  mutationFetch(url, {
    headers: { 'Content-Type': 'application/json' }, body, keepalive: true,
  }).catch(() => {})
  return false
}

export function saveConfigOnExit(body) {
  return saveOnExit('/set_config', body)
}

// Persist autoload profiles when the page is being torn down (F5, tab close),
// so a profile created just before a reload is not lost inside the debounce.
export function saveProfilesOnExit(body) {
  return saveOnExit('/profiles_set', body)
}
