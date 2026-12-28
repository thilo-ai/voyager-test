import { useEffect, useRef, useState } from 'react'
import still from './assets/voyager-still.webp'
import { calm, hasWebGL, PHONE } from './device'
import { Explained, type Explanation } from './Explained'
import type { createViewer, Part } from './viewer'

const RECORD = '/golden-record/'
const MODEL = 'https://science.nasa.gov/3d-resources/voyager-probe-b/'

const PARTS: Explanation<Part>[] = [
  {
    id: 'antenna',
    name: 'Antenna',
    text: (
      <>
        <p>
          A dish 3.7 m across, kept pointed at Earth. Everything the spacecraft measures comes home through it, now
          usually at 160 bits a second.
        </p>
        <p>Commands from Earth arrive through the same dish.</p>
      </>
    ),
  },
  {
    id: 'cameras',
    name: 'Cameras',
    text: (
      <>
        <p>
          Two cameras share this housing on a platform that could turn: a wide-angle one, and a narrow-angle one with a
          1,500 mm lens for detail. The gold mirror beside them belongs to an infrared instrument.
        </p>
        <p>
          They were switched off to save power, on Voyager 2 in late 1989 and on Voyager 1 on 14 February 1990, after its
          last pictures: the planets, seen from beyond Neptune.
        </p>
      </>
    ),
  },
  {
    id: 'power',
    name: 'Power source',
    text: (
      <>
        <p>
          Three generators, end to end, turn the heat of decaying plutonium-238 into electricity. This far out, sunlight
          is too weak for solar panels.
        </p>
        <p>
          They gave about 470 watts at launch and lose about 4 watts every year, so the instruments are being switched off
          one by one.
        </p>
      </>
    ),
  },
  {
    id: 'magnetometer',
    name: 'Magnetometer boom',
    text: (
      <>
        <p>
          A thin fibreglass boom, 13 m long, that unfolded after launch from a can about 60 cm long. It carries two
          magnetometers, one part of the way along and one at the tip.
        </p>
        <p>Out there they measure the magnetic field of space, and less of the spacecraft’s own.</p>
      </>
    ),
  },
  {
    id: 'record',
    name: 'Golden Record',
    text: (
      <>
        <p>
          What you see is the cover. Under it is a gold-plated copper record, 30 cm across, with sounds, music, pictures
          and greetings in 55 languages.
        </p>
        <p>
          The engravings explain how to play it. <a href={RECORD}>Open the Golden Record</a>
        </p>
      </>
    ),
  },
]

type Viewer = Awaited<ReturnType<typeof createViewer>>

export function CraftPage() {
  const stage = useRef<HTMLDivElement>(null)
  const marks = useRef({} as Record<Part, HTMLButtonElement>)
  const viewer = useRef<Viewer>(undefined)
  const [open, setOpen] = useState<Part>()
  const [state, setState] = useState<'loading' | 'ready' | 'flat'>('loading')

  const pick = (part?: Part, arrived?: () => void) => {
    setOpen(part)
    viewer.current?.show(part, arrived)
  }

  /** On the model itself, the record opens its own page once the camera is there. */
  const pickOnModel = (part: Part) => pick(part, part === 'record' ? () => location.assign(RECORD) : undefined)

  useEffect(() => {
    let gone = false
    let made: Viewer | undefined
    const flat = () => !gone && setState('flat')
    const start = async () => {
      if (!hasWebGL()) return flat()
      try {
        const { createViewer } = await import('./viewer')
        if (gone) return
        made = await createViewer({
          stage: stage.current!,
          marks: marks.current,
          light: matchMedia(PHONE).matches,
          still: () => calm.matches,
          picked: pickOnModel,
          lost: flat,
        })
        if (gone) return made.dispose()
        viewer.current = made
        setState('ready')
      } catch (error) {
        console.error(error)
        flat()
      }
    }
    start()
    return () => {
      gone = true
      viewer.current = undefined
      made?.dispose()
    }
  }, [])

  return (
    <main className={`craftpage ${state}`}>
      <div className="model" ref={stage}>
        {state === 'flat' && (
          <img src={still} width="1280" height="720" alt="Voyager: a white dish on a dark body, with a long thin boom" />
        )}
        <div className="marks">
          {PARTS.map((p) => (
            <button
              key={p.id}
              type="button"
              ref={(el) => {
                if (el) marks.current[p.id] = el
              }}
              aria-pressed={open === p.id}
              onClick={() => pickOnModel(p.id)}
            >
              <span>{p.id === 'record' ? 'Open the Golden Record' : p.name}</span>
            </button>
          ))}
        </div>
        {state === 'loading' && <p className="wait">Loading the model…</p>}
        {state === 'ready' && (
          <div className="zoom">
            <button type="button" aria-label="Zoom in" onClick={() => viewer.current?.zoom(0.7)}>
              +
            </button>
            <button type="button" aria-label="Zoom out" onClick={() => viewer.current?.zoom(1 / 0.7)}>
              −
            </button>
            <button type="button" onClick={() => pick()}>
              Whole spacecraft
            </button>
          </div>
        )}
      </div>

      <div className="about">
        <p>
          <a href="/">Where the Voyagers are right now</a>
        </p>
        <h1>The spacecraft up close</h1>
        <p className="lead">
          Voyager 1 and Voyager 2 were built alike.{' '}
          {state === 'flat'
            ? 'Pick a part to read what it does.'
            : 'Drag to turn it, scroll or pinch to zoom, and pick a part to see what it does.'}
        </p>
        <Explained items={PARTS} open={open} pick={pick} />
        <p className="credit">
          3D model: <a href={MODEL}>Voyager Probe (B)</a>, NASA/Michael D. Carbajal, from NASA 3D Resources. This site is
          not affiliated with NASA.
        </p>
      </div>
    </main>
  )
}
