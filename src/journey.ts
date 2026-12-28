// Where everything is at a given moment, and where the camera stands at a given
// point of the scroll. No drawing here, so `npm test` can check all of it.
export type Vec = [number, number, number]

export interface Track {
  /** Unix time, x, y, z in km and vx, vy, vz in km/s, relative to the Sun; unevenly spaced. */
  states: number[][]
}
export type Craft = 'voyager1' | 'voyager2'
export interface Flyby {
  craft: string
  planet: string
  /** Closest approach: Unix time, and km from the planet's centre. */
  time: number
  km: number
}
export interface Journey {
  voyager1: Track
  voyager2: Track
  /** The weeks around each flyby, relative to the planet instead of the Sun. */
  passes: (Track & { craft: string; planet: string })[]
  planets: Record<string, Planet>
}
export interface Planet extends Track {
  /** Points along one whole orbit, km from the Sun. */
  orbit: number[][]
}
/** The same with each spacecraft's path made whole by `join`. */
export type Flights = Pick<Journey, Craft | 'planets'>

export interface Readout {
  time: number
  /** Close to a planet, where the hour matters. */
  near: boolean
  crafts: { km: number; from: string }[]
}

export const AU = 149597870.7
const YEAR = 365.25 * 86400
const RAD = Math.PI / 180
/** Half the height the camera sees, at distance 1. */
export const FOV = 40
const HALF = Math.tan((FOV / 2) * RAD)

/** Equatorial and polar radius in km, and the direction of the north pole (IAU, right ascension and declination). */
export const BODIES: Record<string, { radius: number; polar: number; pole: [number, number] }> = {
  mercury: { radius: 2440, polar: 2438, pole: [281.01, 61.41] },
  venus: { radius: 6052, polar: 6052, pole: [272.76, 67.16] },
  earth: { radius: 6378, polar: 6357, pole: [0, 90] },
  mars: { radius: 3396, polar: 3376, pole: [317.68, 52.89] },
  jupiter: { radius: 71492, polar: 66854, pole: [268.06, 64.5] },
  saturn: { radius: 60268, polar: 54364, pole: [40.59, 83.54] },
  uranus: { radius: 25559, polar: 24973, pole: [257.31, -15.18] },
  neptune: { radius: 24764, polar: 24341, pole: [299.36, 43.46] },
}

export const length = ([x, y, z]: Vec) => Math.hypot(x, y, z)
export const mix = (a: Vec, b: Vec, k: number): Vec => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
]
export const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const unit = (a: Vec): Vec => mix([0, 0, 0], a, 1 / length(a))
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]

/** Index of the last saved state at or before `t`. */
export function indexAt({ states }: Track, t: number) {
  let lo = 0
  let hi = states.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (states[mid][0] <= t) lo = mid
    else hi = mid - 1
  }
  return lo
}

/** Position and velocity at `t`: cubic Hermite between the two nearest saved states. */
export function stateAt(track: Track, t: number): { r: Vec; v: Vec } {
  const i = Math.min(indexAt(track, t), track.states.length - 2)
  const a = track.states[i]
  const b = track.states[i + 1]
  const h = b[0] - a[0]
  const u = Math.min(Math.max((t - a[0]) / h, 0), 1)
  const r: Vec = [0, 0, 0]
  const v: Vec = [0, 0, 0]
  for (let k = 0; k < 3; k++) {
    const p0 = a[k + 1]
    const p1 = b[k + 1]
    const m0 = a[k + 4] * h
    const m1 = b[k + 4] * h
    const c2 = 3 * (p1 - p0) - 2 * m0 - m1
    const c3 = 2 * (p0 - p1) + m0 + m1
    r[k] = p0 + u * (m0 + u * (c2 + u * c3))
    v[k] = (m0 + u * (2 * c2 + 3 * u * c3)) / h
  }
  return { r, v }
}

const DAY = 86400

/**
 * One path per spacecraft. Around a flyby it is the planet's position plus the
 * spacecraft's position as measured from that planet, which is the accurate one;
 * over the outer twenty days that is eased into the path as measured from the Sun.
 */
export function join(data: Journey, craft: Craft): Track {
  const sun = data[craft]
  let { states } = sun
  for (const pass of data.passes.filter((p) => p.craft === craft)) {
    const from = pass.states[0][0]
    const to = pass.states[pass.states.length - 1][0]
    const joined = pass.states.map((s) => {
      const planet = stateAt(data.planets[pass.planet], s[0])
      const seen = stateAt(sun, s[0])
      const k = Math.min((s[0] - from) / (20 * DAY), (to - s[0]) / (20 * DAY), 1)
      const near = [...planet.r, ...planet.v].map((n, i) => n + s[i + 1])
      return [s[0], ...[...seen.r, ...seen.v].map((n, i) => n + (near[i] - n) * k)]
    })
    states = [...states.filter((s) => s[0] < from), ...joined, ...states.filter((s) => s[0] > to)]
  }
  return { states }
}

export const flights = (data: Journey): Flights => ({
  planets: data.planets,
  voyager1: join(data, 'voyager1'),
  voyager2: join(data, 'voyager2'),
})

export const nameOf = (planet: string) => planet[0].toUpperCase() + planet.slice(1)
export const covers = ({ states }: Track, t: number) => t >= states[0][0] && t <= states[states.length - 1][0]

/**
 * What to say about a spacecraft at `r`: how far from the planet it is passing, or else from the Sun.
 * `closest` is that flyby. Horizons gives it to the minute; between the saved states the path can
 * come out a kilometre nearer, so it is never said to be closer than that.
 */
export function reading(r: Vec, t: number, planet?: { name: string; r: Vec }, closest?: Flyby) {
  let km = planet ? length(minus(r, planet.r)) : Infinity
  if (closest) km = Math.abs(t - closest.time) < 60 ? closest.km : Math.max(km, closest.km)
  return planet && km < 2e7 ? { km, from: `${nameOf(planet.name)}’s centre` } : { km: length(r), from: 'the Sun' }
}

/** One planned camera position. Between two of them everything is blended. */
interface Shot {
  /** Place in the scroll: whole numbers are the starts of the steps. */
  u: number
  t: number
  /** What the camera looks at, wherever that is at time `t`, and from how far, in km. */
  focus: (t: number) => Vec
  distance: number
  /** Direction from the focus to the camera, in degrees around and above the plane of the planets. */
  az: number
  el: number
}

export interface View {
  t: number
  focus: Vec
  distance: number
  az: number
  el: number
}

const turn = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180

export function plan(data: Flights, flybys: Flyby[], now: number): Shot[] {
  const craft = (name: string) => data[name as Craft]
  const pos = (track: Track) => (t: number) => stateAt(track, t).r
  const sun = (): Vec => [0, 0, 0]
  const v1 = data.voyager1.states[0][0]
  const v2 = data.voyager2.states[0][0]

  const passes = flybys.map((f, i) => {
    const planet = data.planets[f.planet]
    const p = stateAt(planet, f.time)
    const c = stateAt(craft(f.craft), f.time)
    const r = minus(c.r, p.r)
    const v = minus(c.v, p.v)
    // Look down on the plane the spacecraft flies in, from the side the Sun lights.
    const sunward = unit(mix([0, 0, 0], p.r, -1))
    const n = unit(cross(r, v))
    const side = n[0] * sunward[0] + n[1] * sunward[1] + n[2] * (sunward[2] + 1) < 0 ? -1 : 1
    const dir = unit([0, 1, 2].map((k) => 0.8 * side * n[k] + 0.6 * sunward[k]) as Vec)
    const distance = Math.max(f.km * 4.2, BODIES[f.planet].radius * 9)
    const half = (1.2 * HALF * distance) / length(v)
    const shot = {
      focus: pos(planet),
      distance,
      az: Math.atan2(dir[1], dir[0]) / RAD,
      el: Math.min(Math.max(Math.asin(dir[2]) / RAD, 8), 72),
    }
    return [
      { ...shot, u: i + 1.35, t: f.time - half },
      // Time rests at the closest approach, so that a link to the step stops exactly there.
      { ...shot, u: i + 1.48, t: f.time },
      { ...shot, u: i + 1.52, t: f.time },
      { ...shot, u: i + 1.65, t: f.time + half },
    ]
  })

  // Between two flybys: back off until the Sun, the spacecraft and the next planet's orbit fit.
  const cruise = (u: number, t: number, i: number, before: number): Shot => {
    const next = flybys[i]
    const at = pos(craft(next.craft))
    return {
      u,
      t,
      focus: (time) => mix([0, 0, 0], at(time), 0.5),
      distance: 3.2 * length(stateAt(data.planets[next.planet], next.time).r),
      az: before + turn(before, passes[i][0].az) / 2,
      el: 42,
    }
  }

  // Far out: seen from the side, where one flight climbs and the other dives.
  const both = (t: number) => mix(pos(data.voyager1)(t), pos(data.voyager2)(t), 0.5)
  const end = both(now)
  const outer = (u: number, t: number): Shot => ({
    u,
    t,
    focus: (time) => mix([0, 0, 0], both(time), 0.5),
    distance: 2.2 * length(pos(data.voyager1)(t)),
    az: Math.atan2(end[1], end[0]) / RAD - 90,
    el: 8,
  })

  const start = passes[0][0].az - 60
  const shots: Shot[] = [
    { u: 0.25, t: v2, focus: sun, distance: 3.6 * AU, az: start, el: 50 },
    { u: 0.7, t: v1 + 60 * 86400, focus: sun, distance: 4.4 * AU, az: start + 15, el: 46 },
    cruise(1.02, (v1 + flybys[0].time) / 2, 0, start + 15),
  ]
  passes.forEach((pass, i) => {
    shots.push(...pass)
    if (i + 1 < passes.length) shots.push(cruise(i + 2, (flybys[i].time + flybys[i + 1].time) / 2, i + 1, pass[0].az))
  })
  const last = flybys.length + 1
  shots.push(
    outer(last + 0.05, flybys[last - 2].time + 3 * YEAR),
    outer(last + 0.4, Date.UTC(2012, 7, 25) / 1000),
    outer(last + 0.65, Date.UTC(2018, 10, 5) / 1000),
    outer(last + 1.3, now),
  )
  return shots
}

/**
 * The camera at scroll position `u`. Zooming is even in the logarithm of the
 * distance; time and the point looked at change in step with the distance
 * itself, so days pass slowly near a planet and quickly far from it.
 */
export function viewAt(shots: Shot[], u: number): View {
  let i = 0
  while (i < shots.length - 2 && shots[i + 1].u <= u) i++
  const a = shots[i]
  const b = shots[i + 1]
  const w = Math.min(Math.max((u - a.u) / (b.u - a.u), 0), 1)
  const ratio = b.distance / a.distance
  const e = Math.abs(Math.log(ratio)) > 1 ? w * w * (3 - 2 * w) : w
  const zoom = ratio ** e
  const k = Math.abs(ratio - 1) < 1e-6 ? e : (zoom - 1) / (ratio - 1)
  const t = a.t + (b.t - a.t) * k
  return {
    t,
    focus: mix(a.focus(t), b.focus(t), k),
    distance: a.distance * zoom,
    az: a.az + turn(a.az, b.az) * e,
    el: a.el + (b.el - a.el) * e,
  }
}
