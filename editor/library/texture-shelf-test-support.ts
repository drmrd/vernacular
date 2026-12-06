import { createElement } from 'react'
import { render } from '@testing-library/react'
import { vi } from 'vitest'
import { preferencesForUnits } from '../../core'
import { AssetRegistryProvider } from '../../bridge'
import type { AssetService, TextureItem } from '../../session'
import { AssetRegistry } from '../../session/testing'
import { TextureShelf, type TextureShelfProps } from './texture-shelf'
import { sampleTextures, TEXTURE_PACK_SCOPE } from './texture-test-support'

export const SHELF_UNITS = preferencesForUnits('metric')
export const SHELF_HINT = 'Select a wall, a floor, or a ceiling to apply a texture.'

/** A pack that lists `textures` and answers every byte read with one placeholder byte. */
export function packOf(
  textures: TextureItem[],
  scope: string = TEXTURE_PACK_SCOPE,
): {
  registry: AssetRegistry
  read: ReturnType<typeof vi.fn<(hash: string) => Promise<Uint8Array>>>
} {
  const read = vi.fn(() => Promise.resolve(Uint8Array.of(1)))
  const source = { id: scope, read, textures: () => Promise.resolve(textures) }
  return { registry: new AssetRegistry([{ kind: 'pack', source }]), read }
}

/** Renders the shelf with sample textures by default; give a registry to let swatches read bytes. */
export function renderShelf(
  overrides: Partial<TextureShelfProps> = {},
  registry?: AssetService,
): { onChoose: (item: TextureItem) => void } {
  const onChoose = vi.fn<(item: TextureItem) => void>()
  const shelf = createElement(TextureShelf, {
    listing: { status: 'ready', items: sampleTextures() },
    units: SHELF_UNITS,
    activeTexture: null,
    canApply: true,
    onChoose,
    ...overrides,
  })
  render(registry ? createElement(AssetRegistryProvider, { registry, children: shelf }) : shelf)
  return { onChoose }
}
