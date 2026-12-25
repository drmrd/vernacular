import { describe, expect, it } from 'vitest'
import type { Project } from '../../core'
import { createEmptyProject } from '../../core'
import { isValidProjectId } from '../active-project/project-id'
import { readProject, storeOver } from '../documents/document-store-test-kit'
import { spanDirectories } from './spanning-directory'
import {
  WriteRefusingDirectory,
  bytes,
  namesUnder,
  twoStores,
} from './spanning-directory-test-support'
import type { Files } from './spanning-directory-test-support'

const DOCUMENT = 'current/vernacular.json'
const SECOND = 'current-other-store'

function projectNamed(name: string): Project {
  return createEmptyProject({ name, units: 'imperial', period: 'modern', appVersion: '0.0.0' })
}

/** Both stores hold a project under the id `current`, each with its own document. */
async function currentInBothStores() {
  const stores = await twoStores([], [])
  await storeOver(stores.primary).save('current', projectNamed('File system house'))
  await storeOver(stores.other).save('current', projectNamed('Database house'))
  const span = await spanDirectories(stores.primary, stores.other)
  return { ...stores, store: storeOver(span) }
}

describe('spanDirectories: a document store over an id that both stores hold', () => {
  it('lists two projects with ids that are valid, each with its own document', async () => {
    const { store } = await currentInBothStores()

    const ids = (await store.list()).map((summary) => summary.id)

    expect(ids).toEqual(['current', SECOND])
    expect(ids.every(isValidProjectId)).toBe(true)
    expect((await readProject(store, 'current')).meta.name).toBe('File system house')
    expect((await readProject(store, SECOND)).meta.name).toBe('Database house')
  })

  it.each([
    ['current', 'primary', 'other'],
    [SECOND, 'other', 'primary'],
  ] as const)('saves %s in the %s store only', async (id, written, untouched) => {
    const stores = await currentInBothStores()
    const before = await stores[untouched].readFile(DOCUMENT)

    await stores.store.save(id, projectNamed('Renamed house'))

    expect(await stores[untouched].readFile(DOCUMENT)).toEqual(before)
    expect((await readProject(storeOver(stores[written]), 'current')).meta.name).toBe(
      'Renamed house',
    )
    expect(await stores[written].list(SECOND)).toEqual([])
  })

  it('sizes a file under each name from the store of that name', async () => {
    const { span } = await twoStores([[DOCUMENT, 1]], [[DOCUMENT, 2, 2]])

    expect(await span.byteLengthOf(DOCUMENT)).toBe(1)
    expect(await span.byteLengthOf(`${SECOND}/vernacular.json`)).toBe(2)
  })

  it('deletes the second name from the other store only', async () => {
    const { primary, other, store } = await currentInBothStores()

    await store.delete(SECOND)

    expect(await other.list('current')).toEqual([])
    expect(await primary.readFile(DOCUMENT)).toBeDefined()
  })

  it('deletes the first name from the primary only, and keeps the second name in the page', async () => {
    const { primary, other, store } = await currentInBothStores()
    const before = await other.readFile(DOCUMENT)

    await store.delete('current')

    expect(await primary.readFile(DOCUMENT)).toBeUndefined()
    expect(await other.readFile(DOCUMENT)).toEqual(before)
    expect((await store.list()).map((summary) => summary.id)).toEqual([SECOND])
    expect((await readProject(store, SECOND)).meta.name).toBe('Database house')

    await store.save(SECOND, projectNamed('Renamed house'))

    expect((await readProject(storeOver(other), 'current')).meta.name).toBe('Renamed house')
    expect(await primary.list(SECOND)).toEqual([])
  })

  it('keeps the second name at a later start after the first name was deleted', async () => {
    const { primary, other, store } = await currentInBothStores()
    await store.delete('current')

    const restarted = storeOver(await spanDirectories(primary, other))

    expect((await restarted.list()).map((summary) => summary.id)).toEqual([SECOND])
    expect((await readProject(restarted, SECOND)).meta.name).toBe('Database house')
    expect(await restarted.read('current')).toEqual({ ok: false, failure: { kind: 'not-found' } })
  })

  it('leaves an empty file that keeps the deleted name taken in the primary', async () => {
    const { primary, store } = await currentInBothStores()

    await store.delete('current')

    expect(await primary.readFile('current/.kept-for-other-store')).toEqual(bytes())
  })

  it('deletes the first name when the primary refuses every write', async () => {
    const { primary, other } = await currentInBothStores()
    const full = new WriteRefusingDirectory(primary)
    const store = storeOver(await spanDirectories(full, other))

    await store.delete('current')

    expect(await primary.readFile(DOCUMENT)).toBeUndefined()
    expect((await store.list()).map((summary) => summary.id)).toEqual([SECOND])
  })
})

/** One file for each id, whose only byte is `mark`. */
function projects(marks: Readonly<Record<string, number>>): Files {
  return Object.entries(marks).map(([id, mark]) => [`${id}/vernacular.json`, mark] as const)
}

/** The mark of each project that the root of `span` lists, by its id. */
async function listedMarks(primary: Files, other: Files): Promise<Record<string, number>> {
  const { span } = await twoStores(primary, other)
  const marks: Record<string, number> = {}
  for (const id of await namesUnder(span)) {
    expect(isValidProjectId(id)).toBe(true)
    marks[id] = (await span.readFile(`${id}/vernacular.json`))?.[0] ?? -1
  }
  return marks
}

const SHARED_START = 'p'.repeat(50)
const UPPER_ID = `${SHARED_START}ppZZZZZZZZZZZZ`
const LOWER_ID = `${SHARED_START}ppaaaaaaaaaaaa`

describe('spanDirectories: the second name', () => {
  it('cuts the end of an id of 64 characters, so that the second name stays an id', async () => {
    const id = 'a'.repeat(64)

    const marks = await listedMarks(projects({ [id]: 1 }), projects({ [id]: 2 }))

    expect(marks).toEqual({ [id]: 1, [`${'a'.repeat(52)}-other-store`]: 2 })
  })

  it('follows with -2 when the primary holds the second name already', async () => {
    const marks = await listedMarks(projects({ current: 1, [SECOND]: 3 }), projects({ current: 2 }))

    expect(marks).toEqual({ current: 1, [SECOND]: 3, [`${SECOND}-2`]: 2 })
  })

  it('follows with -2 when the other store holds the second name already', async () => {
    const marks = await listedMarks(projects({ current: 1 }), projects({ current: 2, [SECOND]: 3 }))

    expect(marks).toEqual({ current: 1, [SECOND]: 3, [`${SECOND}-2`]: 2 })
  })

  it('goes on to -3 when -2 is held too', async () => {
    const marks = await listedMarks(
      projects({ current: 1, [SECOND]: 3, [`${SECOND}-2`]: 4 }),
      projects({ current: 2 }),
    )

    expect(marks).toEqual({ current: 1, [SECOND]: 3, [`${SECOND}-2`]: 4, [`${SECOND}-3`]: 2 })
  })

  const inOrder = [
    { [UPPER_ID]: 1, [LOWER_ID]: 2 },
    { [UPPER_ID]: 3, [LOWER_ID]: 4 },
  ] as const
  const reversed = [
    { [LOWER_ID]: 2, [UPPER_ID]: 1 },
    { [LOWER_ID]: 4, [UPPER_ID]: 3 },
  ] as const

  it.each([
    ['one order', ...inOrder],
    ['the other order in the primary', reversed[0], inOrder[1]],
    ['the other order in the other store', inOrder[0], reversed[1]],
  ])(
    'names two long ids with one start in code unit order, stored in %s',
    async (_, primary: Record<string, number>, other: Record<string, number>) => {
      const marks = await listedMarks(projects(primary), projects(other))

      expect(marks).toEqual({
        [UPPER_ID]: 1,
        [LOWER_ID]: 2,
        [`${SHARED_START}pp-other-store`]: 3,
        [`${SHARED_START}-other-store-2`]: 4,
      })
    },
  )

  it('never gives the asset folder a second name', async () => {
    const { span } = await twoStores([['assets/aa', 1]], [['assets/bb', 2]])

    expect(await namesUnder(span)).toEqual(['assets'])
  })
})
