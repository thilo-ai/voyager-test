import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { arrange, type Box, type FlatView, type Place } from './flat'
import { nameOf } from './journey'

type Point = [number, number]
const line = (points: Point[]) => points.map((p) => p.map((n) => n.toFixed(2)).join()).join(' ')

export function FlatMap({ view }: { view: FlatView }) {
  const map = useRef<HTMLDivElement>(null)
  const [places, setPlaces] = useState<{ of: FlatView; at: Place[] }>()

  const spots = useMemo(
    () => [
      { name: 'Sun', kind: 'star', at: view.sun, r: 5 },
      ...view.planets.map((p) => ({ name: nameOf(p.name), kind: 'world', at: p.at, r: 3 })),
      ...view.crafts.map((c, i) => ({ name: `Voyager ${i + 1}`, kind: `craft ${i ? 'two' : 'one'}`, at: c.at, r: 4 })),
    ],
    [view],
  )

  // The names are measured first, and again when the font arrives or the window changes.
  useLayoutEffect(() => {
    const el = map.current!
    const frame = el.parentElement!
    const names = [...el.querySelectorAll<HTMLElement>('.name')]
    const clock = [...frame.parentElement!.querySelectorAll('.clock p')]
    const place = () => {
      const size = el.clientWidth
      const px = ([x, y]: Point): Point => [(0.5 + x / 200) * size, (0.5 + y / 200) * size]
      const [left, top] = [-el.offsetLeft, -el.offsetTop]
      const home = el.getBoundingClientRect()
      const taken = clock.map((p): Box => {
        const text = document.createRange()
        text.selectNodeContents(p)
        const r = text.getBoundingClientRect()
        return [r.left - home.left, r.top - home.top, r.right - home.left, r.bottom - home.top]
      })
      const at = arrange(
        spots.map((s, i) => {
          const [x, y] = px(s.at)
          return { x, y, r: s.r, w: names[i].offsetWidth, h: names[i].offsetHeight }
        }),
        view.crafts.map((c) => c.path.map(px)),
        [left, top, left + frame.clientWidth, top + frame.clientHeight],
        taken,
      )
      setPlaces({ of: view, at })
    }
    place()
    const watch = new ResizeObserver(place)
    for (const each of [frame, ...clock, ...names]) watch.observe(each)
    return () => watch.disconnect()
  }, [view, spots])

  const placed = places?.of === view ? places.at : undefined
  return (
    <div className="flatmap" ref={map} aria-hidden="true">
      <svg viewBox="-100 -100 200 200">
        {view.orbits.map((o) => (
          <polyline key={o.name} className="orbit" points={line(o.points)} />
        ))}
        {view.crafts.map((c, i) => (
          <polyline key={i} className={`track ${i ? 'two' : 'one'}`} points={line(c.path)} />
        ))}
      </svg>
      <svg className="leaders">
        {placed?.map(({ line: l }, i) => {
          if (!l) return null
          const [[x1, y1], [x2, y2]] = l
          return <line key={spots[i].name} className={spots[i].kind} x1={x1} y1={y1} x2={x2} y2={y2} />
        })}
      </svg>
      {spots.map((s) => (
        <i key={s.name} className={s.kind} style={{ left: `${50 + s.at[0] / 2}%`, top: `${50 + s.at[1] / 2}%` }} />
      ))}
      {spots.map((s, i) => {
        const box = placed?.[i].box
        return (
          <span
            key={s.name}
            className={`name ${s.kind}`}
            style={box ? { transform: `translate(${box[0].toFixed(1)}px, ${box[1].toFixed(1)}px)` } : { visibility: 'hidden' }}
          >
            {s.name}
          </span>
        )
      })}
    </div>
  )
}
