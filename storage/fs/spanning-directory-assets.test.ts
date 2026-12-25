import { describe, expect, it } from 'vitest'
import { spanDirectories } from './spanning-directory'
import { bytes, holding, namesUnder, twoStores } from './spanning-directory-test-support'

const ASSET = 'assets/aa'
const PRIMARY_TIME = '2026-05-05T00:00:00.000Z'
const OTHER_TIME = '2026-01-02T03:04:05.000Z'

async function datedStores(primaryBytes: readonly number[] | undefined) {
  const primary = await holding(
    primaryBytes === undefined ? [] : [[ASSET, ...primaryBytes]],
    () => new Date(PRIMARY_TIME),
  )
  const other = await holding([[ASSET, 2, 2]], () => new Date(OTHER_TIME))
  return spanDirectories(primary, other)
}

describe('spanDirectories: the assets of the two stores', () => {
  it.each([
    ['has no file for it', undefined],
    ['has an empty file for it', []],
  ])('reads, sizes, and dates an asset of the other store when the primary %s', async (_, held) => {
    const span = await datedStores(held)

    expect(await span.readFile(ASSET)).toEqual(bytes(2, 2))
    expect(await span.byteLengthOf(ASSET)).toBe(2)
    expect(await span.modifiedAt(ASSET)).toBe(OTHER_TIME)
  })

  it('takes an asset that both stores hold from the primary', async () => {
    const span = await datedStores([1, 1, 1])

    expect(await span.readFile(ASSET)).toEqual(bytes(1, 1, 1))
    expect(await span.byteLengthOf(ASSET)).toBe(3)
    expect(await span.modifiedAt(ASSET)).toBe(PRIMARY_TIME)
  })

  it('keeps an empty asset of the primary that the other store lacks as an empty file', async () => {
    const { span } = await twoStores([[ASSET]], [])

    expect(await span.byteLengthOf(ASSET)).toBe(0)
    expect(await span.readFile(ASSET)).toEqual(bytes())
  })

  it('writes an asset to the primary', async () => {
    const { primary, other, span } = await twoStores([], [['assets/bb', 2]])

    await span.writeFile(ASSET, bytes(3))

    expect(await primary.readFile(ASSET)).toEqual(bytes(3))
    expect(await other.readFile(ASSET)).toBeUndefined()
  })

  it('removes both copies of an asset', async () => {
    const { primary, other, span } = await twoStores([[ASSET, 1]], [[ASSET, 2]])

    await span.removeFile(ASSET)

    expect(await primary.readFile(ASSET)).toBeUndefined()
    expect(await other.readFile(ASSET)).toBeUndefined()
  })

  it('lists the assets of both stores, each once', async () => {
    const { span } = await twoStores(
      [
        ['assets/aa', 1],
        ['assets/bb', 1],
      ],
      [
        ['assets/bb', 2],
        ['assets/cc', 2],
      ],
    )

    expect(await namesUnder(span, 'assets')).toEqual(['aa', 'bb', 'cc'])
  })

  it('lists the asset folder when only the other store has one', async () => {
    const { span } = await twoStores([['fresh/a', 1]], [['assets/bb', 2]])

    expect(await namesUnder(span)).toEqual(['assets', 'fresh'])
  })
})
