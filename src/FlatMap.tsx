import type { FlatView } from './flat'
import { nameOf } from './journey'

const line = (points: [number, number][]) => points.map((p) => p.map((n) => n.toFixed(2)).join()).join(' ')
const at = ([x, y]: [number, number]) => ({ left: `${50 + x / 2}%`, top: `${50 + y / 2}%` })

export function FlatMap({ view }: { view: FlatView }) {
  return (
    <div className="flatmap" aria-hidden="true">
      <svg viewBox="-100 -100 200 200">
        {view.orbits.map((o) => (
          <polyline key={o.name} className="orbit" points={line(o.points)} />
        ))}
        {view.crafts.map((c, i) => (
          <polyline key={i} className={`track ${i ? 'two' : 'one'}`} points={line(c.path)} />
        ))}
      </svg>
      <div className="labels">
        <span className="star" style={at(view.sun)}>
          Sun
        </span>
        {view.planets.map((p) => (
          <span key={p.name} className="world dot" style={at(p.at)}>
            {nameOf(p.name)}
          </span>
        ))}
        {view.crafts.map((c, i) => (
          <span key={i} className={`craft ${i ? 'two' : 'one'}`} style={at(c.at)}>
            Voyager {i + 1}
          </span>
        ))}
      </div>
    </div>
  )
}
