// Saves the plan, settings, today's workout and the log in this browser.
const KEY = 'replab1'
let data = { docs: {}, log: {} }
try {
  data = { ...data, ...JSON.parse(localStorage.getItem(KEY) || '{}') }
} catch {}
let failed = () => {}
/** Calls `fn` when something couldn't be saved, for example because storage is full or blocked. */
export const onfail = (fn) => (failed = fn)

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
  } catch (error) {
    failed(error)
  }
}

export const get = (id) => data.docs[id]?.v ?? null
export function put(id, v) {
  data.docs[id] = { at: Date.now(), v }
  save()
}
export const log = () => Object.entries(data.log).filter(([, d]) => d.v).map(([id, d]) => ({ id, ...d.v })).sort((a, b) => b.start - a.start)
export function putLog(id, v) {
  data.log[id] = v ? { at: Date.now(), v } : { at: Date.now(), gone: true }
  save()
}

/** Everything saved in this browser, as text for a backup file. */
export const dump = () => JSON.stringify({ app: 'replab', docs: data.docs, log: data.log })
/** Adds a backup to what is here. For each item the newer one stays. Returns the number of workouts. */
export function restore(text) {
  const file = JSON.parse(text)
  if (file.app !== 'replab' || !file.docs || !file.log) throw new Error('Not a Rep Lab backup')
  const good = (d) => d && typeof d.at === 'number' && (d.v || d.gone)
  for (const where of ['docs', 'log']) {
    for (const [id, d] of Object.entries(file[where])) if (good(d) && !(data[where][id]?.at >= d.at)) data[where][id] = d
  }
  save()
  return log().length
}
