import { afterEach, describe, expect, it, vi } from 'vitest'
import { packCatalogOf, texturePackOf } from './action-test-support'
import { loadPackSupplies } from './pack-supplies'

const PACK_HASH = 'd'.repeat(64)
const OTHER_HASH = 'e'.repeat(64)
const INSTALLED_PACK = 'pack:vernacular-starter@1.0.0'
const NEWER_PACK = 'pack:vernacular-starter@2.0.0'
const CATALOG_FAILURE = 'The pack could not be read.'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('loadPackSupplies', () => {
  it('gives no pack supplies when the application has no library', async () => {
    expect(await loadPackSupplies(undefined)).toBeUndefined()
  })

  it('accepts the hash of a pack item under another version of the same pack', async () => {
    const supplies = await loadPackSupplies(
      packCatalogOf({ scope: INSTALLED_PACK, contentHash: PACK_HASH }),
    )

    expect(supplies?.({ scope: NEWER_PACK, contentHash: PACK_HASH })).toBe(true)
  })

  it('refuses a hash that no pack item holds', async () => {
    const supplies = await loadPackSupplies(
      packCatalogOf({ scope: INSTALLED_PACK, contentHash: PACK_HASH }),
    )

    expect(supplies?.({ scope: INSTALLED_PACK, contentHash: OTHER_HASH })).toBe(false)
  })

  it('refuses the hash of an item that belongs to the user', async () => {
    const supplies = await loadPackSupplies(
      packCatalogOf({ scope: 'user', contentHash: PACK_HASH }),
    )

    expect(supplies?.({ scope: INSTALLED_PACK, contentHash: PACK_HASH })).toBe(false)
  })

  it('accepts every reference when the catalog of the library fails', async () => {
    const supplies = await loadPackSupplies({
      catalog: () => Promise.reject(new Error(CATALOG_FAILURE)),
      catalogTextures: () => Promise.resolve([]),
    })

    expect(supplies?.({ scope: INSTALLED_PACK, contentHash: OTHER_HASH })).toBe(true)
  })

  it('accepts the hash of a texture that a pack lists, and no other', async () => {
    const reference = { scope: INSTALLED_PACK, contentHash: PACK_HASH } as const

    const supplies = await loadPackSupplies(texturePackOf(reference, { listed: true }))

    expect(supplies?.({ scope: NEWER_PACK, contentHash: PACK_HASH })).toBe(true)
    expect(supplies?.({ scope: INSTALLED_PACK, contentHash: OTHER_HASH })).toBe(false)
  })

  it('accepts every reference when the texture listing of the library fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})

    const supplies = await loadPackSupplies({
      catalog: () => Promise.resolve([]),
      catalogTextures: () => Promise.reject(new Error(CATALOG_FAILURE)),
    })

    expect(supplies?.({ scope: INSTALLED_PACK, contentHash: OTHER_HASH })).toBe(true)
  })

  it('logs one warning with the error when the catalog of the library fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const failure = new Error(CATALOG_FAILURE)

    const supplies = await loadPackSupplies({
      catalog: () => Promise.reject(failure),
      catalogTextures: () => Promise.resolve([]),
    })

    expect(warn).toHaveBeenCalledTimes(1)
    const [sentence, logged] = warn.mock.calls[0] ?? []
    expect(typeof sentence === 'string' && sentence.length > 0).toBe(true)
    expect(logged).toBe(failure)
    expect(supplies?.({ scope: INSTALLED_PACK, contentHash: OTHER_HASH })).toBe(true)
  })

  it('logs no warning when the catalog of the library answers', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    await loadPackSupplies(packCatalogOf({ scope: INSTALLED_PACK, contentHash: PACK_HASH }))

    expect(warn).not.toHaveBeenCalled()
  })

  it('logs no warning when the application has no library', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    await loadPackSupplies(undefined)

    expect(warn).not.toHaveBeenCalled()
  })
})
