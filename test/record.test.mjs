// Checks the record's contents, and that the client's fetch answers as a jsudc server would.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { ListResponseSchema } from '@jsudc/core'
import { UdcClient } from '@jsudc/core/client'
import { runnerImport } from 'vite'

const { answersFrom, COLLECTION: collection, KINDS } = (
  await runnerImport(fileURLToPath(new URL('../src/record.ts', import.meta.url)))
).module
const { rows } = JSON.parse(await readFile(new URL('../src/data/golden-record.json', import.meta.url)))
const client = new UdcClient({ httpUrl: '', fetch: answersFrom(async () => rows) })
const list = async (request) => ListResponseSchema.parse(await client.call('list', { collection, ...request }))
const titles = async (search) => (await list({ search })).rows.map((row) => row.title)

test('everything on the record is there once', () => {
  const count = (kind) => rows.filter((row) => row.kind === kind).length
  assert.deepEqual(KINDS.map(count), [55, 21, 27, 116, 2])
  assert.equal(new Set(rows.map((row) => row.id)).size, rows.length)
})

test('the search needs every word, in any order, case or accent', async () => {
  assert.equal((await list({})).total, rows.length)
  assert.deepEqual(await titles('VIOLIN bach'), ['Gavotte en rondeaux from the Partita No. 3 in E major for Violin'])
  assert.deepEqual(await titles('rebuffat'), ['Mountain climber'])
  assert.deepEqual(await titles("men's house"), ['Men’s house song'])
  assert.deepEqual(await titles('saxophone quartet'), [])
})

test('the kind filter and the pages work with the search', async () => {
  const filter = { field: 'kind', op: 'in', value: ['Sounds', 'Music'] }
  const both = await list({ filter })
  assert.equal(both.total, 48)
  const first = await list({ filter, page: { limit: 30 } })
  const rest = await list({ filter, page: { limit: 30, cursor: first.next_cursor } })
  assert.deepEqual([...first.rows, ...rest.rows], both.rows)
  assert.equal(rest.next_cursor, null)
})

test('what it cannot answer is refused', async () => {
  await assert.rejects(client.call('describe', { collection: 'other' }), { code: 'not_found' })
  await assert.rejects(client.call('mutate', { collection, op: 'delete', id: 'Music-1' }), { code: 'unsupported_op' })
})
