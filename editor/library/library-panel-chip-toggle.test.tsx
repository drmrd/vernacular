import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { AssetRegistry } from '../../session/testing'
import { AssetRegistryProvider } from '../../bridge/react/asset-registry-context'

import { PACK_SCOPE, libraryItem, listingSource } from './library-test-support'
import { LibraryPanel } from './library-panel'

const EAMES_NAME = 'Eames chair'
const OAK_NAME = 'Oak table'

function renderTwoEras(): void {
  const items = [
    libraryItem({
      name: EAMES_NAME,
      eras: ['mid-century'],
      styles: ['mid-century-modern'],
      reference: { scope: PACK_SCOPE, contentHash: 'p1' },
    }),
    libraryItem({
      name: OAK_NAME,
      eras: ['victorian'],
      styles: ['queen-anne'],
      reference: { scope: PACK_SCOPE, contentHash: 'p2' },
    }),
  ]
  const registry = new AssetRegistry([{ kind: 'pack', source: listingSource(PACK_SCOPE, items) }])
  render(
    <AssetRegistryProvider registry={registry}>
      <LibraryPanel onPick={() => undefined} onImport={() => undefined} />
    </AssetRegistryProvider>,
  )
}

afterEach(cleanup)

describe('LibraryPanel era and style chips', () => {
  it('shows every era again when the active era chip is chosen a second time', async () => {
    const user = userEvent.setup()
    renderTwoEras()
    const chip = await screen.findByRole('button', { name: 'mid-century' })
    await user.click(chip)
    expect(screen.queryByRole('button', { name: OAK_NAME })).toBeNull()

    await user.click(chip)

    expect(chip).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'All eras' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: EAMES_NAME })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: OAK_NAME })).toBeInTheDocument()
  })

  it('shows every style again when the active style chip is chosen a second time', async () => {
    const user = userEvent.setup()
    renderTwoEras()
    const chip = await screen.findByRole('button', { name: 'mid-century-modern' })
    await user.click(chip)
    expect(screen.queryByRole('button', { name: OAK_NAME })).toBeNull()

    await user.click(chip)

    expect(chip).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'All styles' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: EAMES_NAME })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: OAK_NAME })).toBeInTheDocument()
  })
})
