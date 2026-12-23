export const ENV_BASE_URL =
  import.meta.env.VITE_USE_PROXY === 'true' ? '/api' : (import.meta.env.VITE_API_BASE_URL || '')

export function joinUrl(base, path) {
  return `${(base || '').replace(/\/+$/, '')}${path}`
}

const attesa = (ms) => new Promise((r) => setTimeout(r, ms))

/** Vale la pena ritentare solo errori di rete, timeout, 429 e 5xx: un 404 resta un 404. */
const ritentabile = (r) => !r.aborted && (r.status === null || r.status === 429 || r.status >= 500)

/** Una singola chiamata, con timeout e possibilità di annullamento. */
async function chiamataSingola({ baseUrl, method, path, body, timeoutMs, signal }) {
  const url = joinUrl(baseUrl, path)
  const started = performance.now()
  const result = {
    url, method, body,
    ok: false, status: null, ms: null, data: null, raw: '',
    error: null, aborted: false, tentativi: 1,
  }

  const ctrl = new AbortController()
  const scaduto = setTimeout(() => ctrl.abort('timeout'), timeoutMs)
  const propaga = () => ctrl.abort('superata')
  signal?.addEventListener('abort', propaga, { once: true })

  try {
    const res = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    })
    result.status = res.status
    result.ok = res.ok
    result.raw = await res.text()
    let nonJson = false
    try {
      result.data = result.raw ? JSON.parse(result.raw) : null
    } catch {
      nonJson = true
    }
    // Lo status conta più del parsing: un 404 con corpo HTML è un 404, non "JSON non valido"
    if (!res.ok) result.error = `HTTP ${res.status}${nonJson ? ' (risposta non JSON)' : ''}`
    else if (nonJson) result.error = 'Risposta non in formato JSON'
  } catch (e) {
    if (ctrl.signal.reason === 'superata') {
      result.aborted = true
      result.error = 'Chiamata annullata (ne è partita una più recente)'
    } else if (ctrl.signal.reason === 'timeout') {
      result.error = `Nessuna risposta entro ${Math.round(timeoutMs / 1000)} s`
    } else {
      result.error = `${e.message} (rete o CORS: prova VITE_USE_PROXY=true)`
    }
  } finally {
    clearTimeout(scaduto)
    signal?.removeEventListener('abort', propaga)
  }

  result.ms = Math.round(performance.now() - started)
  return result
}

/**
 * Esegue una chiamata e restituisce sempre un oggetto, anche in caso di errore,
 * così la UI può mostrare status, tempi e corpo grezzo.
 * Con `retries` ritenta gli errori transitori (rete, timeout, 429, 5xx) a backoff crescente:
 * serve soprattutto allo schema, che se fallisce all'avvio lascia il modulo senza menu.
 */
export async function callApi({
  baseUrl, method = 'GET', path, body,
  timeoutMs = 120000, retries = 0, signal, onRetry,
}) {
  let ultimo
  for (let tentativo = 0; tentativo <= retries; tentativo++) {
    ultimo = await chiamataSingola({ baseUrl, method, path, body, timeoutMs, signal })
    ultimo.tentativi = tentativo + 1
    if (ultimo.ok || !ritentabile(ultimo) || tentativo === retries) break
    onRetry?.(tentativo + 1, ultimo)
    await attesa(400 * 2 ** tentativo)
    if (signal?.aborted) break
  }
  return ultimo
}

export function toCurl({ url, method, body }) {
  const abs = url.startsWith('http') ? url : `${window.location.origin}${url}`
  let s = `curl -X ${method} '${abs}'`
  if (body) s += ` \\\n  -H 'Content-Type: application/json' \\\n  -d '${JSON.stringify(body).replace(/'/g, "'\\''")}'`
  return s
}
