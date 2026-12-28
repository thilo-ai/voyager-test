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
      crafts: CRAFT.map((c, i) => reading(here[i], flyby?.craft === c ? planet : undefined)),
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
