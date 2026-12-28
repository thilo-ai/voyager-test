// The journey without 3D: one still map for each step, from above while the
// planets matter and from the side once the two flights leave their plane.
import { indexAt, reading, stateAt, type Craft, type Flights, type Flyby, type Readout, type Vec } from './journey'

type Point = [number, number]
export interface FlatView {
  readout: Readout
  side: boolean
  /** Everything below is in hundredths of half the map's width, from its middle, y downward. */
  sun: Point
  orbits: { name: string; points: Point[] }[]
  planets: { name: string; at: Point }[]
  crafts: { path: Point[]; at: Point }[]
}

const CRAFT: Craft[] = ['voyager1', 'voyager2']

export function flatView(data: Flights, flybys: Flyby[], step: number, now: number): FlatView {
  const flyby = flybys[step - 1] as Flyby | undefined
  const side = step > flybys.length
  const time = flyby
    ? flyby.time
    : step === 0
      ? Date.UTC(1977, 11, 31) / 1000
      : step === flybys.length + 1
        ? Date.UTC(2018, 10, 5) / 1000
        : now

  const here = CRAFT.map((c) => stateAt(data[c], time).r)
  // From the side, look across the direction both flights took.
  const way = Math.atan2(here[0][1] + here[1][1], here[0][0] + here[1][0])
  const flat = ([x, y, z]: Vec): Point => (side ? [x * Math.cos(way) + y * Math.sin(way), z] : [x, y])

  const spots = here.map(flat)
  const planet = flyby && { name: flyby.planet, r: stateAt(data.planets[flyby.planet], time).r }
  let middle: Point = [0, 0]
  let half = Math.max(...[...spots, ...(planet ? [flat(planet.r)] : [])].map(([x, y]) => Math.hypot(x, y)))
  if (side) {
    const [xs, ys] = [0, 1].map((k) => [0, ...spots.map((p) => p[k])])
    middle = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]
    half = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2
  }
  half *= 1.12
  const put = (r: Vec): Point => {
    const [x, y] = flat(r)
    return [((x - middle[0]) / half) * 100, (-(y - middle[1]) / half) * 100]
  }

  const worlds = Object.entries(data.planets)
  const reach = ([name]: [string, unknown]) => Math.hypot(...data.planets[name].orbit[0]) / half
  return {
    readout: {
      time,
      near: !!flyby,
      crafts: CRAFT.map((c, i) => (flyby?.craft === c ? reading(here[i], time, planet, flyby) : reading(here[i], time))),
    },
    side,
    sun: put([0, 0, 0]),
    orbits: worlds
      .filter((w) => reach(w) > 0.08 && reach(w) < 1.1)
      .map(([name, { orbit }]) => ({ name, points: orbit.map((p) => put(p as Vec)) })),
    // Only planets far enough from the Sun on the map to be labelled apart from it.
    planets: side
      ? []
      : worlds
          .filter((w) => reach(w) > 0.3 && reach(w) < 1)
          .map(([name, track]) => ({ name, at: put(stateAt(track, time).r) })),
    crafts: CRAFT.map((c, i) => {
      const { states } = data[c]
      const path = states.slice(0, indexAt(data[c], time) + 1).map((s) => put(s.slice(1, 4) as Vec))
      return { path: [...path, put(here[i])], at: put(here[i]) }
    }),
  }
}

/** A dot of radius `r`, and the size of the name that belongs to it; all in pixels. */
export interface Spot {
  x: number
  y: number
  r: number
  w: number
  h: number
}
export type Box = [left: number, top: number, right: number, bottom: number]
export interface Place {
  box: Box
  /** From the dot to the name, when the name could not stay beside it. */
  line?: [Point, Point]
}

const ROOM = 6
const meet = (a: Box, b: Box, room = 0) =>
  a[0] < b[2] + room && b[0] < a[2] + room && a[1] < b[3] + room && b[1] < a[3] + room

/** Whether the line from `a` to `b` touches the box. */
function through([a, b]: [Point, Point], box: Box) {
  let [from, to] = [0, 1]
  for (const k of [0, 1]) {
    const way = b[k] - a[k]
    const [p, q] = [box[k] - a[k], box[k + 2] - a[k]]
    if (way === 0) {
      if (p > 0 || q < 0) return false
      continue
    }
    from = Math.max(from, Math.min(p / way, q / way))
    to = Math.min(to, Math.max(p / way, q / way))
  }
  return from <= to
}

function cross([a, b]: [Point, Point], [c, d]: [Point, Point]) {
  const side = (p: Point, q: Point, r: Point) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0
}

const clash = (a: Place, b: Place) =>
  meet(a.box, b.box, ROOM) ||
  (!!a.line && through(a.line, b.box)) ||
  (!!b.line && through(b.line, a.box)) ||
  (!!a.line && !!b.line && cross(a.line, b.line))

/**
 * Finds every name a place of its own inside `bounds`: beside its dot if it can be, else
 * farther out with a line to it. Names keep off all dots and, where possible, off the tracks
 * and the `taken` boxes, where other text is.
 */
export function arrange(spots: Spot[], tracks: Point[][], bounds: Box, taken: Box[] = []): Place[] {
  const dots = spots.map(({ x, y, r }): Box => [x - r, y - r, x + r, y + r])
  const choices = spots.map(({ x, y, r, w, h }) => {
    const found: { place: Place; cost: number }[] = []
    for (const out of [0, 12, 24, 38, 54, 72, 92, 116]) {
      for (let k = 0; k < 16; k++) {
        const [c, s] = [Math.cos((k * Math.PI) / 8), Math.sin((k * Math.PI) / 8)]
        const middle = [x + c * (r + 5 + out + w / 2), y + s * (r + 5 + out + h / 2)]
        const box: Box = [middle[0] - w / 2, middle[1] - h / 2, middle[0] + w / 2, middle[1] + h / 2]
        if (box[0] < bounds[0] || box[1] < bounds[1] || box[2] > bounds[2] || box[3] > bounds[3]) continue
        if (dots.some((d) => meet(d, box, 2))) continue
        const end: Point = [Math.min(Math.max(x, box[0]), box[2]), Math.min(Math.max(y, box[1]), box[3])]
        const covered = tracks.filter((t) => t.some((p, i) => i > 0 && through([t[i - 1], p], box))).length
        found.push({
          place: { box, line: out ? [[x, y], end] : undefined },
          cost: out + (out ? 10 : 0) + 2 * (1 - c) + 14 * covered + (taken.some((t) => meet(t, box, ROOM)) ? 300 : 0),
        })
      }
    }
    return found.sort((a, b) => a.cost - b.cost)
  })

  // Place them one after another, then let each move again now that the others are there.
  // Who goes first matters, so try everyone.
  let best: Place[] = []
  let least = Infinity
  for (let first = 0; first < spots.length; first++) {
    const chosen: ((typeof choices)[number][number] | undefined)[] = spots.map(() => undefined)
    for (let turn = 0; turn < 4 * spots.length; turn++) {
      const i = (first + turn) % spots.length
      const others = chosen.filter((o, j) => o && j !== i)
      const clashes = (c: (typeof choices)[number][number]) => others.filter((o) => clash(c.place, o!.place)).length
      chosen[i] =
        choices[i].find((c) => !clashes(c)) ??
        choices[i].reduce<(typeof chosen)[number]>((a, b) => (a && clashes(a) <= clashes(b) ? a : b), undefined)
    }
    const places = chosen.map((c, i) => c?.place ?? { box: [spots[i].x, spots[i].y, spots[i].x, spots[i].y] as Box })
    let cost = chosen.reduce((sum, c) => sum + (c?.cost ?? 1000), 0)
    places.forEach((a, i) => places.slice(i + 1).forEach((b) => (cost += clash(a, b) ? 1000 : 0)))
    if (cost < least) [best, least] = [places, cost]
  }
  return best
}
