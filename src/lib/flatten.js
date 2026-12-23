/**
 * Appiattisce un oggetto annidato in chiavi a punti:
 * { agevolazione: { forma: 'x' } } -> { 'agevolazione.forma': 'x' }
 * Gli array di valori semplici diventano "a | b | c", quelli di oggetti JSON.
 */
export function flatten(obj, prefix = '', out = {}) {
  if (obj === null || obj === undefined) {
    if (prefix) out[prefix] = obj
    return out
  }
  if (Array.isArray(obj)) {
    out[prefix] = obj.every((v) => v === null || typeof v !== 'object')
      ? obj.join(' | ')
      : JSON.stringify(obj)
    return out
  }
  if (typeof obj === 'object') {
    const keys = Object.keys(obj)
    if (!keys.length && prefix) out[prefix] = ''
    for (const k of keys) flatten(obj[k], prefix ? `${prefix}.${k}` : k, out)
    return out
  }
  out[prefix] = obj
  return out
}

/** Unione delle colonne di tutte le righe, mantenendo l'ordine di comparsa. */
export function columnsOf(rows) {
  const seen = new Set()
  for (const r of rows) for (const k of Object.keys(r)) seen.add(k)
  return [...seen]
}

/** Oggetto -> righe { campo, valore } per le tabelle chiave/valore. */
export function toKeyValueRows(obj) {
  return Object.entries(flatten(obj)).map(([campo, valore]) => ({ campo, valore }))
}
