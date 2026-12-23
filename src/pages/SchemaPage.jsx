import { useMemo } from 'react'
import { schemaRows } from '../lib/schema'
import { toKeyValueRows } from '../lib/flatten'
import { CallInfo, ResponseViews } from '../components/ResponseShell'

export default function SchemaPage({ result, loading, onLoad, sep }) {
  const data = result?.data

  const views = useMemo(() => {
    if (!data || typeof data !== 'object') return []
    const { richiesta, risposta, ...meta } = data
    return [
      { id: 'richiesta', label: 'Campi richiesta', rows: schemaRows(richiesta) },
      { id: 'risposta', label: 'Campi risposta', rows: schemaRows(risposta) },
      { id: 'meta', label: 'Info', rows: toKeyValueRows(meta), columns: ['campo', 'valore'] },
    ]
  }, [data])

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center gap-3 p-4">
        <div>
          <h2 className="text-sm font-semibold">GET /v1/schema</h2>
          <p className="text-xs text-zinc-500">
            Fonte ufficiale per menu e validazioni. Viene caricato all’avvio e usato dal modulo di ricerca.
          </p>
        </div>
        {data?.versione && <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs">versione {data.versione}</span>}
        {data?.n_predefinito != null && <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs">n predefinito {data.n_predefinito}</span>}
        <button className="btn-primary ml-auto" disabled={loading} onClick={onLoad}>
          {loading ? 'Carico…' : 'Ricarica schema'}
        </button>
      </div>
      {result && (
        <div className="card space-y-4 p-4">
          <CallInfo result={result} name="schema" />
          <ResponseViews key={result.ms + result.url} result={result} views={views} name="schema" sep={sep} />
        </div>
      )}
    </div>
  )
}
