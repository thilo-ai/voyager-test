import { useMemo, useState } from 'react'
import cover from './assets/golden-record-cover.webp'
import data from './data/horizons.json'
import { arrival, describe, lightDayCrossing, seriesEnd, stateAt } from './ephemeris'
import { hms, km, whole } from './format'
import { Journey } from './Journey'
import { CoverBinary, Digits } from './Live'
import { Map } from './Map'
import { Message } from './Message'
import { PaleBlueDot } from './PaleBlueDot'
import { useNow } from './useNow'

const { constants, voyager1, voyager2, earth, neptune } = data
const LIGHT_DAY_KM = 86400 * constants.lightKmPerSecond

const fixed = (digits: number) =>
  new Intl.NumberFormat('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
const one = fixed(1)
const three = fixed(3)
const five = fixed(5)
const moment = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})
const month = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const day = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' })

const toAu = ([along, above]: number[]) => ({ along: along / constants.kmPerAu, above: above / constants.kmPerAu })
const paths = { voyager1: data.paths.voyager1.points.map(toAu), voyager2: data.paths.voyager2.points.map(toAu) }

const FIRST = earth.start
// Leave room at the end of the data for a signal to reach the spacecraft and come back.
const LAST = Math.min(...[voyager1, voyager2, earth, neptune].map(seriesEnd)) - 4 * 86400

const CRAFT = [
  { id: 'one', name: 'Voyager 1', series: voyager1 },
  { id: 'two', name: 'Voyager 2', series: voyager2 },
]

export function App() {
  const clock = useNow()
  const now = Math.min(Math.max(clock, FIRST), LAST)
  const [opened] = useState(now)

  const crafts = CRAFT.map((c) => {
    const start = stateAt(c.series, opened).r
    const here = stateAt(c.series, now).r
    const arrives = arrival(earth, c.series, now, constants)
    return {
      ...c,
      ...describe(c.series, earth, now, constants),
      flown: Math.hypot(...here.map((x, i) => x - start[i])),
      arrives,
      reply: arrival(c.series, earth, arrives, constants),
      signal: (now - opened) / (arrival(earth, c.series, opened, constants) - opened),
    }
  })
  const [v1, v2] = crafts

  const minute = Math.floor(now / 60) * 60
  const crossing = useMemo(() => lightDayCrossing(voyager1, earth, minute, constants), [minute])
  const planet = stateAt(neptune, now).r
  const point = (c: (typeof crafts)[number]) => toAu([c.alongKm, c.aboveKm])

  return (
    <main>
      <section className="hero">
        <header>
          <h1>Where the Voyagers are right now</h1>
          <p className="go">
            <a href="#journey">See how they got there</a>
            <a href="/spacecraft/">Look at the spacecraft up close</a>
            <a href="#message">Write to Voyager 1</a>
          </p>
          {clock !== now && (
            <p className="notice">
              The saved positions cover {day.format(FIRST * 1000)} to {day.format(LAST * 1000)}. Your clock is outside
              that, so the counters are stopped.
            </p>
          )}
        </header>

        <Map
          voyager1={point(v1)}
          voyager2={point(v2)}
          neptune={toAu([Math.hypot(planet[0], planet[1]), planet[2]])}
          paths={paths}
          lightDay={LIGHT_DAY_KM / constants.kmPerAu}
        />

        {crafts.map((c) => (
          <section key={c.id} className={`readout ${c.id}`} aria-labelledby={`${c.id}-name`}>
            <h2 id={`${c.id}-name`}>{c.name}</h2>
            <p className="distance">
              <Digits>{km(c.fromEarthKm)}</Digits> <span className="unit">km from Earth</span>
            </p>
            <CoverBinary value={c.fromEarthKm} />
            <p className="light">
              Light needs <Digits>{hms(c.lightSeconds)}</Digits> to get there.
            </p>
          </section>
        ))}

        <p className="since">
          Since you opened this page, Voyager 1 has flown <Digits>{km(v1.flown)}</Digits> km and Voyager 2{' '}
          <Digits>{km(v2.flown)}</Digits> km. A radio signal that left Earth at that moment is{' '}
          <Digits>{three.format(v1.signal * 100)}</Digits>% of the way to Voyager 1.
        </p>
      </section>

      <Journey />

      <section className="details">
        <h2>The two flights, side by side</h2>
        <table>
          <thead>
            <tr>
              <td />
              {crafts.map((c) => (
                <th key={c.id} scope="col" className={c.id}>
                  {c.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Distance from the Sun</th>
              {crafts.map((c) => (
                <td key={c.id}>
                  <Digits>{km(c.fromSunKm)}</Digits> km
                  <small>
                    <Digits>{five.format(c.fromSunKm / constants.kmPerAu)}</Digits> times the Earth–Sun distance (AU)
                  </small>
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">Speed, measured from the Sun</th>
              {crafts.map((c) => (
                <td key={c.id}>
                  {three.format(c.speed)} km/s
                  <small>{whole.format(c.speed * 3600)} km/h</small>
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">Height over the plane of the planets</th>
              {crafts.map((c) => (
                <td key={c.id}>
                  {one.format(Math.abs(c.aboveKm) / 1e9)} billion km
                  <small>{c.aboveKm > 0 ? 'above it' : 'below it'}</small>
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">
                Distance from Earth is
                <small>Earth’s own orbit speeds this up, slows it down or reverses it during the year.</small>
              </th>
              {crafts.map((c) => (
                <td key={c.id}>
                  {c.fromEarthRate >= 0 ? 'growing' : 'shrinking'} by {three.format(Math.abs(c.fromEarthRate))} km/s
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">A hello sent now arrives</th>
              {crafts.map((c) => (
                <td key={c.id}>
                  <Digits>{moment.format(c.arrives * 1000)}</Digits>
                  <small>
                    and the answer is back <Digits>{moment.format(c.reply * 1000)}</Digits>, your time
                  </small>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </section>

      <section className="cover" id="record">
        <img src={cover} width="1200" height="1200" alt="The gold cover of the Voyager record, engraved with diagrams" />
        <div>
          {crossing && (
            <>
              <h2>One light-day away</h2>
              <p>
                In {month.format(crossing * 1000)}, Voyager 1 became the first thing people have made to be a full
                light-day from Earth. It is now <Digits>{km(v1.fromEarthKm - LIGHT_DAY_KM)}</Digits> km past that line.
              </p>
            </>
          )}
          <h2>What they carry</h2>
          <p>
            Each Voyager has this cover on its side, protecting a gold-plated record of sounds and pictures from Earth.
            The engravings explain how to play it and where it came from.
          </p>
          <p>
            They write numbers in binary: an upright stroke is one, a dash is zero. The marks under the distances at the
            top of this page are the same numbers in the same script.
          </p>
          <p>
            <a href="/golden-record/">See what the drawings mean and what is on the record</a>
          </p>
          <p>
            <a href="/spacecraft/">See where it sits on the spacecraft</a>
          </p>
        </div>
      </section>

      <Message clock={clock} stopped={clock !== now} />
      <PaleBlueDot />

      <footer>
        <p>
          Every position, distance and speed is calculated in your browser from{' '}
          <a href={data.documentation}>NASA/JPL Horizons</a> data saved on{' '}
          {day.format(new Date(`${data.retrieved}T00:00:00Z`))}. The trajectories are JPL’s predictions, fitted to
          tracking of the spacecraft; the last digits show the motion, not the accuracy. Distances are where each
          spacecraft is at this instant, not where its latest signal left from.
        </p>
        <p>The map folds both flights onto one side of the Sun. Distances from the Sun and heights are to scale.</p>
        <p>
          In the journey, paths, planet sizes and distances are to scale, and dots mark what would be too small to see.
          The spacecraft are drawn enormously larger than they are, with their antennas toward the Sun, which from far
          out is also toward Earth.
          The planets’ colours are simplified. Around each flyby the path is measured from the planet itself.
        </p>
        <p>
          The message is never sent anywhere. Its signal is timed from the centre of the Earth to where Voyager 1 will be
          when it arrives, and passes the Moon and the planets at their average distances.
        </p>
        <p>
          Record cover photo: NASA/JPL. The other photos are credited beside each one. 3D model of the spacecraft:{' '}
          <a href="https://science.nasa.gov/3d-resources/voyager-probe-b/">Voyager Probe (B)</a>, NASA/Michael D.
          Carbajal. This site is not affiliated with NASA.
        </p>
      </footer>
    </main>
  )
}
