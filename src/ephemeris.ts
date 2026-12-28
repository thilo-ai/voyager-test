export type Vec = [number, number, number]

export interface Series {
  /** Unix time of the first state, seconds. */
  start: number
  /** Seconds between states. */
  step: number
  /** x, y, z in km and vx, vy, vz in km/s, relative to the Sun. */
  states: number[][]
}

export interface Constants {
  kmPerAu: number
  lightKmPerSecond: number
}

const DAY = 86400
const length = ([x, y, z]: Vec) => Math.hypot(x, y, z)
const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

export const seriesEnd = (s: Series) => s.start + (s.states.length - 1) * s.step

/** Position and velocity at time `t`: cubic Hermite between the two nearest saved states. */
export function stateAt(s: Series, t: number): { r: Vec; v: Vec } {
  const at = (t - s.start) / s.step
  const i = Math.min(Math.max(Math.floor(at), 0), s.states.length - 2)
  const u = at - i
  const a = s.states[i]
  const b = s.states[i + 1]
  const h = s.step
  const r = [0, 0, 0] as Vec
  const v = [0, 0, 0] as Vec
  for (let k = 0; k < 3; k++) {
    const p0 = a[k]
    const p1 = b[k]
    const m0 = a[k + 3] * h
    const m1 = b[k + 3] * h
    const c2 = 3 * (p1 - p0) - 2 * m0 - m1
    const c3 = 2 * (p0 - p1) + m0 + m1
    r[k] = p0 + u * (m0 + u * (c2 + u * c3))
    v[k] = (m0 + u * (2 * c2 + 3 * u * c3)) / h
  }
  return { r, v }
}

export function rangeAt(craft: Series, earth: Series, t: number) {
  const c = stateAt(craft, t)
  const e = stateAt(earth, t)
  const d = minus(c.r, e.r)
  const km = length(d)
  return { km, rate: dot(d, minus(c.v, e.v)) / km }
}

export function describe(craft: Series, earth: Series, t: number, k: Constants) {
  const { r, v } = stateAt(craft, t)
  const range = rangeAt(craft, earth, t)
  return {
    fromEarthKm: range.km,
    /** km/s; positive while the distance to Earth grows. */
    fromEarthRate: range.rate,
    lightSeconds: range.km / k.lightKmPerSecond,
    fromSunKm: length(r),
    speed: length(v),
    /** Distance along, and height above, the plane of the planets. */
    alongKm: Math.hypot(r[0], r[1]),
    aboveKm: r[2],
  }
}

/** When a radio signal sent at `t` arrives, allowing for the motion of the target meanwhile. */
export function arrival(from: Series, to: Series, t: number, k: Constants) {
  const origin = stateAt(from, t).r
  let travel = 0
  for (let i = 0; i < 6; i++) travel = length(minus(stateAt(to, t + travel).r, origin)) / k.lightKmPerSecond
  return t + travel
}

/** When a signal sent at `t` toward `to` is `radius` km from the Sun, for a radius larger than the sender's. */
export function passing(from: Series, to: Series, t: number, radius: number, k: Constants) {
  const origin = stateAt(from, t).r
  const path = minus(stateAt(to, arrival(from, to, t, k)).r, origin)
  const along = dot(origin, path) / length(path)
  return t + (Math.sqrt(along * along + radius * radius - dot(origin, origin)) - along) / k.lightKmPerSecond
}

/** The last time before `t` that the craft passed one light-day from Earth, if the data shows one. */
export function lightDayCrossing(craft: Series, earth: Series, t: number, k: Constants) {
  const limit = DAY * k.lightKmPerSecond
  const beyond = (x: number) => rangeAt(craft, earth, x).km >= limit
  if (!beyond(t)) return null
  for (let day = t; day - DAY >= earth.start; day -= DAY) {
    if (!beyond(day - DAY)) return day
  }
  return null
}
