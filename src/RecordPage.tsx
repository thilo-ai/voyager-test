import { lazy, Suspense, useState } from 'react'
import cover from './assets/golden-record-cover.webp'
import { Explained, type Explanation } from './Explained'

const Catalogue = lazy(() => import('./Catalogue'))

const NASA = 'https://science.nasa.gov/mission/voyager/golden-record-cover/'

type Drawing = 'above' | 'side' | 'signal' | 'lines' | 'picture' | 'circle' | 'pulsars' | 'hydrogen'

/** The outline of each drawing, in pixels of the 1200 px photo. */
const OUTLINES: Record<Drawing, string> = {
  above: 'M153 366a160 160 0 1 0 320 0a160 160 0 1 0 -320 0Z',
  side: 'M168 566H472V702H168Z',
  signal: 'M562 202H1020V362H562Z',
  lines: 'M694 370H1020V482H694Z',
  picture: 'M698 498H854V464H886V646H698Z',
  circle: 'M698 652H888V788H698Z',
  pulsars: 'M530 650L560 656L540 840L884 872V908L632 976L532 1130L340 1064L160 912L250 806L336 722L470 712Z',
  hydrogen: 'M716 980H902V1068H716Z',
}

const DRAWINGS: Explanation<Drawing>[] = [
  {
    id: 'above',
    name: 'The record from above',
    text: (
      <>
        <p>
          The record with the needle where it has to start: at the outer edge, playing inward. The dashes and strokes
          around it are a number in binary, the time of one turn.
        </p>
        <p>
          It comes to 3.6 seconds, counted in a unit of 0.70 billionths of a second. The drawing of the hydrogen atom
          says where that unit comes from.
        </p>
      </>
    ),
  },
  {
    id: 'side',
    name: 'The record from the side',
    text: (
      <p>
        The same record and needle, seen edge-on. The number below says how long one side takes to play: about an hour.
      </p>
    ),
  },
  {
    id: 'signal',
    name: 'The signal of a picture',
    text: (
      <>
        <p>
          The pictures are stored in the groove as a signal, like the sound. This is what the start of one looks like.
        </p>
        <p>
          The marks above it number the first three lines of the picture: 1, 2 and 3 in binary. The number below says how
          long one line lasts, about 8 milliseconds.
        </p>
      </>
    ),
  },
  {
    id: 'lines',
    name: 'How to draw the lines',
    text: (
      <p>
        Each line of a picture runs from top to bottom, where ordinary television draws them from side to side. The lines
        are staggered, and this shows how to interlace them.
      </p>
    ),
  },
  {
    id: 'picture',
    name: 'A whole picture',
    text: <p>All the lines side by side. It takes 512 of them to make one picture.</p>,
  },
  {
    id: 'circle',
    name: 'The first picture',
    text: (
      <p>
        The first picture on the record is a plain circle. Whoever decodes it can compare the result with this drawing: if
        their circle is round, the height and width are right, and so are the pictures after it.
      </p>
    ),
  },
  {
    id: 'pulsars',
    name: 'Where the Sun is',
    text: (
      <>
        <p>
          A map. The Sun is where the lines meet, and 14 of them lead to pulsars, stars that flash at a very steady beat.
          The binary number along each line is the time between that pulsar’s flashes, so it can be recognised.
        </p>
        <p>
          The long plain line to the right points to the centre of our galaxy. Pioneer 10 and 11 carry the same map.
        </p>
      </>
    ),
  },
  {
    id: 'hydrogen',
    name: 'The unit of time',
    text: (
      <p>
        A hydrogen atom in its two lowest states. The change from one to the other has a fixed time, 0.70 billionths of a
        second, the same everywhere in the universe. The line with a 1 between them makes it the unit for every time on
        the cover and in the pictures.
      </p>
    ),
  },
]

export function RecordPage() {
  const [open, setOpen] = useState<Drawing>()

  return (
    <main className="recordpage">
      <section className="engraved">
        <div className="plate">
          <img src={cover} width="1200" height="1200" alt="The gold cover of the Voyager record, engraved with diagrams" />
          {/* For the pointer only: the list has the same drawings as buttons. */}
          <svg viewBox="0 0 1200 1200" aria-hidden="true">
            {open && <path className="shade" fillRule="evenodd" d={`M0 0H1200V1200H0Z${OUTLINES[open]}`} />}
            {DRAWINGS.map(({ id }) => (
              <path
                key={id}
                className={open === id ? 'drawing open' : 'drawing'}
                d={OUTLINES[id]}
                onClick={() => setOpen(open === id ? undefined : id)}
              />
            ))}
          </svg>
        </div>
        <div className="about">
          <p>
            <a href="/spacecraft/">Back to the spacecraft</a>
          </p>
          <h1>The Golden Record</h1>
          <p className="lead">
            Both Voyagers carry the same gold-plated record, with sounds and pictures of Earth for whoever may find it.
            Its cover explains how to play it. Pick a drawing to see what it means.
          </p>
          <Explained items={DRAWINGS} open={open} pick={setOpen} />
          <p className="credit">
            The cover also carries a clock that is not drawn: a 2 cm patch of very pure uranium-238. Half of it decays in
            4.51 billion years, so what is left tells how long the record has been travelling.
          </p>
        </div>
      </section>

      <section className="contents">
        <h2>Everything on the record</h2>
        <Suspense fallback={<p className="loading">Loading the list…</p>}>
          <Catalogue />
        </Suspense>
      </section>

      <footer>
        <p>
          There is no audio here because the music is copyrighted. The explanations of the cover follow{' '}
          <a href={NASA}>NASA’s</a>. The lists come from{' '}
          <a href="https://science.nasa.gov/mission/voyager/golden-record-contents/">NASA</a>, and the order and some
          details of the pictures from{' '}
          <a href="https://en.wikipedia.org/wiki/Contents_of_the_Voyager_Golden_Record">Wikipedia</a>. Countries and titles
          are given as they were in 1977.
        </p>
        <p>Cover photo: NASA/JPL. This site is not affiliated with NASA.</p>
      </footer>
    </main>
  )
}
