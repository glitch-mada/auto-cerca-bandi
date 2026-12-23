function cell(v, sep) {
  if (v === null || v === undefined) return ''
  const s = typeof v === 'object' ? JSON.stringify(v) : String(v)
  return /["\n\r]/.test(s) || s.includes(sep) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv(rows, columns, sep = ';') {
  const lines = [columns.map((c) => cell(c, sep)).join(sep)]
  for (const r of rows) lines.push(columns.map((c) => cell(r[c], sep)).join(sep))
  return lines.join('\r\n')
}

export function download(filename, content, type) {
  // BOM: Excel apre correttamente accenti e caratteri speciali
  const blob = new Blob([type === 'text/csv' ? '\uFEFF' + content : content], { type: `${type};charset=utf-8` })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export function stamp() {
  return new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
}
