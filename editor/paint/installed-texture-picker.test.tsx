/**
 * Tests the hosted picker, which reads the installed texture listing from the
 * asset registry. While the listing loads it shows no choice as checked and
 * never calls the current texture unavailable.
 */
import { describe, it, expect, afterEach, vi } from 'vitest'
import { act, render, screen, cleanup } from '@testing-library/react'
import { colorFromHex, tiledImageTreatment, type AssetReference, type SurfaceRef } from '../../core'
import { AssetRegistryProvider } from '../../bridge'
import type { TextureItem } from '../../session'
import { AssetRegistry } from '../../session/testing'
import { InstalledTexturePicker } from './texture-picker'
import { BRICK, GRASS } from './texture-picker-test-support'

const REF: SurfaceRef = { kind: 'wall-face', wallId: 'wall-1', side: 'left' }
const TINT = colorFromHex('#9aa583')
const REMOVED = { scope: BRICK.reference.scope, contentHash: 'removed-hash' }

afterEach(cleanup)

interface PendingListing {
  finish: (textures: TextureItem[]) => Promise<void>
}

/** Renders the installed-texture picker while the pack's texture listing is still pending. */
function renderWhileListing(current: AssetReference): PendingListing {
  let resolveListing: (textures: TextureItem[]) => void = () => undefined
  const listing = new Promise<TextureItem[]>((resolve) => {
    resolveListing = resolve
  })
  const registry = new AssetRegistry([
    {
      kind: 'pack',
      source: { id: BRICK.reference.scope, read: async () => undefined, textures: () => listing },
    },
  ])
  render(
    <AssetRegistryProvider registry={registry}>
      <InstalledTexturePicker
        surface={REF}
        treatment={tiledImageTreatment(current, { tint: TINT })}
        dispatch={vi.fn()}
      />
    </AssetRegistryProvider>,
  )
  return {
    finish: (textures) =>
      act(async () => {
        resolveListing(textures)
        await listing
      }),
  }
}

function registryOf(textures: () => Promise<TextureItem[]>): AssetRegistry {
  return new AssetRegistry([
    { kind: 'pack', source: { id: BRICK.reference.scope, read: async () => undefined, textures } },
  ])
}

function pickerOn(registry: AssetRegistry) {
  return (
    <AssetRegistryProvider registry={registry}>
      <InstalledTexturePicker
        surface={REF}
        treatment={tiledImageTreatment(REMOVED, { tint: TINT })}
        dispatch={vi.fn()}
      />
    </AssetRegistryProvider>
  )
}

describe('InstalledTexturePicker', () => {
  it('does not call the current texture unavailable while the listing is still loading', async () => {
    renderWhileListing(BRICK.reference)
    await act(async () => undefined)

    expect(screen.queryByRole('radio', { name: 'Unavailable image' })).not.toBeInTheDocument()
    expect(screen.queryAllByRole('radio', { checked: true })).toHaveLength(0)
  })

  it('checks the current texture once the listing includes it', async () => {
    const listing = renderWhileListing(BRICK.reference)

    await listing.finish([GRASS, BRICK])

    expect(screen.getByRole('radio', { name: 'Red brick' })).toBeChecked()
    expect(screen.queryByRole('radio', { name: 'Unavailable image' })).not.toBeInTheDocument()
  })

  it('offers the checked Unavailable image choice once the listing lacks the current texture', async () => {
    const listing = renderWhileListing(REMOVED)

    await listing.finish([GRASS, BRICK])

    expect(screen.getByRole('radio', { name: 'Unavailable image' })).toBeChecked()
  })

  it('shows no Unavailable image choice while a newly given registry is still listing', async () => {
    const { rerender } = render(pickerOn(registryOf(async () => [GRASS, BRICK])))
    await act(async () => undefined)
    expect(screen.getByRole('radio', { name: 'Unavailable image' })).toBeChecked()

    rerender(pickerOn(registryOf(() => new Promise<TextureItem[]>(() => undefined))))
    await act(async () => undefined)

    expect(screen.queryByRole('radio', { name: 'Unavailable image' })).not.toBeInTheDocument()
    expect(screen.queryAllByRole('radio', { checked: true })).toHaveLength(0)
  })
})
