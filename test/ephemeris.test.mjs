// Compares the site's own calculation with distances Horizons gave for odd
// moments between the saved states.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { transformWithOxc } from 'vite'

const source = new URL('../src/ephemeris.ts', import.meta.url)
const { code } = await transformWithOxc(await readFile(source, 'utf8'), source.pathname)
const { describe, lightDayCrossing } = await import(`data:text/javascript,${encodeURIComponent(code)}`)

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
