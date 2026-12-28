// Downloads the positions used by the site from NASA JPL Horizons and saves
// them, together with the exact queries, in src/data/horizons.json.
//
//   npm run data
import { writeFile } from 'node:fs/promises'
import { EARTH, SUN, query, span, toJson, unix } from './horizons.mjs'

/** Evenly spaced states, for interpolating "right now". */
async function states(target, start, stop, days) {
  const { rows, ...meta } = await query(target, SUN, span(start, stop, `${days} d`))
  const step = days * 86400
  rows.forEach((r, i) => {
    if (unix(r.jd) !== unix(rows[0].jd) + i * step) throw new Error(`uneven step in ${meta.body}`)
  })
  return {
    ...meta,
    start: unix(rows[0].jd),
    step,
    // km, km/s
    states: rows.map(({ v }) => [...v.slice(0, 3).map((n) => +n.toFixed(1)), ...v.slice(3, 6).map((n) => +n.toFixed(7))]),
  }
}

/** The way flown so far: distance along and above the plane of the planets. */
async function path(target, start) {
  const early = await query(target, SUN, span(start, '1990-01-01', '10 d'))
  const late = await query(target, SUN, span('1990-01-01', '2026-10-01', '1 y'))
  return {
    queries: [early.query, late.query],
    points: [...early.rows, ...late.rows].map(({ v: [x, y, z] }) => [Math.round(Math.hypot(x, y)), Math.round(z)]),
  }
}

const START = '2026-10-01'
const STOP = '2031-01-01'

const data = {
  source: 'NASA/JPL Horizons API',
  documentation: 'https://ssd-api.jpl.nasa.gov/doc/horizons.html',
  retrieved: new Date().toISOString().slice(0, 10),
  frame: 'Geometric states relative to the centre of the Sun, ecliptic of J2000.0, km and km/s, times in UT',
  // The two defining constants Horizons itself uses: IAU 2012 Resolution B2 and the SI metre.
  constants: { kmPerAu: 149597870.7, lightKmPerSecond: 299792.458 },
  voyager1: await states('-31', START, STOP, 10),
  voyager2: await states('-32', START, STOP, 10),
  earth: await states('399', START, STOP, 1),
  neptune: await states('8', START, STOP, 50),
  paths: { voyager1: await path('-31', '1977-09-06'), voyager2: await path('-32', '1977-08-21') },
  checks: [],
}

// Earth–Voyager distances as Horizons computes them, at odd times between the
// saved states. `npm test` compares the site's own interpolation with these.
for (const [craft, id] of [['voyager1', '-31'], ['voyager2', '-32']]) {
  for (const [day, next] of [['2026-11-17', '2026-11-18'], ['2026-12-28', '2026-12-29'], ['2028-05-06', '2028-05-07'], ['2030-09-03', '2030-09-04']]) {
    const { rows, query: q } = await query(id, EARTH, span(`${day} 09:37`, `${next} 09:37`, '1 d'))
    const [lt, range, rate] = rows[0].v.slice(6)
    data.checks.push({ craft, time: unix(rows[0].jd), lightSeconds: lt, rangeKm: range, rangeRate: rate, query: q })
  }
}

await writeFile(new URL('../src/data/horizons.json', import.meta.url), toJson(data))
console.log(`Saved ${data.earth.states.length} days from ${START} to ${STOP}.`)
