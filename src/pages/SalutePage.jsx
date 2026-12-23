import { useMemo, useState } from 'react'
import { callApi } from '../lib/api'
import { toKeyValueRows } from '../lib/flatten'
import { CallInfo, ResponseViews } from '../components/ResponseShell'

export default function SalutePage({ baseUrl, sep }) {
  const [result, setResult] = useState(null)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(false)

  const check = async () => {
    setLoading(true)
    const r = await callApi({ baseUrl, method: 'GET', path: '/salute' })
    setResult(r)
    setHistory((h) => [
      { ora: new Date().toLocaleTimeString('it-IT'), http: r.status ?? 'ERR', stato: r.data?.stato ?? r.error ?? '', ms: r.ms },
      ...h,
    ].slice(0, 50))
    setLoading(false)
  }

  const healthy = result?.ok && result?.data?.stato === 'ok'

  const views = useMemo(() => {
    if (!result) return []
    return [
      { id: 'risposta', label: 'Risposta', rows: result.data && typeof result.data === 'object' ? toKeyValueRows(result.data) : [], columns: ['campo', 'valore'] },
      { id: 'storico', label: 'Storico chiamate', rows: history, columns: ['ora', 'http', 'stato', 'ms'] },
    ]
  }, [result, history])

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center gap-4 p-4">
        <div>
          <h2 className="text-sm font-semibold">GET /salute</h2>
          <p className="text-xs text-zinc-500">Controllo rapido che la Lambda risponda.</p>
        </div>
        {result && (
          <span className={`flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium ${healthy ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
            <span className={`size-2 rounded-full ${healthy ? 'bg-emerald-500' : 'bg-red-500'}`} />
            {healthy ? 'Operativa' : 'Problema'} · {result.ms} ms
          </span>
        )}
        <button className="btn-primary ml-auto" disabled={loading} onClick={check}>
          {loading ? 'Controllo…' : 'Controlla'}
        </button>
      </div>
      {result && (
        <div className="card space-y-4 p-4">
          <CallInfo result={result} name="salute" />
          <ResponseViews result={result} views={views} name="salute" sep={sep} />
        </div>
      )}
    </div>
  )
}
