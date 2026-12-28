// Checks the journey's positions against Horizons, and that the camera keeps
// what matters in the picture at every point of the scroll.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'

const load = async (name) =>
  (await runnerImport(fileURLToPath(new URL(`../src/${name}.ts`, import.meta.url)))).module
const { AU, BODIES, FOV, flights, length, minus, plan, stateAt, viewAt } = await load('journey')
const { flatView } = await load('flat')
const read = async (name) => JSON.parse(await readFile(new URL(`../src/data/${name}.json`, import.meta.url)))
const saved = await read('journey')
const data = flights(saved)
const light = flights(await read('journey-light'))
const flybys = await read('flybys')
const live = await read('horizons')

const now = Date.UTC(2026, 11, 28) / 1000
const shots = plan(data, flybys, now)
const half = Math.tan((FOV * Math.PI) / 360)

for (const c of saved.checks) {
  test(`${c.craft} from the ${c.from} at ${new Date(c.time * 1000).toISOString()}`, () => {
    const here = stateAt(data[c.craft], c.time).r
    const off = length(minus(c.from === 'sun' ? here : minus(here, stateAt(data.planets[c.from], c.time).r), c.km))
    // Kilometres matter beside a planet. Between them the states are days or a
    // year apart, and one part in 100,000 is far less than a pixel.
    const limit = c.from === 'sun' ? length(c.km) / 1e5 : 5
    assert.ok(off < limit, `off by ${off} km`)
  })
}

for (const [i, f] of flybys.entries()) {
  test(`${f.craft} passes ${f.planet}`, () => {
    const gap = (t) => length(minus(stateAt(data[f.craft], t).r, stateAt(data.planets[f.planet], t).r))
    assert.ok(Math.abs(gap(f.time) - f.km) < 5, `${gap(f.time)} km, Horizons says ${f.km}`)
    assert.ok(f.km > BODIES[f.planet].radius)

    // Half-way through the step it is the closest approach, seen whole.
    const view = viewAt(shots, i + 1.5)
    assert.ok(Math.abs(view.t - f.time) < 60)
    for (let u = i + 1.4; u <= i + 1.6; u += 0.02) {
      const { t, focus, distance } = viewAt(shots, u)
      assert.ok(length(minus(stateAt(data[f.craft], t).r, focus)) < distance * half * 1.05, `out of view at ${u}`)
    }
  })
}

test('time only runs forward, from launch to now, and the camera moves without jumps', () => {
  let before = viewAt(shots, 0)
  assert.equal(before.t, data.voyager2.states[0][0])
  for (let u = 0; u <= flybys.length + 3; u += 0.001) {
    const view = viewAt(shots, u)
    assert.ok(view.t >= before.t, `time runs back at ${u}`)
    assert.ok(length(minus(view.focus, before.focus)) < 0.06 * view.distance, `jump at ${u}`)
    assert.ok(Math.abs(Math.log(view.distance / before.distance)) < 0.06, `zoom jump at ${u}`)
    before = view
  }
  assert.equal(before.t, now)
})

test('the journey ends where the live counters say the spacecraft are', () => {
  for (const craft of ['voyager1', 'voyager2']) {
    const s = live[craft]
    const at = s.start + 8 * s.step
    assert.ok(length(minus(stateAt(data[craft], at).r, s.states[8])) < 0.0001 * AU)
  }
})

test('the thinned data for phones and the flat map stays close to the full data', () => {
  for (const [i, f] of flybys.entries()) {
    const gap = length(minus(stateAt(light[f.craft], f.time).r, stateAt(light.planets[f.planet], f.time).r))
    assert.ok(Math.abs(gap / f.km - 1) < 0.001, `${f.craft} at ${f.planet}: ${gap} km, not ${f.km}`)
    // The path beside the planet, against the size of the picture there.
    const { distance } = viewAt(shots, i + 1.5)
    for (let t = f.time - 86400; t < f.time + 86400; t += 600) {
      const away = (d) => minus(stateAt(d[f.craft], t).r, stateAt(d.planets[f.planet], t).r)
      const off = length(minus(away(light), away(data)))
      assert.ok(off < distance / 1000, `${f.craft} at ${f.planet}: off by ${off} km`)
    }
  }
  for (const craft of ['voyager1', 'voyager2']) {
    for (let t = data[craft].states[0][0]; t < now; t += 5.3 * 86400) {
      const r = stateAt(data[craft], t).r
      const off = length(minus(stateAt(light[craft], t).r, r))
      assert.ok(off < length(r) / 2000, `${craft} off by ${off} km at ${new Date(t * 1000).toISOString()}`)
    }
  }
})

test('the flat map keeps both spacecraft in the picture at every step', () => {
  for (let step = 0; step < flybys.length + 3; step++) {
    const view = flatView(light, flybys, step, now)
    for (const { at } of view.crafts) assert.ok(at.every((n) => Math.abs(n) <= 90), `step ${step}: ${at}`)
    const f = flybys[step - 1]
    if (f) {
      const planet = view.planets.find((p) => p.name === f.planet)
      const craft = view.crafts[f.craft === 'voyager1' ? 0 : 1]
      assert.ok(Math.hypot(planet.at[0] - craft.at[0], planet.at[1] - craft.at[1]) < 0.1)
    }
  }
  const [up, down] = flatView(light, flybys, flybys.length + 2, now).crafts
  assert.ok(up.at[1] < 0 && down.at[1] > 0)
})
