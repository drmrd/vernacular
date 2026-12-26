import { describe, expect, it } from 'vitest'
import { assertDirectoryPortContract } from './directory-contract'
import { InMemoryDirectory } from './in-memory-directory'
import { spanDirectories } from './spanning-directory'
import {
  LISTING_FAILURE,
  ListingFailsDirectory,
  bytes,
  holding,
  namesUnder,
  twoStores,
} from './spanning-directory-test-support'

assertDirectoryPortContract('spanDirectories over two directories in memory', () =>
  spanDirectories(new InMemoryDirectory(), new InMemoryDirectory()),
)

const DOCUMENT = 'old/vernacular.json'
const BACKUP = 'old/.house-backups/copy.json'

function oneProjectEach() {
  return twoStores(
    [['fresh/vernacular.json', 1]],
    [
      [DOCUMENT, 2, 2],
      [BACKUP, 3],
    ],
  )
}

describe('spanDirectories: a name that only the other store holds', () => {
  it('is read, sized, and listed from the other store', async () => {
    const { span } = await oneProjectEach()

    expect(await span.readFile(DOCUMENT)).toEqual(bytes(2, 2))
    expect(await span.byteLengthOf(DOCUMENT)).toBe(2)
    expect(await namesUnder(span, 'old')).toEqual(['.house-backups', 'vernacular.json'])
  })

  it('has the time of the file in the other store', async () => {
    const primary = await holding([], () => new Date('2026-05-05T00:00:00.000Z'))
    const other = await holding([[DOCUMENT, 1]], () => new Date('2026-01-02T03:04:05.000Z'))

    const span = await spanDirectories(primary, other)

    expect(await span.modifiedAt(DOCUMENT)).toBe('2026-01-02T03:04:05.000Z')
  })

  it('is written in the other store and not in the primary', async () => {
    const { primary, other, span } = await oneProjectEach()

    await span.writeFile(DOCUMENT, bytes(9))

    expect(await other.readFile(DOCUMENT)).toEqual(bytes(9))
    expect(await primary.list('old')).toEqual([])
  })

  it('is removed from the other store, by the removal of a file and of a tree', async () => {
    const { other, span } = await oneProjectEach()

    await span.removeFile(DOCUMENT)

    expect(await other.readFile(DOCUMENT)).toBeUndefined()

    await span.removeTree('old')

    expect(await other.list('old')).toEqual([])
  })

  it('leaves every other name to the primary', async () => {
    const { primary, other, span } = await oneProjectEach()

    await span.writeFile('new/vernacular.json', bytes(4))

    expect(await primary.readFile('new/vernacular.json')).toEqual(bytes(4))
    expect(await other.list('new')).toEqual([])
  })

  it('may start with the name of the asset folder', async () => {
    const { primary, other, span } = await twoStores([], [['assets-2/vernacular.json', 2]])

    await span.writeFile('assets-2/vernacular.json', bytes(9))

    expect(await other.readFile('assets-2/vernacular.json')).toEqual(bytes(9))
    expect(await primary.readFile('assets-2/vernacular.json')).toBeUndefined()
  })
})

describe('spanDirectories: the listing of the root', () => {
  it('gives each name of the two stores once', async () => {
    const { span } = await twoStores(
      [
        ['fresh/a', 1],
        ['assets/aa', 1],
      ],
      [
        ['old/a', 1],
        ['assets/bb', 2],
      ],
    )

    expect(await namesUnder(span)).toEqual(['assets', 'fresh', 'old'])
  })

  it('no longer gives the name of a project that was removed from the other store', async () => {
    const { span } = await oneProjectEach()

    await span.removeTree('old')

    expect(await namesUnder(span)).toEqual(['fresh'])
  })

  it('sends a name that is new in the other store there from then on', async () => {
    const { primary, other, span } = await oneProjectEach()
    await other.writeFile('late/vernacular.json', bytes(5))

    expect(await namesUnder(span)).toEqual(['fresh', 'late', 'old'])
    expect(await span.readFile('late/vernacular.json')).toEqual(bytes(5))

    await span.writeFile('late/vernacular.json', bytes(6))

    expect(await other.readFile('late/vernacular.json')).toEqual(bytes(6))
    expect(await primary.list('late')).toEqual([])
  })

  it('keeps the route of a name that the primary gains later', async () => {
    const { primary, span } = await oneProjectEach()
    await primary.writeFile(DOCUMENT, bytes(7))

    await span.list('')

    expect(await span.readFile(DOCUMENT)).toEqual(bytes(2, 2))
  })

  it('keeps a name of the primary there when the other store gains it later', async () => {
    const { other, span } = await oneProjectEach()
    await other.writeFile('fresh/vernacular.json', bytes(8))

    expect(await namesUnder(span)).toEqual(['fresh', 'fresh-other-store', 'old'])
    expect(await span.readFile('fresh/vernacular.json')).toEqual(bytes(1))
    expect(await span.readFile('fresh-other-store/vernacular.json')).toEqual(bytes(8))
  })

  it.each(['primary', 'other'] as const)(
    'rejects when the %s store cannot be listed, so that no project looks gone',
    async (failing) => {
      const primary = new ListingFailsDirectory(await holding([['fresh/a', 1]]))
      const other = new ListingFailsDirectory(await holding([['old/a', 1]]))
      const span = await spanDirectories(primary, other)

      const stores = { primary, other }
      stores[failing].stopListing()

      await expect(span.list('')).rejects.toThrow(LISTING_FAILURE)
    },
  )

  it('is not made over another store that cannot be listed', async () => {
    const other = new ListingFailsDirectory(new InMemoryDirectory())
    other.stopListing()

    await expect(spanDirectories(new InMemoryDirectory(), other)).rejects.toThrow(LISTING_FAILURE)
  })
})
