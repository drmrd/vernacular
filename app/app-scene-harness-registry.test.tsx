import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { GROUND_GRASS_REFERENCE } from '../core'
import type { AssetService } from '../session'
import { DEFAULT_DRAFTING_BACKDROP } from '../editor/plan/drafting-backdrop'
import { App } from './app'
import { servePublicFiles } from './serve-public-files-test-support'

const seenRegistries = vi.hoisted((): AssetService[] => [])
const seenBackdrops = vi.hoisted((): Array<string | undefined> => [])
const seenRevisits = vi.hoisted((): unknown[] => [])
const seenQualities = vi.hoisted((): unknown[] => [])

vi.mock('../bridge', async (importOriginal) => {
  const original = await importOriginal<typeof import('../bridge')>()
  function RegistryProbe({
    backdrop,
    revisit,
    quality,
  }: {
    backdrop?: string
    revisit?: unknown
    quality?: unknown
  }) {
    seenBackdrops.push(backdrop)
    seenRevisits.push(revisit)
    seenQualities.push(quality)
    seenRegistries.push(original.useAssetRegistry())
    return null
  }
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the export name of the module
  return { ...original, SceneHarnessView: RegistryProbe }
})

const HARNESS_SEARCH = '?fixture=scene-harness'
const GRASS_TILE_SIZE_MM = 2000
const GRASS_PNG_URL = `/packs/vernacular-starter-1.1.1/assets/${GROUND_GRASS_REFERENCE.contentHash}.png`

function lastSeenRegistry(): AssetService {
  const registry = seenRegistries.at(-1)
  if (!registry) throw new Error('the harness has not asked for a registry yet')
  return registry
}

describe('the scene harness in the application', () => {
  let originalAddress = ''
  let fetchSpy: ReturnType<typeof servePublicFiles>

  beforeEach(() => {
    originalAddress = window.location.pathname + window.location.search + window.location.hash
    window.history.replaceState(null, '', `/${HARNESS_SEARCH}`)
    seenRegistries.length = 0
    seenBackdrops.length = 0
    seenRevisits.length = 0
    seenQualities.length = 0
    fetchSpy = servePublicFiles()
    vi.stubGlobal('fetch', fetchSpy)
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    window.history.replaceState(null, '', originalAddress)
  })

  it('gives the harness a registry that resolves and describes the ground grass', async () => {
    render(<App />)
    const registry = lastSeenRegistry()

    await registry.resolve(GROUND_GRASS_REFERENCE)
    const description = await registry.describe(GROUND_GRASS_REFERENCE)

    expect(fetchSpy).toHaveBeenCalledWith(GRASS_PNG_URL)
    expect(description).toMatchObject({
      kind: 'texture',
      tileSize: { width: GRASS_TILE_SIZE_MM, height: GRASS_TILE_SIZE_MM },
    })
  })

  it('keeps the same registry when the application renders again', () => {
    const { rerender } = render(<App />)
    const first = lastSeenRegistry()

    rerender(<App />)

    expect(seenRegistries.length).toBeGreaterThan(1)
    expect(lastSeenRegistry()).toBe(first)
  })

  it('gives the harness the drafting paper color as its backdrop', () => {
    render(<App />)

    expect(seenBackdrops.at(-1)).toBe(DEFAULT_DRAFTING_BACKDROP)
  })

  it('hands the harness the revisit the address names', () => {
    window.history.replaceState(null, '', `/${HARNESS_SEARCH}&scene=shell&revisit=furniture`)

    render(<App />)

    expect(seenRevisits.at(-1)).toEqual({ first: 'shell', other: 'furniture' })
  })

  it('hands the harness no revisit when the address names none', () => {
    window.history.replaceState(null, '', `/${HARNESS_SEARCH}&scene=shell`)

    render(<App />)

    expect(seenRevisits.length).toBeGreaterThan(0)
    expect(seenRevisits.at(-1)).toBeUndefined()
  })

  it('hands the harness the plain quality level the address names', () => {
    window.history.replaceState(null, '', `/${HARNESS_SEARCH}&quality=plain`)

    render(<App />)

    expect(seenQualities.at(-1)).toBe('plain')
  })

  it('hands the harness the full quality level when the address names none', () => {
    render(<App />)

    expect(seenQualities.at(-1)).toBe('full')
  })
})
