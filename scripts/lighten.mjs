// Thins src/data/journey.json into src/data/journey-light.json, for phones and
// the flat map. It asks Horizons for nothing.
//
//   node scripts/lighten.mjs
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'
import { toJson } from './horizons.mjs'

const { stateAt } = (await runnerImport(fileURLToPath(new URL('../src/journey.ts', import.meta.url)))).module

const file = (name) => new URL(`../src/data/${name}.json`, import.meta.url)
const full = JSON.parse(await readFile(file('journey')))

const size = (a) => Math.hypot(...a)
/** Distance from `p` to the straight line between `a` and `b`. */
function toChord(p, a, b) {
  const ab = b.map((n, i) => n - a[i])
  const ap = p.map((n, i) => n - a[i])
  const k = Math.min(Math.max(ap.reduce((sum, n, i) => sum + n * ab[i], 0) / size(ab) ** 2, 0), 1)
  return size(ap.map((n, i) => n - k * ab[i]))
}

/**
 * Leaves out every state the ones around it can stand in for: positions stay
 * within 1/10,000 of the distance to the Sun or planet and, where the states are
 * also drawn as a line, the line stays within 1/500.
 */
function thin(states, drawn) {
  const fits = (i, j) => {
    const pair = { states: [states[i], states[j]] }
    for (let k = i + 1; k < j; k++) {
      const r = states[k].slice(1, 4)
      const away = size(r)
      if (size(stateAt(pair, states[k][0]).r.map((n, x) => n - r[x])) > away / 1e4) return false
      if (drawn && toChord(r, states[i].slice(1, 4), states[j].slice(1, 4)) > away / 500) return false
    }
    return true
  }
  const kept = [states[0]]
  for (let i = 0; i < states.length - 1; ) {
    let j = i + 1
    while (j + 1 < states.length && fits(i, j + 1)) j++
    kept.push(states[j])
    i = j
  }
  return kept
}

// The four inner planets are only told apart in the first steps of the journey.
const INNER = ['mercury', 'venus', 'earth', 'mars']
const INNER_END = Date.UTC(1980, 0, 1) / 1000

const light = {
  source: 'Thinned from journey.json by scripts/lighten.mjs; the queries are there',
  voyager1: { states: thin(full.voyager1.states, true) },
  voyager2: { states: thin(full.voyager2.states, true) },
  passes: full.passes.map(({ craft, planet, states }) => ({ craft, planet, states: thin(states, true) })),
  planets: Object.fromEntries(
    Object.entries(full.planets).map(([name, { states, orbit }]) => [
      name,
      {
        states: thin(INNER.includes(name) ? states.filter((s) => s[0] < INNER_END) : states, false),
        orbit: orbit.filter((_, i) => i % 3 === 0),
      },
    ]),
  ),
}
await writeFile(file('journey-light'), toJson(light))
const count = (d) => [d.voyager1, d.voyager2, ...d.passes, ...Object.values(d.planets)].reduce((n, t) => n + t.states.length, 0)
console.log(`Kept ${count(light)} of ${count(full)} states.`)
