// The contents of the Golden Record as a jsudc collection. There is no server: the client gets a
// `fetch` that answers from the rows of one file.
import { type ActionName, ACTIONS, DescribeResponseSchema, evaluateFilter, UdcError } from '@jsudc/core'

export const COLLECTION = 'golden_record'
export const KINDS = ['Greetings', 'Sounds', 'Music', 'Pictures', 'Messages'] as const

export interface Item {
  id: string
  kind: (typeof KINDS)[number]
  title: string
  text?: string
  credit?: string
  place?: string
  length?: string
  url?: string
}

const string = { type: 'string' }
const describe = DescribeResponseSchema.parse({
  collection: COLLECTION,
  source_kind: 'memory',
  capabilities: {
    mutate: false,
    subscribe: false,
    total_count: true,
    schema_edit: false,
    config_edit: false,
    reindex: false,
    tree_reparent: false,
    search: 'source',
    supported_filter_ops: ['eq', 'in'],
  },
  schema: {
    version: 'v1',
    fields: {
      kind: string,
      title: string,
      text: { type: 'text' },
      credit: string,
      place: string,
      length: string,
      url: string,
    },
  },
  view: {
    default_renderer: 'kinds',
    available_renderers: ['kinds'],
    columns: [{ field: 'title' }],
    search: { fields: ['title', 'text', 'credit', 'place', 'kind'], debounce_ms: 120 },
    filters: [{ field: 'kind', kind: 'select', label: 'Kind', options: [...KINDS] }],
    page_size_default: 1000,
  },
  filterable: { fields: [] },
  sortable: { fields: [] },
})

/** Without case, accents or curly quotes, so that "rebuffat" finds Rébuffat. */
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[‘’]/g, "'")
    .toLowerCase()

/** The items that have every word of the search somewhere in them. */
function search(items: Item[], text = '') {
  const words = plain(text).split(/\s+/).filter(Boolean)
  return items.filter(({ kind, title, text, credit, place }) => {
    const all = plain([kind, title, text, credit, place].join(' '))
    return words.every((word) => all.includes(word))
  })
}

function answer(action: string, body: unknown, items: Item[]) {
  if (action !== 'describe' && action !== 'list') throw new UdcError('unsupported_op', `no ${action} here`)
  const request = ACTIONS[action satisfies ActionName].request.parse(body)
  if (request.collection !== COLLECTION) throw new UdcError('not_found', `no collection ${request.collection}`)
  if (action === 'describe') return describe

  const { filter, search: text, page } = ACTIONS.list.request.parse(body)
  const found = search(items, text).filter((item) => evaluateFilter(filter, { ...item }))
  const from = page?.offset ?? Number(page?.cursor ?? 0)
  const to = from + (page?.limit ?? 1000)
  return {
    rows: found.slice(from, to).map((item) => ({ ...item, __meta: { id: item.id, version: 1 } })),
    next_cursor: to < found.length ? String(to) : null,
    total: found.length,
  }
}

/** A `fetch` for `UdcClient` that answers from `load`'s items. */
export const answersFrom =
  (load: () => Promise<Item[]>): typeof fetch =>
  async (input, init) => {
    const action = String(input).split('/udc/')[1]
    const items = await load()
    try {
      return Response.json({ kind: `udc.${action}.ok`, id: '', payload: answer(action, JSON.parse(String(init?.body)), items) })
    } catch (error) {
      const { code, message } = error instanceof UdcError ? error : new UdcError('validation_error', String(error))
      return Response.json({ kind: `udc.${action}.err`, id: '', payload: { code, message } })
    }
  }
