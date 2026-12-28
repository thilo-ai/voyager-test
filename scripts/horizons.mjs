// The one way this repo talks to NASA JPL Horizons. Requests are sent one at a
// time, as JPL asks: each caller awaits a query before it starts the next.
const API = 'https://ssd.jpl.nasa.gov/api/horizons.api'
export const SUN = '500@10'
export const EARTH = '500@399'

const url = (target, center, time) => {
  const q = {
    format: 'json',
    COMMAND: `'${target}'`,
    OBJ_DATA: "'NO'",
    EPHEM_TYPE: "'VECTORS'",
    CENTER: `'${center}'`,
    ...time,
    VEC_TABLE: "'3'",
    OUT_UNITS: "'KM-S'",
    REF_PLANE: "'ECLIPTIC'",
    TIME_TYPE: "'UT'",
    CSV_FORMAT: "'YES'",
  }
  return `${API}?${new URLSearchParams(q)}`
}
export const span = (start, stop, step) => ({
  START_TIME: `'${start}'`,
  STOP_TIME: `'${stop}'`,
  STEP_SIZE: `'${step}'`,
})

let last = Promise.resolve()
/** Queued behind every earlier query, so two are never in flight together. */
export function query(...args) {
  const next = last.then(() => ask(...args))
  last = next.catch(() => {})
  return next
}

async function ask(target, center, time) {
  const query = url(target, center, time)
  const res = await fetch(query)
  const { result, error } = await res.json()
  if (error || !result?.includes('$$SOE')) throw new Error(error ?? result ?? res.statusText)
  const rows = result
    .split('$$SOE')[1]
    .split('$$EOE')[0]
    .trim()
    .split('\n')
    .map((line) => {
      const c = line.split(',')
      return { jd: Number(c[0]), v: c.slice(2, 11).map(Number) } // x y z vx vy vz lt range rate
    })
  const name = result.match(/Target body name: (.+?)\s*\{source: (.+?)\}/)
  return { query, body: name[1], solution: name[2], rows }
}

export const unix = (jd) => Math.round((jd - 2440587.5) * 86400)

/** One state per line keeps the file readable and its diffs small. */
export const toJson = (data) =>
  JSON.stringify(data, null, 1).replace(/\[\s+(-?[\d.][^[\]]*?)\s+\]/g, (_, n) => `[${n.replace(/\s+/g, '')}]`) + '\n'
