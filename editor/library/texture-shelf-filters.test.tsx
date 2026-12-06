import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { TextureItem } from '../../session'
import { DEFAULT_FILTERS } from './library-filter'
import { renderShelf } from './texture-shelf-test-support'
import { textureItem, TEXTURE_PACK_SCOPE } from './texture-test-support'

afterEach(cleanup)

function texture(name: string, eras: string[], styles?: string[]): TextureItem {
  return textureItem({
    reference: { scope: TEXTURE_PACK_SCOPE, contentHash: name },
    name,
    eras,
    ...(styles ? { styles } : {}),
  })
}

const OAK = texture('Oak boards', ['victorian'], ['queen-anne'])
const BRICK = texture('Red brick', ['edwardian'], ['craftsman'])
const TILE = texture('Hexagon tile', ['victorian', 'edwardian'])
const STYLED_AND_PLAIN = [OAK, BRICK, TILE]
const NO_STYLES = [TILE, texture('Lime plaster', ['edwardian'])]

function renderFilteredShelf(items: TextureItem[] = STYLED_AND_PLAIN): void {
  renderShelf({ listing: { status: 'ready', items } })
}

function swatchOf(name: string): HTMLElement | null {
  return screen.queryByRole('button', { name: new RegExp(`^${name},`) })
}

function control(name: string): HTMLElement {
  return screen.getByRole('group', { name })
}

function searchBox(): HTMLElement {
  return screen.getByRole('searchbox', { name: 'Search textures' })
}

describe('TextureShelf filters', () => {
  it('typing in the search narrows the swatches by name', async () => {
    renderFilteredShelf()

    await userEvent.type(searchBox(), 'BRICK')

    expect(swatchOf('Red brick')).toBeInTheDocument()
    expect(swatchOf('Oak boards')).toBeNull()
    expect(swatchOf('Hexagon tile')).toBeNull()
  })

  it('choosing an era keeps the textures of that era, and choosing it again clears it', async () => {
    renderFilteredShelf()
    const victorian = within(control('Era')).getByRole('button', { name: 'victorian' })

    await userEvent.click(victorian)

    expect(victorian).toHaveAttribute('aria-pressed', 'true')
    expect(swatchOf('Oak boards')).toBeInTheDocument()
    expect(swatchOf('Hexagon tile')).toBeInTheDocument()
    expect(swatchOf('Red brick')).toBeNull()

    await userEvent.click(victorian)

    expect(swatchOf('Red brick')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(STYLED_AND_PLAIN.length)
  })

  it('choosing a style keeps the textures of that style', async () => {
    renderFilteredShelf()

    await userEvent.click(within(control('Style')).getByRole('button', { name: 'craftsman' }))

    expect(swatchOf('Red brick')).toBeInTheDocument()
    expect(swatchOf('Oak boards')).toBeNull()
    expect(swatchOf('Hexagon tile')).toBeNull()
  })

  it('offers no Style control when no texture has a style', () => {
    renderFilteredShelf(NO_STYLES)

    expect(control('Era')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Style' })).toBeNull()
  })

  it('shows the search box when every texture shares one era and none has a style', () => {
    renderFilteredShelf([
      texture('Lime plaster', ['edwardian']),
      texture('Oak boards', ['edwardian']),
    ])

    expect(searchBox()).toBeInTheDocument()
    expect(control('Era')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Style' })).toBeNull()
  })

  it('offers no Source control', () => {
    renderFilteredShelf()

    expect(searchBox()).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Source' })).toBeNull()
  })

  it('says No matches, names the active filters, and Clear filters brings the swatches back', async () => {
    renderFilteredShelf()
    await userEvent.type(searchBox(), 'brick')
    await userEvent.click(within(control('Era')).getByRole('button', { name: 'victorian' }))

    expect(screen.getByRole('status')).toHaveTextContent('No matches')
    expect(screen.getByText('Active filters: search "brick", era victorian')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /,/ })).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: /clear filters/i }))

    expect(screen.getAllByRole('listitem')).toHaveLength(STYLED_AND_PLAIN.length)
    expect(searchBox()).toHaveValue('')
  })

  it('renders no empty list when the filters match nothing', async () => {
    renderFilteredShelf()

    await userEvent.type(searchBox(), 'zzz')

    expect(screen.getByRole('status')).toHaveTextContent('No matches')
    expect(screen.queryByRole('list')).toBeNull()
  })

  it('shows the filters a host holds and reports a change to the host', async () => {
    const setFilters = vi.fn()
    renderShelf({
      listing: { status: 'ready', items: STYLED_AND_PLAIN },
      filterState: { filters: { ...DEFAULT_FILTERS, era: 'victorian' }, setFilters },
    })

    expect(swatchOf('Oak boards')).toBeInTheDocument()
    expect(swatchOf('Red brick')).toBeNull()

    await userEvent.click(within(control('Era')).getByRole('button', { name: 'edwardian' }))

    expect(setFilters).toHaveBeenCalledExactlyOnceWith({ ...DEFAULT_FILTERS, era: 'edwardian' })
  })
})
