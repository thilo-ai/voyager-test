// Compares the site's own calculation with distances Horizons gave for odd
// moments between the saved states.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { transformWithOxc } from 'vite'

const source = new URL('../src/ephemeris.ts', import.meta.url)
const { code } = await transformWithOxc(await readFile(source, 'utf8'), source.pathname)
const { arrival, describe, lightDayCrossing, passing, stateAt } = await import(`data:text/javascript,${encodeURIComponent(code)}`)

const data = JSON.parse(await readFile(new URL('../src/data/horizons.json', import.meta.url)))

for (const c of data.checks) {
  test(`${c.craft} at ${new Date(c.time * 1000).toISOString()}`, () => {
    const got = describe(data[c.craft], data.earth, c.time, data.constants)
    assert.ok(Math.abs(got.fromEarthKm - c.rangeKm) < 1, `off by ${got.fromEarthKm - c.rangeKm} km`)
    assert.ok(Math.abs(got.lightSeconds - c.lightSeconds) < 1e-4)
    assert.ok(Math.abs(got.fromEarthRate - c.rangeRate) < 1e-4)
  })
}

test('Voyager 1 passed one light-day in November 2026', () => {
  const at = lightDayCrossing(data.voyager1, data.earth, Date.UTC(2026, 11, 28) / 1000, data.constants)
  assert.equal(new Date(at * 1000).toISOString().slice(0, 7), '2026-11')
})

test('a signal to Voyager 1 passes the planets in order, at the speed of light', () => {
  const { voyager1, earth, constants } = data
  const { kmPerAu, lightKmPerSecond } = constants
  // The Earth is on the far side of the Sun from Voyager 1 in one of these and on the near side in the other.
  for (const sent of [Date.UTC(2026, 11, 28) / 1000, Date.UTC(2027, 5, 28) / 1000]) {
    const from = stateAt(earth, sent).r
    const arrives = arrival(earth, voyager1, sent, constants)
    const target = stateAt(voyager1, arrives).r
    const whole = Math.hypot(...target.map((x, i) => x - from[i]))
    assert.ok(Math.abs(whole / lightKmPerSecond - (arrives - sent)) < 1e-3)

    let before = sent
    for (const au of [1.524, 5.203, 9.537, 19.19, 30.07]) {
      const at = passing(earth, voyager1, sent, au * kmPerAu, constants)
      assert.ok(at > before && at < arrives)
      const part = (at - sent) / (arrives - sent)
      const reached = Math.hypot(...target.map((x, i) => from[i] + (x - from[i]) * part))
      assert.ok(Math.abs(reached - au * kmPerAu) < 1000, `off by ${reached - au * kmPerAu} km`)
      before = at
    }
  }
})
