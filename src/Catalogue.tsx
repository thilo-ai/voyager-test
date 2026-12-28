import '@jsudc/react/styles.scoped.css'
import { UdcClient } from '@jsudc/core/client'
import {
  createRendererRegistry,
  createUdcQueryClient,
  EmptyState,
  ErrorState,
  type Messages,
  type RendererProps,
  UdcDataView,
  UdcI18nProvider,
  UdcProvider,
} from '@jsudc/react'
import { Toaster, TooltipProvider } from '@jsudc/react/ui'
import { QueryClientProvider } from '@tanstack/react-query'
import { LayoutGrid } from 'lucide-react'
import { useState } from 'react'
import file from './data/golden-record.json?url'
import { answersFrom, COLLECTION, type Item, KINDS } from './record'

/** How many cards of a kind show before "Show all". */
const FEW = 12

const NOTES: Partial<Record<Item['kind'], string>> = {
  Greetings: 'Spoken in 55 languages. Here is what each says, in English.',
  Music: 'About 90 minutes.',
  Pictures: 'Most of them are copyrighted. The ones NASA can show have a link.',
  Messages: 'Printed, and stored like the pictures.',
}

let items: Promise<Item[]> | undefined
const load = () =>
  (items ??= fetch(file)
    .then((response) => {
      if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`)
      return response.json()
    })
    .then(({ rows }) => rows)
    .catch((error) => {
      items = undefined // so that the next request tries again
      throw error
    }))

function Card({ title, text, credit, place, length, url }: Item) {
  const details = [credit, place, length].filter(Boolean).join(' · ')
  return (
    <li className="udc-card">
      <h4>{title}</h4>
      {text && <p>{text}</p>}
      {details && <p className="quiet">{details}</p>}
      {url && (
        <p>
          <a href={url} aria-label={`See “${title}” at NASA`}>
            See it at NASA
          </a>
        </p>
      )}
    </li>
  )
}

/** jsudc's own cards are one long grid; this draws them under a heading for each kind. */
function Kinds({ collection, data, filtered, onClearFilters }: RendererProps) {
  const [whole, setWhole] = useState<string[]>([])
  if (data.isLoading) return <p className="loading">Loading the list…</p>
  if (data.error && !data.rows.length) return <ErrorState error={data.error} onRetry={data.refetch} />
  if (!data.rows.length) return <EmptyState collection={collection} filtered={filtered} onClear={onClearFilters} />

  const found = data.rows as unknown as Item[]
  return KINDS.map((kind) => {
    const cards = found.filter((item) => item.kind === kind)
    if (!cards.length) return null
    const all = filtered || whole.includes(kind)
    return (
      <section key={kind} className="kind">
        <header>
          <h3>
            {kind} <span>{cards.length}</span>
          </h3>
          {!filtered && cards.length > FEW && (
            <button
              type="button"
              aria-expanded={all}
              onClick={() => setWhole(all ? whole.filter((k) => k !== kind) : [...whole, kind])}
            >
              {all ? 'Show fewer' : `Show all ${cards.length}`}
            </button>
          )}
          {NOTES[kind] && <p>{NOTES[kind]}</p>}
        </header>
        <ul>
          {(all ? cards : cards.slice(0, FEW)).map((item) => (
            <Card key={item.id} {...item} />
          ))}
        </ul>
      </section>
    )
  })
}

const client = new UdcClient({ httpUrl: '', fetch: answersFrom(load) })
const queries = createUdcQueryClient()
const renderers = createRendererRegistry({
  name: 'kinds',
  component: Kinds,
  icon: LayoutGrid,
  labelKey: 'TAB_CARDS',
  paging: true,
  editMode: false,
  contentHeight: true,
})
const messages: Messages = {
  APP: { SHOWING: { en: '{total} on the record' } },
  [`TBL_${COLLECTION.toUpperCase()}`]: {
    SEARCH_PLACEHOLDER: { en: 'Try Bach, whale or Serbian' },
    SEARCH_LABEL: { en: 'Search everything on the record' },
    EMPTY_TITLE: { en: 'Not on the record' },
    EMPTY_BODY: { en: 'Nothing on it matches what you are looking for.' },
  },
}

export default function Catalogue() {
  return (
    <UdcProvider client={client} renderers={renderers}>
      <QueryClientProvider client={queries}>
        <UdcI18nProvider messages={messages}>
          <TooltipProvider>
            <Toaster>
              <UdcDataView
                collection={COLLECTION}
                height="content"
                chrome={{ preset: 'embedded', filterBuilder: false, freshness: false }}
              />
            </Toaster>
          </TooltipProvider>
        </UdcI18nProvider>
      </QueryClientProvider>
    </UdcProvider>
  )
}
