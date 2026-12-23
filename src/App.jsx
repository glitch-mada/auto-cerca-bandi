import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ENV_BASE_URL, callApi } from './lib/api'
import { collectFields } from './lib/schema'
import RicercaPage from './pages/RicercaPage'
import SchemaPage from './pages/SchemaPage'
import SalutePage from './pages/SalutePage'

const TABS = [
  { id: 'ricerca', label: 'Ricerca', hint: 'POST /v1/ricerca' },
  { id: 'schema', label: 'Schema', hint: 'GET /v1/schema' },
  { id: 'salute', label: 'Salute', hint: 'GET /salute' },
]

export default function App() {
  const [tab, setTab] = useState('ricerca')
  const [baseUrl, setBaseUrl] = useState(ENV_BASE_URL)
  const [sep, setSep] = useState(';')
  const [schemaResult, setSchemaResult] = useState(null)
  const [schemaLoading, setSchemaLoading] = useState(false)
  const [schemaTentativo, setSchemaTentativo] = useState(0)

  // Numero di serie dell'ultima richiesta: le risposte che arrivano in ritardo,
  // sorpassate da una più recente, vanno ignorate invece di sovrascrivere quella buona
  // (succedeva col doppio montaggio di StrictMode e cambiando Base URL).
  const nSchema = useRef(0)
  const primoCaricamento = useRef(true)

  const loadSchema = useCallback(async (url) => {
    const mio = ++nSchema.current
    setSchemaLoading(true)
    setSchemaTentativo(0)
    const r = await callApi({
      baseUrl: url,
      method: 'GET',
      path: '/v1/schema',
      timeoutMs: 20000,
      retries: 2,
      onRetry: (n) => { if (mio === nSchema.current) setSchemaTentativo(n) },
    })
    if (mio !== nSchema.current) return
    setSchemaResult(r)
    setSchemaTentativo(0)
    setSchemaLoading(false)
  }, [])

  // Lo schema serve al modulo di ricerca per i menu: lo carico all'avvio e a ogni
  // cambio di Base URL, con una pausa perché il campo si scrive a mano un carattere alla volta.
  useEffect(() => {
    const ritardo = primoCaricamento.current ? 0 : 600
    primoCaricamento.current = false
    const t = setTimeout(() => loadSchema(baseUrl), ritardo)
    return () => clearTimeout(t)
  }, [baseUrl, loadSchema])

  const schemaFields = useMemo(() => collectFields(schemaResult?.data?.richiesta), [schemaResult])
  const schemaStatus = schemaLoading ? 'loading' : schemaResult?.ok && Object.keys(schemaFields).length ? 'ok' : 'error'
  const schemaError = schemaResult
    ? schemaResult.error || (!Object.keys(schemaFields).length && 'risposta senza campi «richiesta»') || null
    : null

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6">
      <header className="flex flex-wrap items-end gap-3">
        <div className="mr-auto">
          <h1 className="text-lg font-semibold">Bandi API · console di test</h1>
          <p className="text-xs text-zinc-500">Ambiente di sviluppo per la Lambda di ricerca incentivi</p>
        </div>
        <label className="w-full sm:w-[30rem]">
          <span className="label">Base URL (da .env, modificabile)</span>
          <div className="flex gap-2">
            <input className="input font-mono text-xs" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} />
            {baseUrl !== ENV_BASE_URL && (
              <button className="btn" onClick={() => setBaseUrl(ENV_BASE_URL)} title="Ripristina valore .env">↺</button>
            )}
          </div>
        </label>
        <label>
          <span className="label">Separatore CSV</span>
          <select className="input" value={sep} onChange={(e) => setSep(e.target.value)}>
            <option value=";">; (Excel IT)</option>
            <option value=",">, (standard)</option>
            <option value={'\t'}>tab</option>
          </select>
        </label>
      </header>

      <nav className="flex gap-1 rounded-lg bg-zinc-200/60 p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex-1 rounded-md px-3 py-2 text-left text-sm transition ${tab === t.id ? 'bg-white shadow-sm' : 'text-zinc-600 hover:text-zinc-900'}`}
          >
            <span className="font-medium">{t.label}</span>
            <span className="ml-2 hidden font-mono text-[11px] text-zinc-400 sm:inline">{t.hint}</span>
          </button>
        ))}
      </nav>

      {/* Le pagine restano montate: cambiando scheda non si perdono risposte e modulo */}
      <div hidden={tab !== 'ricerca'}>
        <RicercaPage
          baseUrl={baseUrl}
          sep={sep}
          schemaFields={schemaFields}
          schemaStatus={schemaStatus}
          schemaError={schemaError}
          schemaTentativo={schemaTentativo}
          onReloadSchema={() => loadSchema(baseUrl)}
        />
      </div>
      <div hidden={tab !== 'schema'}>
        <SchemaPage result={schemaResult} loading={schemaLoading} onLoad={() => loadSchema(baseUrl)} sep={sep} />
      </div>
      <div hidden={tab !== 'salute'}>
        <SalutePage baseUrl={baseUrl} sep={sep} />
      </div>
    </div>
  )
}
