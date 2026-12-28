// Downloads the whole flight of both Voyagers and the planets' orbits from NASA
// JPL Horizons and saves them, with the exact queries, in src/data/journey.json.
// The closest approaches go to src/data/flybys.json, which the page loads first.
//
//   node scripts/fetch-journey.mjs
import { writeFile } from 'node:fs/promises'
import { SUN, query, span, toJson, unix } from './horizons.mjs'

const MINUTE = 60
const HOUR = 3600
const DAY = 86400
/** How long before and after a flyby the path is saved as seen from the planet. */
const NEAR = 30 * DAY
const END = '2031-01-01'
const at = (text) => Date.parse(`${text.replace(' ', 'T')}Z`) / 1000
const text = (t) => new Date(t * 1000).toISOString().slice(0, 16).replace('T', ' ')

const state = ({ jd, v }) => [unix(jd), ...v.slice(0, 3).map((n) => Math.round(n)), ...v.slice(3, 6).map((n) => +n.toFixed(5))]

const PLANETS = [
  // Horizons id, days between saved states, days in one orbit
  ['mercury', '199', 10, 88],
  ['venus', '299', 20, 225],
  ['earth', '399', 20, 366],
  ['mars', '499', 30, 687],
  // Centre of mass of planet and moons: at most a few hundred km from the planet's centre.
  ['jupiter', '5', 60, 4333],
  ['saturn', '6', 100, 10760],
  ['uranus', '7', 200, 30690],
  ['neptune', '8', 200, 60200],
]

// Roughly when each flyby happened; the exact moment comes from Horizons below.
const FLYBYS = [
  ['voyager1', 'jupiter', '1979-03-05 12:00', '500@599'],
  ['voyager2', 'jupiter', '1979-07-09 22:00', '500@599'],
  ['voyager1', 'saturn', '1980-11-12 23:00', '500@699'],
  ['voyager2', 'saturn', '1981-08-26 03:00', '500@699'],
  ['voyager2', 'uranus', '1986-01-24 18:00', '500@799'],
  ['voyager2', 'neptune', '1989-08-25 04:00', '500@899'],
]
const CRAFT = {
  voyager1: ['-31', '1977-09-05 14:00'],
  voyager2: ['-32', '1977-08-20 15:32'],
}

const flybys = []
for (const [craft, planet, near, center] of FLYBYS) {
  const t = at(near)
  const { rows, query: q } = await query(CRAFT[craft][0], center, span(text(t - 12 * HOUR), text(t + 12 * HOUR), '1 m'))
  const best = rows.reduce((a, b) => (b.v[7] < a.v[7] ? b : a))
  flybys.push({ craft, planet, time: unix(best.jd), km: Math.round(best.v[7]), query: q })
  console.log(craft, planet, text(unix(best.jd)), Math.round(best.v[7]), 'km')
}

async function states(id, center, spans) {
  const queries = []
  const states = []
  let meta
  for (const [from, to, step] of spans) {
    const got = await query(id, center, span(text(from), text(to), step))
    meta ??= { body: got.body, solution: got.solution }
    queries.push(got.query)
    for (const row of got.rows.map(state)) if (!states.length || row[0] > states.at(-1)[0]) states.push(row)
  }
  return { ...meta, queries, states }
}

/** The whole way as seen from the Sun. */
async function track(craft) {
  const [id, launch] = CRAFT[craft]
  const spans = [[at(launch), at(launch) + 10 * DAY, '6 h']]
  for (const f of flybys.filter((f) => f.craft === craft)) {
    const c = Math.round(f.time / HOUR) * HOUR
    spans.push([spans.at(-1)[1], c - NEAR, '10 d'], [c - NEAR, c + NEAR, '1 d'])
  }
  spans.push([spans.at(-1)[1], at('1991-01-01'), '10 d'], [at('1991-01-01'), at(END), '1 y'])
  return states(id, SUN, spans)
}
const tracks = { voyager1: await track('voyager1'), voyager2: await track('voyager2') }

// The same weeks as seen from the planet. This is not the Sun's view minus the
// planet's position: Horizons takes that position from a newer solution than the
// trajectories were fitted with, and the difference reaches 13,600 km at Neptune.
const NEARBY = [
  [NEAR, '1 d'],
  [3 * DAY, '1 h'],
  [6 * HOUR, '5 m'],
]
const passes = []
for (const [i, f] of flybys.entries()) {
  const c = Math.round(f.time / HOUR) * HOUR
  const spans = NEARBY.map(([d, step], n) => [c - d, c - (NEARBY[n + 1]?.[0] ?? -d), step])
  NEARBY.slice(0, -1).reverse().forEach(([d, step]) => spans.push([spans.at(-1)[1], c + d, step]))
  passes.push({ craft: f.craft, planet: f.planet, ...(await states(CRAFT[f.craft][0], FLYBYS[i][3], spans)) })
}

const planets = {}
for (const [name, id, step, year] of PLANETS) {
  const from = at('1977-08-01')
  const now = await query(id, SUN, span(text(from), text(at(END) + step * DAY), `${step} d`))
  // A whole orbit in 180 pieces, for the line. The number alone means "this many intervals".
  const orbit = await query(id, SUN, span(text(from), text(from + year * DAY), '180'))
  planets[name] = {
    body: now.body,
    solution: now.solution,
    queries: [now.query, orbit.query],
    states: now.rows.map(state),
    orbit: orbit.rows.map(({ v }) => v.slice(0, 3).map((n) => Math.round(n / 1000) * 1000)),
  }
  console.log(name, now.rows.length, orbit.rows.length)
}

// Odd moments between the saved states; `npm test` compares the site's own positions with these.
const checks = []
for (const [craft, when, from] of [
  ['voyager1', '1977-09-20 03:17'],
  ['voyager1', '1979-03-05 12:33', 'jupiter'],
  ['voyager1', '1980-11-10 05:41', 'saturn'],
  ['voyager1', '1984-06-02 07:41'],
  ['voyager1', '2012-08-25 05:11'],
  ['voyager2', '1981-08-26 03:52', 'saturn'],
  ['voyager2', '1989-08-25 04:03', 'neptune'],
  ['voyager2', '2018-11-05 21:29'],
]) {
  const center = from ? FLYBYS.find((f) => f[1] === from)[3] : SUN
  const { rows, query: q } = await query(CRAFT[craft][0], center, span(when, text(at(when) + MINUTE), '1 m'))
  checks.push({ craft, from: from ?? 'sun', time: unix(rows[0].jd), km: rows[0].v.slice(0, 3), query: q })
}

const data = {
  source: 'NASA/JPL Horizons API',
  documentation: 'https://ssd-api.jpl.nasa.gov/doc/horizons.html',
  retrieved: new Date().toISOString().slice(0, 10),
  frame:
    'Geometric states relative to the centre of the Sun (in passes: of the planet), ecliptic of J2000.0. Each state is Unix time (UT), x, y, z in km and vx, vy, vz in km/s; each orbit point is x, y, z in km',
  ...tracks,
  passes,
  planets,
  checks,
}
await writeFile(new URL('../src/data/journey.json', import.meta.url), toJson(data))
await writeFile(new URL('../src/data/flybys.json', import.meta.url), toJson(flybys))
