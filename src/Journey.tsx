import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import voyager1Jupiter from './assets/flybys/voyager1-jupiter.webp'
import voyager1Saturn from './assets/flybys/voyager1-saturn.webp'
import voyager2Jupiter from './assets/flybys/voyager2-jupiter.webp'
import voyager2Neptune from './assets/flybys/voyager2-neptune.webp'
import voyager2Saturn from './assets/flybys/voyager2-saturn.webp'
import voyager2Uranus from './assets/flybys/voyager2-uranus.webp'
import flybys from './data/flybys.json'
import { flatView } from './flat'
import { FlatMap } from './FlatMap'
import { flights, type Flights, type Readout } from './journey'
import { Digits } from './Live'

const POLICY = 'https://www.jpl.nasa.gov/jpl-image-use-policy'

interface Photo {
  src: string
  width: number
  height: number
  alt: string
  caption: string
  credit: string
  /** Number in NASA's Photojournal, where the original and its full caption are. */
  id: string
}

// In the order of flybys.json, which is the order they happened.
const STORIES: { photo: Photo; text: string }[] = [
  {
    photo: {
      src: voyager1Jupiter,
      width: 895,
      height: 848,
      alt: 'Jupiter’s Great Red Spot among orange and white swirling clouds',
      caption: 'The Great Red Spot, taken by Voyager 1 on 25 February 1979 from 9.2 million km.',
      credit: 'NASA/JPL',
      id: 'PIA00014',
    },
    text: 'Days later its pictures showed a volcano erupting on the moon Io, the first seen anywhere beyond Earth.',
  },
  {
    photo: {
      src: voyager2Jupiter,
      width: 704,
      height: 680,
      alt: 'Part of Europa, a pale moon covered in long brown cracks',
      caption: 'The moon Europa, taken by Voyager 2 on 9 July 1979, the day of the flyby.',
      credit: 'NASA/JPL',
      id: 'PIA00459',
    },
    text: 'Voyager 2 kept farther from Jupiter but came closer to Europa, and saw a shell of ice crossed by cracks.',
  },
  {
    photo: {
      src: voyager1Saturn,
      width: 800,
      height: 550,
      alt: 'Saturn as a crescent, with its shadow falling across the rings',
      caption:
        'Looking back at Saturn, taken by Voyager 1 on 16 November 1980 from 5.3 million km. It is never seen as a crescent from Earth.',
      credit: 'NASA/JPL/USGS',
      id: 'PIA00335',
    },
    text: 'Its route was chosen to pass close to the moon Titan. That bent its path up, away from the other planets, so Saturn was its last.',
  },
  {
    photo: {
      src: voyager2Saturn,
      width: 1000,
      height: 1000,
      alt: 'Enceladus, a bright icy moon, cratered on one side and smooth on the other',
      caption: 'The icy moon Enceladus, only 500 km across, taken by Voyager 2 during the 1981 flyby.',
      credit: 'NASA/JPL/USGS',
      id: 'PIA00347',
    },
    text: 'Saturn’s gravity turned Voyager 2 toward Uranus, more than four years away.',
  },
  {
    photo: {
      src: voyager2Uranus,
      width: 794,
      height: 960,
      alt: 'Uranus as a thin, pale blue-green crescent',
      caption: 'A last look at Uranus, taken by Voyager 2 on 25 January 1986 from 1 million km, on its way to Neptune.',
      credit: 'NASA/JPL',
      id: 'PIA00143',
    },
    text: 'No other spacecraft has been to Uranus.',
  },
  {
    photo: {
      src: voyager2Neptune,
      width: 1000,
      height: 999,
      alt: 'Neptune, deep blue, with the Great Dark Spot and thin white clouds',
      caption: 'Neptune and its Great Dark Spot, taken by Voyager 2 less than five days before the flyby, from 7 million km.',
      credit: 'NASA/JPL',
      id: 'PIA01492',
    },
    text: 'It skimmed over the north, and Neptune’s gravity threw it down, below the plane of the planets. No other spacecraft has been here either.',
  },
]

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const one = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const day = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' })
const hour = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })
const far = (km: number) =>
  km < 2e7 ? `${whole.format(km)} km` : km < 1e9 ? `${whole.format(km / 1e6)} million km` : `${one.format(km / 1e9)} billion km`

const craftOf = (f: (typeof flybys)[number]) => (f.craft === 'voyager1' ? 'one' : 'two')
const nameOf = (f: (typeof flybys)[number]) => (f.craft === 'voyager1' ? 'Voyager 1' : 'Voyager 2')
const planetOf = (f: (typeof flybys)[number]) => f.planet[0].toUpperCase() + f.planet.slice(1)

interface Step {
  id: string
  link: string
  craft?: string
  body: ReactNode
}

const STEPS: Step[] = [
  {
    id: 'journey',
    link: 'Launch',
    body: (
      <>
        <h2>The journey of both Voyagers</h2>
        <p>
          Voyager 2 left Earth first, on 20 August 1977. Voyager 1 followed on 5 September, on a faster route, and was
          ahead before the year was out.
        </p>
        <p>Scroll to move through time, from the launches to today.</p>
      </>
    ),
  },
  ...flybys.map((f, i) => {
    const { photo, text } = STORIES[i]
    return {
      id: `${f.craft}-${f.planet}`,
      link: planetOf(f),
      craft: craftOf(f),
      body: (
        <>
          <figure>
            <img src={photo.src} width={photo.width} height={photo.height} alt={photo.alt} loading="lazy" />
            <figcaption>
              {photo.caption}
              <small>
                Photo: {photo.credit},{' '}
                <a href={`https://photojournal.jpl.nasa.gov/catalog/${photo.id}`}>{photo.id}</a>. Free to use with
                credit under the <a href={POLICY}>JPL Image Use Policy</a>.
              </small>
            </figcaption>
          </figure>
          <h3 className={craftOf(f)}>
            {nameOf(f)} at {planetOf(f)}
          </h3>
          <p>
            Closest on {day.format(f.time * 1000)} at {hour.format(f.time * 1000)} UT, {whole.format(f.km)} km from the
            planet’s centre.
          </p>
          <p>{text}</p>
        </>
      ),
    }
  }),
  {
    id: 'interstellar',
    link: 'Interstellar space',
    body: (
      <>
        <h3>Out of the Sun’s bubble</h3>
        <p>
          The Sun blows a bubble of thin, hot gas around all the planets. Voyager 1 crossed its edge on 25 August 2012 and
          became the first spacecraft in the space between the stars.
        </p>
        <p>Voyager 2 crossed on 5 November 2018, on the other side of the planets’ plane.</p>
      </>
    ),
  },
  {
    id: 'today',
    link: 'Today',
    body: (
      <>
        <h3>Today</h3>
        <p>
          Both are still flying outward, and nothing will bring them back. Voyager 1 is farther from us than anything else
          people have made.
        </p>
      </>
    ),
  },
]

type SceneHandle = ReturnType<typeof import('./scene').createScene>

const PHONE = '(max-width: 860px), (max-height: 500px) and (pointer: coarse)'
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const watchCalm = (changed: () => void) => {
  calm.addEventListener('change', changed)
  return () => calm.removeEventListener('change', changed)
}

const hasWebGL = () => {
  const gl = document.createElement('canvas').getContext('webgl2')
  // Browsers allow only a few of these at a time, so give it straight back.
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return !!gl
}

export function Journey() {
  const section = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const [moving, setMoving] = useState<Readout>()
  const [step, setStep] = useState(0)
  const [no3D, setNo3D] = useState(false)
  const [paths, setPaths] = useState<Flights>()
  const still = useSyncExternalStore(watchCalm, () => calm.matches)
  const flat = still || no3D

  const map = useMemo(
    () => (flat && paths ? flatView(paths, flybys, step, Date.now() / 1000) : undefined),
    [flat, paths, step],
  )
  const readout = flat ? map?.readout : moving

  // The steps are shorter with the flat map; stay on the same one when it takes over.
  const wasFlat = useRef(flat)
  useLayoutEffect(() => {
    if (wasFlat.current !== flat && step > 0) document.getElementById(STEPS[step].id)!.scrollIntoView()
    wasFlat.current = flat
  }, [flat])

  useEffect(() => {
    const root = section.current!
    const steps = [...root.querySelectorAll<HTMLElement>('.step')]
    let scene: SceneHandle | undefined
    let gone = false
    let asked = false
    let request = 0
    let shown: number | undefined

    /** Which step the middle of the window is in, and how far through it: 2.5 is half-way through the third. */
    const position = () => {
      const middle = innerHeight / 2
      const i = steps.filter((s) => s.getBoundingClientRect().top <= middle).length - 1
      if (i < 0) return 0
      const box = steps[i].getBoundingClientRect()
      return i + Math.min((middle - box.top) / box.height, 1)
    }

    const update = () => {
      request = 0
      const target = position()
      setStep(Math.min(Math.floor(target), steps.length - 1))
      if (!scene) return
      // Glide over the jumps of a mouse wheel, but not across half the journey.
      const from = shown ?? target
      const gap = Math.abs(target - from)
      const next = gap < 1.2 && gap > 0.0004 ? from + (target - from) * 0.16 : target
      shown = next
      setMoving(scene.draw(next))
      if (next !== target) ask()
    }
    const ask = () => {
      if (!request) request = requestAnimationFrame(update)
    }

    const load = async () => {
      asked = true
      if (flat) {
        const light = await import('./data/journey-light.json')
        if (!gone) setPaths(flights(light.default))
        return
      }
      const give = () => !gone && setNo3D(true)
      if (!hasWebGL()) return give()
      try {
        const phone = matchMedia(PHONE).matches
        const [{ createScene }, data] = await Promise.all([
          import('./scene'),
          phone ? import('./data/journey-light.json') : import('./data/journey.json'),
        ])
        if (gone) return
        scene = createScene(stage.current!, frame.current!, data.default, phone, give)
        ask()
      } catch (error) {
        console.error(error)
        give()
      }
    }

    // The paths, and three.js if it is used, are only fetched when the journey is near.
    let near = false
    const watch = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting
        if (near && !asked) load()
        if (near) ask()
      },
      { rootMargin: '100% 0px' },
    )
    watch.observe(root)
    const size = new ResizeObserver(() => {
      scene?.resize()
      ask()
    })
    size.observe(stage.current!)
    const scrolled = () => near && ask()
    addEventListener('scroll', scrolled, { passive: true })

    return () => {
      gone = true
      cancelAnimationFrame(request)
      removeEventListener('scroll', scrolled)
      watch.disconnect()
      size.disconnect()
      scene?.dispose()
    }
  }, [flat])

  return (
    <section className={flat ? 'journey flat' : 'journey'} ref={section} aria-label="The journey of both Voyagers">
      <div className="stage" ref={stage}>
        <div className="frame" ref={frame}>
          {map && <FlatMap view={map} />}
        </div>
        {readout && (
          <div className="clock" aria-hidden="true">
            <p className="date">
              {day.format(readout.time * 1000)}
              {readout.near && <span>{hour.format(readout.time * 1000)} UT</span>}
            </p>
            {readout.crafts.map((c, i) => (
              <p key={i} className={i ? 'two' : 'one'}>
                Voyager {i + 1}{' '}
                <span>
                  {c.from ? (
                    <>
                      <Digits>{far(c.km)}</Digits> from {c.from}
                    </>
                  ) : (
                    'still on Earth'
                  )}
                </span>
              </p>
            ))}
            {map && <p className="seen">Seen from {map.side ? 'the side' : 'above'}</p>}
          </div>
        )}
        <nav aria-label="Steps of the journey">
          {STEPS.map((s, i) => (
            <a key={s.id} href={`#${s.id}`} className={s.craft} aria-current={i === step ? 'step' : undefined}>
              {s.craft && <span className="sr">Voyager {s.craft === 'one' ? 1 : 2} at </span>}
              {s.link}
            </a>
          ))}
        </nav>
      </div>
      <div className="steps">
        {STEPS.map((s) => (
          <article key={s.id} className={s.craft ? 'step flyby' : 'step'}>
            <span id={s.id} className="anchor" />
            <div className="pin">
              <div className="card">{s.body}</div>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
