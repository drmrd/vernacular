import { memo, type ReactNode } from 'react'
import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AssetRegistry } from '../../session/testing'
import { AssetRegistryProvider } from '../../bridge/react/asset-registry-context'
import {
  MID_CENTURY_CHAIR_NAME,
  PACK_TEXTURE,
  VICTORIAN_TABLE_NAME,
  searchBox,
  stockedRegistry,
} from './library-test-support'
import { SHELF_UNITS } from './texture-shelf-test-support'
import { LibraryLauncher } from './library-launcher'
import { TextureShelf, type TextureShelfProps } from './texture-shelf'
import type { LibraryFilterState } from './use-filter-state'

const SEARCH_TERM = 'chair'
const TEXTURE_SEARCH_TERM = 'grass'

const MemoTextureShelf = memo(TextureShelf)

function shelfProps(filterState: LibraryFilterState): TextureShelfProps {
  return {
    listing: { status: 'ready', items: [PACK_TEXTURE] },
    units: SHELF_UNITS,
    activeTexture: null,
    canApply: true,
    onChoose: vi.fn(),
    filterState,
  }
}

function renderLauncher(
  registry: AssetRegistry = new AssetRegistry([]),
  textures: (filterState: LibraryFilterState) => ReactNode = (filterState) => (
    <TextureShelf {...shelfProps(filterState)} />
  ),
): void {
  render(
    <AssetRegistryProvider registry={registry}>
      <LibraryLauncher onPick={vi.fn()} onImport={vi.fn()} textures={textures} />
    </AssetRegistryProvider>,
  )
}

function libraryTrigger(): HTMLElement {
  return screen.getByRole('button', { name: 'Library' })
}

function shelfChoice(name: 'Furniture' | 'Textures'): HTMLElement {
  return within(screen.getByRole('group', { name: 'Shelf' })).getByRole('button', { name })
}

function textureSearchBox(): HTMLElement {
  return screen.getByRole('searchbox', { name: /search textures/i })
}

afterEach(cleanup)

describe('LibraryLauncher', () => {
  it('is closed by default with the panel hidden', () => {
    renderLauncher()

    expect(libraryTrigger()).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('region', { name: /furniture library/i })).toBeNull()
  })

  it('opens the panel when the trigger is clicked', async () => {
    const user = userEvent.setup()
    renderLauncher()

    await user.click(libraryTrigger())

    expect(libraryTrigger()).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('region', { name: /furniture library/i })).toBeInTheDocument()
  })

  it('closes the panel again when the trigger is clicked a second time', async () => {
    const user = userEvent.setup()
    renderLauncher()

    await user.click(libraryTrigger())
    await user.click(libraryTrigger())

    expect(libraryTrigger()).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('region', { name: /furniture library/i })).toBeNull()
  })

  it('the launcher button is named Library', () => {
    renderLauncher()

    expect(screen.getByRole('button', { name: 'Library' })).toHaveAttribute(
      'aria-haspopup',
      'dialog',
    )
    expect(screen.queryByRole('button', { name: 'Furniture' })).toBeNull()
  })

  it('opens on the Furniture shelf', async () => {
    const user = userEvent.setup()
    renderLauncher()

    await user.click(libraryTrigger())

    expect(shelfChoice('Furniture')).toHaveAttribute('aria-pressed', 'true')
    expect(shelfChoice('Textures')).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('region', { name: /furniture library/i })).toBeInTheDocument()
  })

  it('the Textures shelf shows the texture library and not the furniture library', async () => {
    const user = userEvent.setup()
    renderLauncher()
    await user.click(libraryTrigger())

    await user.click(shelfChoice('Textures'))

    expect(screen.getByRole('region', { name: 'Texture library' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: /furniture library/i })).toBeNull()
  })

  it('routes the library trigger through the Button primitive', () => {
    renderLauncher()

    expect(libraryTrigger()).toHaveClass('ds-button')
  })
})

describe('LibraryLauncher browsing state', () => {
  it('keeps the typed search term when the panel is closed and reopened', async () => {
    const user = userEvent.setup()
    renderLauncher(stockedRegistry())
    await user.click(libraryTrigger())
    await screen.findByRole('button', { name: MID_CENTURY_CHAIR_NAME })
    await user.type(searchBox(), SEARCH_TERM)

    await user.click(libraryTrigger())
    await user.click(libraryTrigger())

    expect(await screen.findByRole('searchbox', { name: /search furniture/i })).toHaveValue(
      SEARCH_TERM,
    )
  })

  it('keeps a chosen era narrowing the grid when the panel is closed and reopened', async () => {
    const user = userEvent.setup()
    renderLauncher(stockedRegistry())
    await user.click(libraryTrigger())
    await screen.findByRole('button', { name: MID_CENTURY_CHAIR_NAME })
    await user.click(screen.getByRole('button', { name: 'victorian' }))

    await user.click(libraryTrigger())
    await user.click(libraryTrigger())

    expect(await screen.findByRole('button', { name: VICTORIAN_TABLE_NAME })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: MID_CENTURY_CHAIR_NAME })).toBeNull()
  })
})

describe('LibraryLauncher shelves', () => {
  it('the Furniture shelf lists the models of a pack and none of its textures', async () => {
    const user = userEvent.setup()
    renderLauncher(stockedRegistry([PACK_TEXTURE]))

    await user.click(libraryTrigger())

    expect(await screen.findByRole('button', { name: MID_CENTURY_CHAIR_NAME })).toBeInTheDocument()
    expect(screen.queryByText(PACK_TEXTURE.name)).toBeNull()
  })

  it('the Textures shelf shows the texture listing it is given and none of the furniture', async () => {
    const user = userEvent.setup()
    renderLauncher(stockedRegistry([PACK_TEXTURE]))
    await user.click(libraryTrigger())
    await screen.findByRole('button', { name: MID_CENTURY_CHAIR_NAME })

    await user.click(shelfChoice('Textures'))

    expect(screen.getByText(PACK_TEXTURE.name)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: MID_CENTURY_CHAIR_NAME })).toBeNull()
  })

  it('shows the shelf when the render function returns a memo-wrapped shelf', async () => {
    const user = userEvent.setup()
    renderLauncher(new AssetRegistry([]), (filterState) => (
      <MemoTextureShelf {...shelfProps(filterState)} />
    ))
    await user.click(libraryTrigger())

    await user.click(shelfChoice('Textures'))

    expect(screen.getByRole('region', { name: 'Texture library' })).toBeInTheDocument()
    expect(screen.getByText(PACK_TEXTURE.name)).toBeInTheDocument()
  })

  it('the chosen shelf and the filters of each shelf survive a close', async () => {
    const user = userEvent.setup()
    renderLauncher(stockedRegistry([PACK_TEXTURE]))
    await user.click(libraryTrigger())
    await screen.findByRole('button', { name: MID_CENTURY_CHAIR_NAME })
    await user.type(searchBox(), SEARCH_TERM)
    await user.click(shelfChoice('Textures'))
    await user.type(textureSearchBox(), TEXTURE_SEARCH_TERM)

    await user.click(libraryTrigger())
    await user.click(libraryTrigger())

    expect(shelfChoice('Textures')).toHaveAttribute('aria-pressed', 'true')
    expect(textureSearchBox()).toHaveValue(TEXTURE_SEARCH_TERM)
    await user.click(shelfChoice('Furniture'))
    expect(await screen.findByRole('searchbox', { name: /search furniture/i })).toHaveValue(
      SEARCH_TERM,
    )
  })
})
