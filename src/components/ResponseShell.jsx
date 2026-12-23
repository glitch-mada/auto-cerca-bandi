import { useState } from 'react'
import { toCurl } from '../lib/api'
import { columnsOf } from '../lib/flatten'
import { download, stamp, toCsv } from '../lib/csv'
import DataTable from './DataTable'

/** Barra con metodo, URL, status, tempo e pulsanti curl / JSON. */
export function CallInfo({ result, name }) {
  const [copied, setCopied] = useState(false)
  if (!result) return null
  const color = result.ok ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(toCurl(result))
      setCopied(true)
      setTimeout(() => setCopied(false), 1200)
    } catch { /* clipboard non disponibile */ }
  }
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-xs text-white">{result.method}</span>
      <code className="truncate text-xs text-zinc-600">{result.url}</code>
      <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${color}`}>{result.status ?? 'ERR'}</span>
      <span className="text-xs text-zinc-500">{result.ms} ms</span>
      {result.error && <span className="text-xs text-red-600">{result.error}</span>}
      <div className="ml-auto flex gap-2">
        <button className="btn" onClick={copy}>{copied ? 'Copiato ✓' : 'Copia curl'}</button>
        <button
          className="btn"
          disabled={!result.raw}
          onClick={() => download(`${name}-${stamp()}.json`, result.data ? JSON.stringify(result.data, null, 2) : result.raw, 'application/json')}
        >
          JSON ↓
        </button>
      </div>
    </div>
  )
}

/**
 * Viste a schede su una risposta: ogni vista è { id, label, rows, columns? }.
 * Aggiunge sempre la scheda "JSON grezzo" e il pulsante CSV per la vista attiva.
 */
export function ResponseViews({ result, views, name, sep }) {
  const [active, setActive] = useState(views[0]?.id || 'json')
  if (!result) return null
  const all = [...views, { id: 'json', label: 'JSON grezzo' }]
  const current = all.find((v) => v.id === active) || all[0]

  const exportCsv = () => {
    const cols = current.columns || columnsOf(current.rows)
    download(`${name}-${current.id}-${stamp()}.csv`, toCsv(current.rows, cols, sep), 'text/csv')
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1 border-b border-zinc-200">
        {all.map((v) => (
          <button
            key={v.id}
            onClick={() => setActive(v.id)}
            className={`-mb-px border-b-2 px-3 py-1.5 text-sm ${current.id === v.id ? 'border-zinc-900 font-medium' : 'border-transparent text-zinc-500 hover:text-zinc-800'}`}
          >
            {v.label}
            {v.rows ? <span className="ml-1 text-xs text-zinc-400">{v.rows.length}</span> : null}
          </button>
        ))}
        {current.rows && (
          <button className="btn ml-auto mb-1" disabled={!current.rows.length} onClick={exportCsv}>
            CSV ↓
          </button>
        )}
      </div>
      {current.id === 'json' ? (
        <pre className="max-h-[32rem] overflow-auto rounded-md bg-zinc-950 p-3 text-xs leading-relaxed text-zinc-100">
          {result.data ? JSON.stringify(result.data, null, 2) : result.raw || '(vuoto)'}
        </pre>
      ) : (
        <DataTable rows={current.rows} columns={current.columns} />
      )}
    </div>
  )
}
