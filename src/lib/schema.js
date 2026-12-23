/**
 * Legge un JSON Schema (con $ref, anyOf/oneOf, allOf) e restituisce
 * una mappa percorso -> info campo, es. 'azienda.provincia' -> { type, enum, ... }
 */
function resolve(node, root, depth = 0) {
  while (node && node.$ref && depth < 20) {
    const parts = node.$ref.replace(/^#\/?/, '').split('/').filter(Boolean)
    node = parts.reduce((acc, k) => acc?.[decodeURIComponent(k.replace(/~1/g, '/').replace(/~0/g, '~'))], root)
    depth++
  }
  return node
}

function enumOf(node, root) {
  node = resolve(node, root)
  if (!node) return null
  if (Array.isArray(node.enum)) return node.enum.filter((v) => v !== null)
  if (node.const !== undefined) return [node.const]
  for (const key of ['anyOf', 'oneOf']) {
    if (Array.isArray(node[key])) {
      const vals = node[key].flatMap((s) => enumOf(s, root) || [])
      if (vals.length) return [...new Set(vals)]
    }
  }
  return null
}

function typeOf(node, root) {
  node = resolve(node, root)
  if (!node) return ''
  if (node.type) return Array.isArray(node.type) ? node.type.filter((t) => t !== 'null').join('|') : node.type
  for (const key of ['anyOf', 'oneOf']) {
    if (Array.isArray(node[key])) {
      return [...new Set(node[key].map((s) => typeOf(s, root)).filter((t) => t && t !== 'null'))].join('|')
    }
  }
  if (node.properties) return 'object'
  if (node.enum) return 'enum'
  return ''
}

function objectVariant(node, root) {
  for (const key of ['anyOf', 'oneOf']) {
    if (Array.isArray(node[key])) {
      const obj = node[key].map((s) => resolve(s, root)).find((s) => s && s.properties)
      if (obj) return obj
    }
  }
  return null
}

function walk(node, path, root, out, required) {
  node = resolve(node, root)
  if (!node) return
  if (Array.isArray(node.allOf)) {
    const merged = { properties: {}, required: [] }
    for (const part of node.allOf) {
      const p = resolve(part, root)
      Object.assign(merged.properties, p?.properties || {})
      merged.required.push(...(p?.required || []))
    }
    node = { ...node, ...merged }
  }
  const obj = node.properties ? node : objectVariant(node, root)
  if (obj && obj.properties) {
    for (const [k, child] of Object.entries(obj.properties)) {
      walk(child, path ? `${path}.${k}` : k, root, out, (obj.required || []).includes(k))
    }
    return
  }
  if (!path) return
  const items = resolve(node.items, root)
  if (items && (items.properties || objectVariant(items, root))) {
    walk(items, `${path}[]`, root, out, false)
    return
  }
  out[path] = {
    path,
    type: typeOf(node, root),
    required,
    enum: enumOf(node, root),
    itemsEnum: items ? enumOf(items, root) : null,
    description: node.description || node.title || '',
    default: node.default,
    minimum: node.minimum,
    maximum: node.maximum,
    minItems: node.minItems,
    maxItems: node.maxItems,
    format: node.format,
    pattern: node.pattern,
  }
}

export function collectFields(schema) {
  const out = {}
  if (schema) walk(schema, '', schema, out, false)
  return out
}

/** Righe per la tabella / CSV dello schema. */
export function schemaRows(schema) {
  return Object.values(collectFields(schema)).map((f) => ({
    campo: f.path,
    tipo: f.type,
    obbligatorio: f.required ? 'sì' : '',
    valori_ammessi: (f.enum || f.itemsEnum || []).join(' | '),
    n_valori: (f.enum || f.itemsEnum || []).length || '',
    vincoli: [
      f.format && `format=${f.format}`,
      f.pattern && `pattern=${f.pattern}`,
      f.minimum !== undefined && `min=${f.minimum}`,
      f.maximum !== undefined && `max=${f.maximum}`,
      f.minItems !== undefined && `minItems=${f.minItems}`,
      f.maxItems !== undefined && `maxItems=${f.maxItems}`,
      f.default !== undefined && `default=${JSON.stringify(f.default)}`,
    ].filter(Boolean).join(', '),
    descrizione: f.description,
  }))
}
