import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { TextureItem } from '../../session'
import { installIntersectionObserver } from './intersection-observer-test-support'
import { packOf, renderShelf, SHELF_HINT, SHELF_UNITS } from './texture-shelf-test-support'
import { tileSizeLabel } from './texture-swatch-text'
import {
  packTexture,
  sampleTextures,
  textureItem,
  TEXTURE_PACK_SCOPE,
} from './texture-test-support'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const SQUARE = { width: 500, height: 500 }

function swatchName(item: TextureItem): string {
  return `${item.name}, ${tileSizeLabel(item.tileSize, SHELF_UNITS)}`
}

function swatchGrid(): HTMLElement {
  return screen.getByRole('list')
}

function swatches(): HTMLElement[] {
  return within(swatchGrid()).getAllByRole('button')
}

describe('TextureShelf', () => {
  it('is a labeled section of the library', () => {
    renderShelf()

    expect(screen.getByRole('region', { name: 'Texture library' })).toBeInTheDocument()
  })

  it('lists one swatch per texture, sorted by name', () => {
    const zinc = packTexture('zinc-hash', 'Zinc roofing', SQUARE)
    const oak = packTexture('oak-hash', 'Aged oak', SQUARE)
    const brick = packTexture('brick-hash', 'brick wall', SQUARE)
    renderShelf({ listing: { status: 'ready', items: [zinc, oak, brick] } })

    expect(screen.getAllByRole('listitem')).toHaveLength(3)
    swatches().forEach((swatch, index) => {
      expect(swatch).toHaveAccessibleName(swatchName([oak, brick, zinc][index] as TextureItem))
    })
  })

  it('says the textures are loading while the listing is pending', () => {
    renderShelf({ listing: { status: 'loading' } })

    expect(screen.getByText('Loading textures...')).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('says the library has no textures when the list is empty', () => {
    renderShelf({ listing: { status: 'ready', items: [] } })

    expect(screen.getByText('No textures in the installed packs')).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('says the textures could not be loaded when the listing failed', () => {
    renderShelf({ listing: { status: 'failed' } })

    expect(screen.getByText('Textures could not be loaded')).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('lists the same image from two packs as two swatches', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const shared = { contentHash: 'shared-hash' }
    const first = textureItem({ reference: { scope: 'pack:alpha@1.0.0', ...shared } })
    const second = textureItem({ reference: { scope: 'pack:beta@1.0.0', ...shared } })
    renderShelf({ listing: { status: 'ready', items: [second, first] } })

    expect(swatches()).toHaveLength(2)
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('lists textures of the same name in the order of their packs', () => {
    const beta = textureItem({
      reference: { scope: 'pack:beta@1.0.0', contentHash: 'beta-hash' },
      attribution: 'Beta pack',
    })
    const alpha = textureItem({
      reference: { scope: 'pack:alpha@1.0.0', contentHash: 'alpha-hash' },
      attribution: 'Alpha pack',
    })
    renderShelf({ listing: { status: 'ready', items: [beta, alpha] } })

    const [first, second] = swatches() as [HTMLElement, HTMLElement]

    expect(first).toHaveAccessibleDescription(expect.stringContaining('Alpha pack'))
    expect(second).toHaveAccessibleDescription(expect.stringContaining('Beta pack'))
  })

  it('marks the swatch of the active texture as pressed, matching scope and hash', () => {
    const active = packTexture('brick-hash', 'Red brick', SQUARE)
    const otherScope = textureItem({
      reference: { scope: 'pack:other@1.0.0', contentHash: 'brick-hash' },
      name: 'Red brick copy',
    })
    const otherHash = packTexture('different-hash', 'Red brick variant', SQUARE)
    renderShelf({
      listing: { status: 'ready', items: [active, otherScope, otherHash] },
      activeTexture: { scope: TEXTURE_PACK_SCOPE, contentHash: 'brick-hash' },
    })

    const pressed = within(swatchGrid()).getAllByRole('button', { pressed: true })

    expect(pressed).toHaveLength(1)
    expect(pressed[0]).toHaveAccessibleName(swatchName(active))
  })

  it('marks no swatch as pressed when the surface has no texture', () => {
    renderShelf({ activeTexture: null })

    expect(within(swatchGrid()).queryByRole('button', { pressed: true })).toBeNull()
  })

  it('calls onChoose with the texture of the swatch that is chosen', async () => {
    const { onChoose } = renderShelf()
    const brick = sampleTextures()[1] as TextureItem

    await userEvent.click(screen.getByRole('button', { name: swatchName(brick) }))

    expect(onChoose).toHaveBeenCalledExactlyOnceWith(brick)
  })

  it('shows the hint and disables every swatch when nothing can be applied', async () => {
    const { onChoose } = renderShelf({ canApply: false })

    expect(screen.getByText(SHELF_HINT)).toBeInTheDocument()
    for (const swatch of swatches()) {
      expect(swatch).toHaveAttribute('aria-disabled', 'true')
      expect(swatch).toHaveAccessibleDescription(expect.stringContaining(SHELF_HINT))
      await userEvent.click(swatch)
    }
    expect(onChoose).not.toHaveBeenCalled()
  })

  it('shows no hint when a surface can take a texture', () => {
    renderShelf({ canApply: true })

    expect(screen.queryByText(SHELF_HINT)).toBeNull()
  })

  it('Tab visits the search box first, then the era chips, then every swatch in list order', async () => {
    renderShelf()
    const search = screen.getByRole('searchbox', { name: 'Search textures' })
    const eraChips = within(screen.getByRole('group', { name: 'Era' })).getAllByRole('button')
    const inOrder = [search, ...eraChips, ...swatches()]

    for (const stop of inOrder) {
      await userEvent.tab()
      expect(stop).toHaveFocus()
    }
  })
})

describe('TextureShelf swatch images', () => {
  it('a swatch that is not in view reads no bytes, and reads them once it is', async () => {
    const viewport = installIntersectionObserver()
    const [grass, brick] = sampleTextures() as [TextureItem, TextureItem]
    const { registry, read } = packOf([grass, brick])
    renderShelf({ listing: { status: 'ready', items: [grass, brick] } }, registry)
    const [grassSwatch, brickSwatch] = swatches() as [HTMLElement, HTMLElement]

    await Promise.resolve()
    expect(read).not.toHaveBeenCalled()

    viewport.reveal(grassSwatch)
    await waitFor(() => {
      expect(read).toHaveBeenCalledWith(grass.reference.contentHash)
    })
    expect(read).not.toHaveBeenCalledWith(brick.reference.contentHash)

    viewport.reveal(brickSwatch)
    await waitFor(() => {
      expect(read).toHaveBeenCalledWith(brick.reference.contentHash)
    })
  })

  it('without IntersectionObserver every swatch is in view', async () => {
    const [grass, brick] = sampleTextures() as [TextureItem, TextureItem]
    const { registry, read } = packOf([grass, brick])
    renderShelf({ listing: { status: 'ready', items: [grass, brick] } }, registry)

    await waitFor(() => {
      expect(read).toHaveBeenCalledWith(grass.reference.contentHash)
      expect(read).toHaveBeenCalledWith(brick.reference.contentHash)
    })
  })
})
