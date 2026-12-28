import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import data from './data/horizons.json'
import { arrival, passing } from './ephemeris'
import { hms, km } from './format'
import { Digits } from './Live'

const { constants, voyager1, earth } = data
const LONGEST = 140
const MOON_KM = 384400

/** Mean distances from the Sun, in AU. */
const PLANETS = [
  { name: 'Mars', au: 1.524 },
  { name: 'Jupiter', au: 5.203 },
  { name: 'Saturn', au: 9.537 },
  { name: 'Uranus', au: 19.19 },
  { name: 'Neptune', au: 30.07 },
]

const date = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const zoned = new Intl.DateTimeFormat('en-GB', { timeStyle: 'long' })
const short = new Intl.DateTimeFormat('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' })
const reply = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeStyle: 'medium' })
const percent = new Intl.NumberFormat('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 4 })

interface Sent {
  text: string
  /** Unix time, seconds. */
  at: number
}

// The message is kept in this browser and nowhere else, so that it is still on its way after a reload.
const KEY = 'message-to-voyager-1'

function recall(): Sent | undefined {
  try {
    const { text, at } = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    if (typeof text === 'string' && at >= earth.start && at <= Date.now() / 1000) return { text, at }
  } catch {
    // Storage is blocked or holds something else: start with an empty form.
  }
}

function keep(sent?: Sent) {
  try {
    if (sent) localStorage.setItem(KEY, JSON.stringify(sent))
    else localStorage.removeItem(KEY)
  } catch {
    // Without storage the message lasts until the page is closed.
  }
}

function Arrival({ at, children }: { at: number; children: string }) {
  return (
    <div className="arrival">
      <h3>{children}</h3>
      <p className="when">
        {date.format(at * 1000)}
        <span>
          <Digits>{zoned.format(at * 1000)}</Digits>, your time
        </span>
      </p>
      <p className="answer">
        If Voyager 1 answered at once, you would hear back on{' '}
        <Digits>{reply.format(arrival(voyager1, earth, at, constants) * 1000)}</Digits>.
      </p>
    </div>
  )
}

function Flight({ sent, clock }: { sent: Sent; clock: number }) {
  const stops = useMemo(
    () => [
      { name: 'Earth', at: sent.at },
      { name: 'the Moon', at: sent.at + MOON_KM / constants.lightKmPerSecond },
      ...PLANETS.map(({ name, au }) => ({
        name,
        at: passing(earth, voyager1, sent.at, au * constants.kmPerAu, constants),
      })),
      { name: 'Voyager 1', at: arrival(earth, voyager1, sent.at, constants) },
    ],
    [sent],
  )
  const arrives = stops[stops.length - 1].at
  const now = Math.min(Math.max(clock, sent.at), arrives)
  const there = clock >= arrives
  const done = (now - sent.at) / (arrives - sent.at)

  const last = Math.min(stops.filter((s) => s.at <= now).length, stops.length - 1) - 1
  const from = stops[last]
  const to = stops[last + 1]

  return (
    <>
      <div className="written">
        <p className="text">{sent.text}</p>
        <Arrival at={arrives}>{there ? 'It would have arrived on' : 'It would arrive on'}</Arrival>
      </div>

      <div className="flight">
        <p role="status">
          {there
            ? 'The signal would have reached Voyager 1.'
            : last === 0
              ? 'The signal has left Earth.'
              : `The signal is past the distance of ${from.name}. Next: ${to.name}.`}
        </p>
        {!there && (
          <div className="leg" aria-hidden="true">
            <span>{from.name}</span>
            <div className="line">
              <i key={last} style={{ width: `${((now - from.at) / (to.at - from.at)) * 100}%` }} />
            </div>
            <span>
              {to.name} <small>in {hms(to.at - now)}</small>
            </span>
          </div>
        )}

        <p>
          <Digits>{km((now - sent.at) * constants.lightKmPerSecond)}</Digits> km behind it,{' '}
          <Digits>{km((arrives - now) * constants.lightKmPerSecond)}</Digits> km to go.{' '}
          <Digits>{percent.format(Math.floor(done * 1e6) / 1e4)}</Digits>% of the whole way:
        </p>
        <div className="line whole" aria-hidden="true">
          {stops.slice(2, -1).map((s) => (
            <b key={s.name} style={{ left: `${((s.at - sent.at) / (arrives - sent.at)) * 100}%` }} />
          ))}
          <i style={{ width: `${done * 100}%` }} />
        </div>
        <ol>
          {stops.slice(1).map((s) => (
            <li key={s.name} className={s.at <= now ? 'past' : undefined}>
              {s.name[0].toUpperCase() + s.name.slice(1)}
              <small>{short.format(s.at * 1000)}</small>
            </li>
          ))}
        </ol>
      </div>
    </>
  )
}

/** A message that only pretends to leave: nothing here makes a request. */
export function Message({ clock, stopped }: { clock: number; stopped: boolean }) {
  const [sent, setSent] = useState(recall)
  const [text, setText] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const swapped = useRef(false)

  // The form and the flight take each other's place, so the focus needs somewhere to go.
  useEffect(() => {
    if (swapped.current) heading.current!.focus()
  }, [sent])

  const swap = (next?: Sent) => {
    swapped.current = true
    keep(next)
    setSent(next)
    setText('')
  }
  const send = (e: FormEvent) => {
    e.preventDefault()
    if (text.trim()) swap({ text: text.trim(), at: Date.now() / 1000 })
  }

  return (
    <section className="message" id="message">
      <h2 ref={heading} tabIndex={-1}>
        {sent ? 'Your message to Voyager 1' : 'Write to Voyager 1'}
      </h2>
      {sent ? (
        <>
          <p className="pretend">
            <strong>Nothing was really transmitted.</strong> Your message is only in this browser. The page works out
            where a real signal would be, at the real speed of light, and you can close it and come back.
          </p>
          <Flight sent={sent} clock={clock} />
          <button type="button" className="again" onClick={() => swap()}>
            Delete it and write another
          </button>
        </>
      ) : (
        <>
          <p className="pretend">
            <strong>Nothing is really transmitted.</strong> That takes one of the giant dishes of NASA’s Deep Space
            Network. Your message stays in this browser, and the page shows where a real signal would be.
          </p>
          {stopped ? (
            <p className="notice">Your clock is outside the saved positions, so the arrival cannot be worked out.</p>
          ) : (
            <form onSubmit={send}>
              <div>
                <label htmlFor="message-text">Your message</label>
                <textarea
                  id="message-text"
                  rows={3}
                  maxLength={LONGEST}
                  value={text}
                  aria-describedby="message-left"
                  onChange={(e) => setText(e.target.value)}
                />
                <p className="send">
                  <button type="submit" disabled={!text.trim()}>
                    Start the signal
                  </button>
                  <span id="message-left">{LONGEST - text.length} characters left</span>
                </p>
              </div>
              <Arrival at={arrival(earth, voyager1, clock, constants)}>If it left now, it would arrive on</Arrival>
            </form>
          )}
        </>
      )}
    </section>
  )
}
