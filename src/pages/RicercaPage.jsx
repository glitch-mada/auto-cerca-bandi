import { useEffect, useMemo, useState } from 'react'
import { callApi } from '../lib/api'
import { flatten, toKeyValueRows } from '../lib/flatten'
import { CallInfo, ResponseViews } from '../components/ResponseShell'

export const ESEMPIO = {
  nome: 'Mario Rossi',
  email: 'mario.rossi@example.com',
  azienda: {
    provincia: 'Bergamo',
    provincia_investimento: 'Brescia',
    fascia_dipendenti: '10-49',
    fascia_fatturato: '2M-10M',
    forma_giuridica: 'società di capitali',
    ateco: 'C 25.62.00',
    femminile: false,
    giovanile: false,
    startup_innovativa: false,
    export: { vende_estero: true, fascia: '10-20', filiera: true },
    anno_costituzione: 2005,
  },
  progetto: {
    ambiti: ['Macchinari e beni strumentali', 'Digitalizzazione e software'],
    importo: '50k-200k',
    descrizione_attivita: 'Officina meccanica specializzata nella tornitura e fresatura conto terzi.',
    descrizione_progetto: 'Acquisto di un centro di lavoro CNC interconnesso e del relativo software di produzione.',
  },
  n: 5,
}

const VUOTO = {
  nome: '',
  email: '',
  azienda: { export: {} },
  progetto: { ambiti: [] },
  n: 5,
}

/**
 * Campi del modulo. `aiuto` è il testo mostrato dalla "i" accanto all'etichetta:
 * spiega a che cosa serve il campo nella ricerca, non come si compila il JSON.
 */
const SEZIONI = [
  {
    titolo: 'Richiedente',
    nota: 'Serve solo a intestare la richiesta: non filtra i bandi.',
    campi: [
      {
        path: 'nome',
        label: 'Nome e cognome',
        esempio: 'Mario Rossi',
        aiuto: 'Chi presenta la richiesta. Viene riportato nella risposta per riconoscerla, ma non influisce sui bandi trovati.',
      },
      {
        path: 'email',
        label: 'Email',
        kind: 'email',
        esempio: 'mario.rossi@example.com',
        aiuto: 'Recapito di contatto del richiedente. Non influisce sui bandi trovati.',
      },
    ],
  },
  {
    titolo: 'Azienda',
    nota: 'Chi è l’impresa: da qui dipendono i requisiti di ammissibilità (territorio, dimensione, settore).',
    campi: [
      {
        path: 'azienda.provincia',
        label: 'Provincia della sede',
        esempio: 'Bergamo',
        aiuto: 'Provincia della sede legale o operativa. Determina quali bandi regionali, provinciali e camerali sono aperti all’impresa.',
      },
      {
        path: 'azienda.provincia_investimento',
        label: 'Provincia dell’investimento',
        esempio: 'Brescia',
        aiuto: 'Dove verrà realizzato il progetto, se diversa dalla sede. Molti bandi territoriali guardano a questa provincia e non a quella della sede. Se coincidono, ripeti la stessa provincia.',
      },
      {
        path: 'azienda.fascia_dipendenti',
        label: 'Dipendenti',
        esempio: '10-49',
        aiuto: 'Numero di addetti, indicato a fasce. Insieme al fatturato stabilisce la dimensione d’impresa (micro, piccola, media, grande), che quasi tutti i bandi usano come requisito.',
      },
      {
        path: 'azienda.fascia_fatturato',
        label: 'Fatturato annuo',
        esempio: '2M-10M',
        aiuto: 'Ricavi dell’ultimo bilancio, indicati a fasce. Insieme ai dipendenti stabilisce la dimensione d’impresa.',
      },
      {
        path: 'azienda.forma_giuridica',
        label: 'Forma giuridica',
        esempio: 'società di capitali',
        aiuto: 'Molti bandi sono riservati alle società di capitali oppure escludono ditte individuali e liberi professionisti.',
      },
      {
        path: 'azienda.ateco',
        label: 'Codice ATECO',
        esempio: 'C 25.62.00',
        aiuto: 'Codice dell’attività economica prevalente, come riportato in visura. Diversi bandi sono riservati a settori specifici (manifattura, commercio, turismo…).',
      },
      {
        path: 'azienda.anno_costituzione',
        label: 'Anno di costituzione',
        kind: 'number',
        esempio: '2005',
        aiuto: 'Anno di iscrizione al Registro imprese. Serve per i bandi riservati alle imprese di nuova costituzione e, al contrario, per quelli che chiedono un minimo di anni di attività.',
      },
      {
        path: 'azienda.femminile',
        label: 'Impresa femminile',
        kind: 'bool',
        aiuto: 'Impresa a prevalenza femminile secondo i criteri di legge (quote o cariche in maggioranza a donne). Apre bandi dedicati e dà spesso punteggi premiali.',
      },
      {
        path: 'azienda.giovanile',
        label: 'Impresa giovanile',
        kind: 'bool',
        aiuto: 'Impresa a prevalenza under 35. Apre bandi dedicati e dà spesso punteggi premiali.',
      },
      {
        path: 'azienda.startup_innovativa',
        label: 'Startup innovativa',
        kind: 'bool',
        aiuto: 'Impresa iscritta alla sezione speciale delle startup innovative del Registro imprese. Alcune misure sono riservate solo a queste.',
      },
    ],
  },
  {
    titolo: 'Export',
    nota: 'Rilevante per i bandi su internazionalizzazione. Se l’impresa vende solo in Italia, lascia tutto su «No».',
    campi: [
      {
        path: 'azienda.export.vende_estero',
        label: 'Vende all’estero',
        kind: 'bool',
        aiuto: 'L’impresa vende già fuori dall’Italia. Alcuni bandi sull’internazionalizzazione lo richiedono, altri al contrario sono riservati a chi non esporta ancora.',
      },
      {
        path: 'azienda.export.fascia',
        label: 'Quota di export',
        esempio: '10-20',
        aiuto: 'Percentuale di fatturato realizzata all’estero, indicata a fasce. Compilala solo se l’impresa vende all’estero.',
      },
      {
        path: 'azienda.export.filiera',
        label: 'Export di filiera',
        kind: 'bool',
        aiuto: 'L’impresa vende all’estero in modo indiretto, come fornitore di altre imprese che esportano. Diversi bandi lo considerano export a tutti gli effetti.',
      },
    ],
  },
  {
    titolo: 'Progetto',
    nota: 'Che cosa si vuole fare con il contributo: è la parte che pesa di più nella ricerca.',
    campi: [
      {
        path: 'progetto.ambiti',
        label: 'Ambiti di intervento',
        kind: 'multi',
        wide: true,
        aiuto: 'A che cosa serviranno le spese. Puoi sceglierne più di uno: è il filtro che incide di più sui bandi trovati. Scegli solo gli ambiti davvero previsti dal progetto — aggiungerne altri «per sicurezza» peggiora i risultati.',
      },
      {
        path: 'progetto.importo',
        label: 'Importo del progetto',
        esempio: '50k-200k',
        aiuto: 'Spesa complessiva prevista, indicata a fasce. Serve a scartare i bandi con soglie minime o massime di spesa incompatibili.',
      },
      {
        path: 'progetto.descrizione_attivita',
        label: 'Che cosa fa l’impresa',
        kind: 'textarea',
        wide: true,
        esempio: 'Es. Officina meccanica specializzata nella tornitura e fresatura conto terzi.',
        aiuto: 'Due o tre righe sull’attività svolta: prodotti o servizi, clienti tipici. Serve a valutare la coerenza fra impresa e requisiti del bando. Scrivi in modo semplice, senza sigle.',
      },
      {
        path: 'progetto.descrizione_progetto',
        label: 'Che cosa prevede il progetto',
        kind: 'textarea',
        wide: true,
        esempio: 'Es. Acquisto di un centro di lavoro CNC interconnesso e del relativo software di produzione.',
        aiuto: 'Due o tre righe sull’intervento: che cosa si compra o si realizza e a che scopo. Più è concreto, più il confronto con gli obiettivi del bando è preciso.',
      },
    ],
  },
]

/** Campi che agiscono sulla chiamata API, non sul bando: mostrati a parte, in fondo. */
const PARAMETRI_API = [
  {
    path: 'n',
    label: 'Numero di bandi restituiti',
    kind: 'number',
    esempio: '5',
    aiuto: 'Quanti bandi far tornare dall’API. Non cambia quali bandi sono ammissibili né il loro ordine: la ricerca resta identica, viene solo troncato l’elenco restituito ai primi n. Alzalo per vedere più risultati, abbassalo per risposte più leggere.',
  },
]

const TUTTI_I_CAMPI = [...SEZIONI.flatMap((s) => s.campi), ...PARAMETRI_API]

const getIn = (obj, path) => path.split('.').reduce((a, k) => (a == null ? undefined : a[k]), obj)
function setIn(obj, path, value) {
  const keys = path.split('.')
  const copy = structuredClone(obj)
  let cur = copy
  keys.slice(0, -1).forEach((k) => {
    if (cur[k] == null || typeof cur[k] !== 'object') cur[k] = {}
    cur = cur[k]
  })
  cur[keys.at(-1)] = value
  return copy
}

const isVuoto = (v) => v == null || v === '' || (Array.isArray(v) && v.length === 0)

const STORAGE_KEY = 'bandi-dev-ui:ricerca'
function loadSaved() {
  try {
    const s = localStorage.getItem(STORAGE_KEY)
    return s ? JSON.parse(s) : null
  } catch {
    return null
  }
}

function vaiAlCampo(path) {
  const el = document.getElementById(`f-${path}`) || document.getElementById(`g-${path}`)
  if (!el) return
  el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  if (typeof el.focus === 'function') el.focus({ preventScroll: true })
}

/** La "i" in alto nel campo: si apre al passaggio del mouse e resta fissa al clic. */
function InfoDot({ def, info }) {
  const [hover, setHover] = useState(false)
  const [fisso, setFisso] = useState(false)
  const aperto = hover || fisso
  const valori = info?.enum || info?.itemsEnum
  const vincoli = [
    info?.type,
    info?.required ? 'obbligatorio' : 'facoltativo',
    info?.minimum !== undefined && `min ${info.minimum}`,
    info?.maximum !== undefined && `max ${info.maximum}`,
    info?.maxItems !== undefined && `max ${info.maxItems} voci`,
    info?.default !== undefined && `default ${JSON.stringify(info.default)}`,
  ].filter(Boolean)

  return (
    <span className="relative shrink-0 leading-none">
      <button
        type="button"
        aria-label={`Che cos’è «${def.label}»`}
        aria-expanded={aperto}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onFocus={() => setHover(true)}
        onBlur={() => setHover(false)}
        onClick={() => setFisso((f) => !f)}
        onKeyDown={(e) => e.key === 'Escape' && (setFisso(false), setHover(false))}
        className={`flex size-4 cursor-help items-center justify-center rounded-full border font-serif text-[10px] font-bold italic leading-none transition ${
          aperto ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-300 text-zinc-400 hover:border-zinc-900 hover:text-zinc-900'
        }`}
      >
        i
      </button>
      {aperto && (
        <span
          role="tooltip"
          className="absolute right-0 top-6 z-30 block w-72 cursor-default rounded-md border border-zinc-200 bg-white p-3 text-left text-xs font-normal normal-case leading-relaxed tracking-normal text-zinc-700 shadow-lg"
          onMouseEnter={() => setHover(true)}
          onMouseLeave={() => setHover(false)}
        >
          <span className="block font-medium text-zinc-900">{def.label}</span>
          <span className="mt-1 block">{def.aiuto}</span>
          {info?.description && <span className="mt-1.5 block text-zinc-500">{info.description}</span>}
          {valori?.length > 0 && (
            <span className="mt-1.5 block text-zinc-500">
              {valori.length} valori ammessi{valori.length <= 6 ? `: ${valori.join(', ')}` : ', scegli dal menu'}
            </span>
          )}
          <span className="mt-2 block border-t border-zinc-100 pt-1.5 font-mono text-[10px] text-zinc-400">
            {def.path}
            {vincoli.length > 0 && ` · ${vincoli.join(' · ')}`}
          </span>
        </span>
      )}
    </span>
  )
}

/** Intestazione comune a tutti i campi: etichetta a sinistra, "i" in alto a destra. */
function Intestazione({ def, info, htmlFor }) {
  return (
    <div className="mb-1 flex items-start gap-1.5">
      <label htmlFor={htmlFor} className="label mb-0 flex-1 leading-4">
        {def.label}
        {info?.required && (
          <span className="text-red-500" title="Campo obbligatorio">
            {' '}
            *
          </span>
        )}
      </label>
      <InfoDot def={def} info={info} />
    </div>
  )
}

function Field({ def, value, onChange, info, mancante }) {
  const id = `f-${def.path}`
  const bordo = mancante ? 'border-amber-400 bg-amber-50/40' : ''

  if (def.kind === 'bool') {
    const sceltaBase = 'flex-1 rounded-md px-2 py-1 text-xs font-medium transition'
    return (
      <div className="relative">
        <Intestazione def={def} info={info} />
        <div id={`g-${def.path}`} tabIndex={-1} role="group" aria-label={def.label} className="flex gap-1 rounded-md border border-zinc-300 bg-zinc-50 p-1">
          <button
            type="button"
            aria-pressed={!!value}
            onClick={() => onChange(true)}
            className={`${sceltaBase} ${value ? 'bg-zinc-900 text-white shadow-sm' : 'text-zinc-500 hover:text-zinc-900'}`}
          >
            Sì
          </button>
          <button
            type="button"
            aria-pressed={!value}
            onClick={() => onChange(false)}
            className={`${sceltaBase} ${!value ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-900'}`}
          >
            No
          </button>
        </div>
      </div>
    )
  }

  if (def.kind === 'multi') {
    const arr = Array.isArray(value) ? value : []
    const options = info?.itemsEnum
    if (options?.length) {
      return (
        <div className="relative">
          <div className="mb-1 flex items-start gap-1.5">
            <label htmlFor={`g-${def.path}`} className="label mb-0 flex-1 leading-4">
              {def.label}
              {info?.required && <span className="text-red-500" title="Campo obbligatorio"> *</span>}
              <span className="ml-1.5 font-normal text-zinc-400">
                {arr.length > 0 ? `${arr.length} selezionati` : 'scegline uno o più'}
              </span>
            </label>
            {arr.length > 0 && (
              <button type="button" className="text-[11px] text-zinc-500 underline hover:text-zinc-900" onClick={() => onChange([])}>
                pulisci
              </button>
            )}
            <InfoDot def={def} info={info} />
          </div>
          <div
            id={`g-${def.path}`}
            tabIndex={-1}
            role="group"
            aria-label={def.label}
            className={`flex flex-wrap gap-1.5 rounded-md border p-2 ${mancante ? 'border-amber-400 bg-amber-50/40' : 'border-zinc-200 bg-zinc-50/50'}`}
          >
            {[...new Set([...options, ...arr])].map((opt) => {
              const on = arr.includes(opt)
              return (
                <button
                  type="button"
                  key={opt}
                  aria-pressed={on}
                  onClick={() => onChange(on ? arr.filter((v) => v !== opt) : [...arr, opt])}
                  className={`rounded-full border px-2.5 py-1 text-xs transition ${
                    on ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-300 bg-white text-zinc-700 hover:border-zinc-500'
                  }`}
                >
                  {on && <span className="mr-1">✓</span>}
                  {opt}
                </button>
              )
            })}
          </div>
        </div>
      )
    }
    return (
      <div className="relative">
        <Intestazione def={def} info={info} htmlFor={id} />
        <input
          id={id}
          className={`input ${bordo}`}
          value={arr.join(', ')}
          onChange={(e) => onChange(e.target.value.split(',').map((s) => s.trim()).filter(Boolean))}
          placeholder="più valori separati da virgola"
        />
      </div>
    )
  }

  if (def.kind === 'textarea') {
    return (
      <div className="relative">
        <Intestazione def={def} info={info} htmlFor={id} />
        <textarea
          id={id}
          rows={3}
          className={`input resize-y ${bordo}`}
          placeholder={def.esempio}
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    )
  }

  if (def.kind === 'number') {
    return (
      <div className="relative">
        <Intestazione def={def} info={info} htmlFor={id} />
        <input
          id={id}
          type="number"
          inputMode="numeric"
          className={`input ${bordo}`}
          placeholder={def.esempio}
          value={value ?? ''}
          min={info?.minimum}
          max={info?.maximum}
          onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
        />
      </div>
    )
  }

  const enumVals = info?.enum
  if (enumVals?.length) {
    const fuoriSchema = value && !enumVals.includes(value)
    const opts = fuoriSchema ? [value, ...enumVals] : enumVals
    return (
      <div className="relative">
        <Intestazione def={def} info={info} htmlFor={id} />
        <select
          id={id}
          className={`input ${bordo} ${isVuoto(value) ? 'text-zinc-400' : ''}`}
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value === '' ? null : e.target.value)}
        >
          <option value="">— non specificato —</option>
          {opts.map((o) => (
            <option key={String(o)} value={o} className="text-zinc-900">
              {String(o)}
              {!enumVals.includes(o) ? ' (non nello schema)' : ''}
            </option>
          ))}
        </select>
        {fuoriSchema && <p className="mt-1 text-[11px] text-amber-700">Valore non previsto dallo schema: l’API potrebbe rifiutarlo.</p>}
      </div>
    )
  }

  const emailErrata = def.kind === 'email' && !isVuoto(value) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
  return (
    <div className="relative">
      <Intestazione def={def} info={info} htmlFor={id} />
      <input
        id={id}
        type={def.kind === 'email' ? 'email' : 'text'}
        className={`input ${emailErrata ? 'border-amber-400' : bordo}`}
        placeholder={def.esempio}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
      />
      {emailErrata && <p className="mt-1 text-[11px] text-amber-700">Manca la @ o il dominio.</p>}
    </div>
  )
}

export default function RicercaPage({ baseUrl, sep, schemaFields, schemaStatus, schemaError, schemaTentativo, onReloadSchema }) {
  const [req, setReq] = useState(() => loadSaved() || ESEMPIO)
  const [jsonMode, setJsonMode] = useState(false)
  const [jsonText, setJsonText] = useState('')
  const [jsonError, setJsonError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [mostraMancanti, setMostraMancanti] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(req))
    } catch { /* storage non disponibile */ }
  }, [req])

  const mancanti = useMemo(
    () => TUTTI_I_CAMPI.filter((d) => schemaFields[d.path]?.required && d.kind !== 'bool' && isVuoto(getIn(req, d.path))),
    [req, schemaFields],
  )

  const applica = (valori) => {
    setReq(valori)
    setJsonText(JSON.stringify(valori, null, 2))
    setJsonError(null)
    setMostraMancanti(false)
  }

  const toggleJson = () => {
    if (!jsonMode) {
      setJsonText(JSON.stringify(req, null, 2))
      setJsonError(null)
    }
    setJsonMode(!jsonMode)
  }

  const onJsonChange = (t) => {
    setJsonText(t)
    try {
      setReq(JSON.parse(t))
      setJsonError(null)
    } catch (e) {
      setJsonError(e.message)
    }
  }

  const send = async () => {
    // Modulo: fermo l'invio e indico che cosa manca. In modalita JSON passo comunque,
    // cosi si possono provare anche richieste incomplete.
    if (!jsonMode && mancanti.length > 0) {
      setMostraMancanti(true)
      vaiAlCampo(mancanti[0].path)
      return
    }
    setLoading(true)
    setResult(await callApi({ baseUrl, method: 'POST', path: '/v1/ricerca', body: req }))
    setLoading(false)
  }

  const data = result?.data
  const views = useMemo(() => {
    if (!data || typeof data !== 'object') return []
    const risultati = Array.isArray(data.risultati) ? data.risultati.map((r) => flatten(r)) : []
    const { risultati: _r, avvisi, ...meta } = data
    const v = [
      { id: 'risultati', label: 'Risultati', rows: risultati },
      { id: 'riepilogo', label: 'Riepilogo', rows: toKeyValueRows(meta), columns: ['campo', 'valore'] },
    ]
    if (Array.isArray(avvisi))
      v.push({
        id: 'avvisi',
        label: 'Avvisi',
        rows: avvisi.map((a) => (typeof a === 'object' ? flatten(a) : { avviso: a })),
      })
    return v
  }, [data])

  const stats = data && typeof data === 'object'
    ? [
        ['Ammissibili', data.ammissibili_totali],
        ['In classifica', data.in_classifica],
        ['n', data.n],
        ['Jev', data.jev_status],
        ['Jev verificati', data.jev_totali != null ? `${data.jev_verificati ?? 0}/${data.jev_totali}` : undefined],
        ['Dati al', data.dati_aggiornati_al],
      ].filter(([, v]) => v !== undefined && v !== null)
    : []

  return (
    <div className="space-y-4">
      <div className="card p-4">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold">Richiesta · POST /v1/ricerca</h2>
          <span className={`text-xs ${schemaStatus === 'ok' ? 'text-emerald-600' : schemaStatus === 'loading' ? 'text-zinc-400' : 'text-amber-700'}`}>
            {schemaStatus === 'ok'
              ? '● menu dallo schema'
              : schemaStatus === 'loading'
                ? schemaTentativo > 0 ? `○ schema non raggiungibile, riprovo (${schemaTentativo + 1}/3)…` : '○ carico lo schema…'
                : '▲ schema non caricato: i menu restano campi liberi'}
          </span>
          {schemaStatus !== 'ok' && schemaStatus !== 'loading' && (
            <>
              {schemaError && <span className="text-xs text-zinc-500">{schemaError}</span>}
              <button className="text-xs text-blue-600 underline" onClick={onReloadSchema}>riprova</button>
            </>
          )}
          <div className="ml-auto flex gap-2">
            <button className="btn" onClick={() => applica(VUOTO)} title="Svuota tutti i campi">Svuota</button>
            <button className="btn" onClick={() => applica(ESEMPIO)} title="Compila il modulo con un caso di esempio">Esempio</button>
            <button className="btn" onClick={toggleJson}>{jsonMode ? 'Modulo' : 'JSON'}</button>
            <button className="btn-primary" disabled={loading || !!jsonError} onClick={send}>
              {loading ? 'Invio…' : 'Invia'}
            </button>
          </div>
        </div>

        {!jsonMode && (
          <p className="mb-4 flex items-center gap-1.5 text-xs text-zinc-500">
            <span className="flex size-4 items-center justify-center rounded-full border border-zinc-300 font-serif text-[10px] font-bold italic leading-none text-zinc-400">i</span>
            Passa il mouse sulla «i» di un campo (o cliccala) per sapere a che cosa serve. I campi con
            <span className="text-red-500"> *</span> sono obbligatori; gli altri si possono lasciare vuoti.
          </p>
        )}

        {jsonMode ? (
          <div className="space-y-1">
            <textarea
              className="input h-[28rem] font-mono text-xs"
              spellCheck={false}
              value={jsonText}
              onChange={(e) => onJsonChange(e.target.value)}
            />
            {jsonError && <p className="text-xs text-red-600">JSON non valido: {jsonError}</p>}
          </div>
        ) : (
          <div className="space-y-6">
            {mostraMancanti && mancanti.length > 0 && (
              <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <span className="font-medium">Prima di inviare, compila:</span>{' '}
                {mancanti.map((d, i) => (
                  <span key={d.path}>
                    {i > 0 && ', '}
                    <button type="button" className="underline hover:no-underline" onClick={() => vaiAlCampo(d.path)}>
                      {d.label}
                    </button>
                  </span>
                ))}
              </div>
            )}

            {SEZIONI.map((s) => (
              <fieldset key={s.titolo}>
                <legend className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{s.titolo}</legend>
                {s.nota && <p className="mb-2 text-xs text-zinc-400">{s.nota}</p>}
                <div className="grid grid-cols-1 gap-x-3 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
                  {s.campi.map((def) => (
                    <div key={def.path} className={def.wide ? 'sm:col-span-2 lg:col-span-3' : ''}>
                      <Field
                        def={def}
                        info={schemaFields[def.path]}
                        value={getIn(req, def.path)}
                        mancante={mostraMancanti && mancanti.includes(def)}
                        onChange={(v) => setReq((r) => setIn(r, def.path, v))}
                      />
                    </div>
                  ))}
                </div>
              </fieldset>
            ))}

            {/* Parametri della chiamata: tenuti separati perché non descrivono l'impresa */}
            <fieldset className="rounded-md border border-dashed border-zinc-300 bg-zinc-50 p-3">
              <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-zinc-500">Parametri della chiamata API</legend>
              <p className="mb-2 text-xs text-zinc-500">
                Non riguardano l’impresa né il progetto e <span className="font-medium">non cambiano quali bandi sono ammissibili</span>:
                agiscono solo su che cosa restituisce l’API.
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {PARAMETRI_API.map((def) => (
                  <div key={def.path}>
                    <Field
                      def={def}
                      info={schemaFields[def.path]}
                      value={getIn(req, def.path)}
                      mancante={mostraMancanti && mancanti.includes(def)}
                      onChange={(v) => setReq((r) => setIn(r, def.path, v))}
                    />
                  </div>
                ))}
              </div>
            </fieldset>
          </div>
        )}
      </div>

      {result && (
        <div className="card space-y-4 p-4">
          <CallInfo result={result} name="ricerca" />
          {stats.length > 0 && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {stats.map(([k, v]) => (
                <div key={k} className="rounded-md bg-zinc-50 px-3 py-2">
                  <div className="text-[11px] uppercase tracking-wide text-zinc-500">{k}</div>
                  <div className="truncate text-sm font-semibold">{String(v)}</div>
                </div>
              ))}
            </div>
          )}
          <ResponseViews key={result.ms + result.url} result={result} views={views} name="ricerca" sep={sep} />
        </div>
      )}
    </div>
  )
}
