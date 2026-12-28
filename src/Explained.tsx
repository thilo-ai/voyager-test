import { useEffect, useRef, type ReactNode } from 'react'
import { calm } from './device'

export interface Explanation<Id extends string> {
  id: Id
  name: string
  text: ReactNode
}

/** A list of names, of which one at a time is open with its explanation. */
export function Explained<Id extends string>({
  items,
  open,
  pick,
}: {
  items: Explanation<Id>[]
  open?: Id
  pick: (id?: Id) => void
}) {
  const rows = useRef({} as Record<Id, HTMLLIElement>)

  // On a phone the list is below the picture: bring the explanation into sight.
  useEffect(() => {
    if (open) rows.current[open].scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' })
  }, [open])

  return (
    <ul>
      {items.map((item) => (
        <li
          key={item.id}
          ref={(el) => {
            if (el) rows.current[item.id] = el
          }}
        >
          <h2>
            <button
              type="button"
              aria-expanded={open === item.id}
              aria-controls={`${item.id}-text`}
              onClick={() => pick(open === item.id ? undefined : item.id)}
            >
              {item.name}
            </button>
          </h2>
          <div id={`${item.id}-text`} hidden={open !== item.id}>
            {item.text}
          </div>
        </li>
      ))}
    </ul>
  )
}
