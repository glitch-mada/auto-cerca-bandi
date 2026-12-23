import { useMemo, useState } from 'react'
import { columnsOf } from '../lib/flatten'

function Cell({ value }) {
  if (value === null || value === undefined || value === '') return <span className="text-zinc-300">—</span>
  if (typeof value === 'boolean')
    return (
      <span className={`rounded px-1.5 py-0.5 text-xs ${value ? 'bg-emerald-100 text-emerald-800' : 'bg-zinc-100 text-zinc-600'}`}>
        {String(value)}
      </span>
    )
  const s = String(value)
  if (/^https?:\/\//.test(s))
    return (
      <a href={s} target="_blank" rel="noreferrer" className="text-blue-600 underline decoration-blue-200 hover:decoration-blue-600">
        {s.replace(/^https?:\/\//, '').slice(0, 40)}
        {s.length > 48 ? '…' : ''}
      </a>
    )
  return (
    <span title={s.length > 80 ? s : undefined} className="block max-w-[28rem] truncate">
      {s}
    </span>
  )
}

export default function DataTable({ rows, columns, empty = 'Nessun dato' }) {
  const [filter, setFilter] = useState('')
  const [sort, setSort] = useState({ col: null, dir: 1 })
  const cols = columns || columnsOf(rows)

  const view = useMemo(() => {
    const q = filter.trim().toLowerCase()
    let r = q ? rows.filter((row) => cols.some((c) => String(row[c] ?? '').toLowerCase().includes(q))) : rows
    if (sort.col) {
      r = [...r].sort((a, b) => {
        const x = a[sort.col], y = b[sort.col]
        if (typeof x === 'number' && typeof y === 'number') return (x - y) * sort.dir
        return String(x ?? '').localeCompare(String(y ?? ''), 'it', { numeric: true }) * sort.dir
      })
    }
    return r
  }, [rows, cols, filter, sort])

  if (!rows.length) return <p className="py-6 text-center text-sm text-zinc-400">{empty}</p>

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <input className="input max-w-xs" placeholder="Filtra righe…" value={filter} onChange={(e) => setFilter(e.target.value)} />
        <span className="text-xs text-zinc-500">
          {view.length} / {rows.length} righe · {cols.length} colonne
        </span>
      </div>
      <div className="max-h-[32rem] overflow-auto rounded-md border border-zinc-200">
        <table className="min-w-full text-left text-sm">
          <thead className="sticky top-0 z-10 bg-zinc-100 text-xs uppercase tracking-wide text-zinc-600">
            <tr>
              {cols.map((c) => (
                <th
                  key={c}
                  onClick={() => setSort((s) => ({ col: c, dir: s.col === c ? -s.dir : 1 }))}
                  className="cursor-pointer select-none whitespace-nowrap border-b border-zinc-200 px-3 py-2 font-medium hover:text-zinc-900"
                >
                  {c}
                  {sort.col === c ? (sort.dir === 1 ? ' ▲' : ' ▼') : ''}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {view.map((row, i) => (
              <tr key={i} className="hover:bg-zinc-50">
                {cols.map((c) => (
                  <td key={c} className="whitespace-nowrap px-3 py-1.5 align-top">
                    <Cell value={row[c]} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
