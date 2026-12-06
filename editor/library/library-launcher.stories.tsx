import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent } from 'storybook/test'
import { AssetRegistry, PackSource, createFetchPackReader } from '../../session/testing'
import { AssetRegistryProvider } from '../../bridge/react/asset-registry-context'
import { packHandlers } from '../../session/testing/pack-handlers'
import { preferencesForUnits } from '../../core'
import { LibraryLauncher } from './library-launcher'
import { TextureShelf } from './texture-shelf'
import { sampleTextures } from './texture-test-support'
import type { LibraryFilterState } from './use-filter-state'

// LibraryLauncher is the docked disclosure for the furniture library: a trigger
// that toggles the LibraryPanel open, staying open while the user places items.
// The story mocks the pack manifest (ADR-0110) so opening the launcher lists a
// representative catalog without a real network read.
const BASE = '/packs/vernacular-starter-1.1.1'
const MID_CENTURY_CHAIR = 'Mid-century chair'

function fetchBackedRegistry(): AssetRegistry {
  return new AssetRegistry([
    {
      kind: 'pack',
      source: new PackSource(createFetchPackReader(BASE, globalThis.fetch.bind(globalThis))),
    },
  ])
}

const TEXTURES = (filterState: LibraryFilterState): ReactElement => (
  <TextureShelf
    listing={{ status: 'ready', items: sampleTextures() }}
    units={preferencesForUnits('metric')}
    activeTexture={null}
    canApply={false}
    onChoose={() => {}}
    filterState={filterState}
  />
)

const meta: Meta<typeof LibraryLauncher> = {
  title: 'Editor/Library Launcher',
  component: LibraryLauncher,
  tags: ['autodocs'],
  render: () => (
    <AssetRegistryProvider registry={fetchBackedRegistry()}>
      <LibraryLauncher onPick={() => {}} onImport={() => {}} textures={TEXTURES} />
    </AssetRegistryProvider>
  ),
}

export default meta

type Story = StoryObj<typeof LibraryLauncher>

export const Default: Story = {
  parameters: {
    msw: {
      handlers: packHandlers({
        base: BASE,
        assets: [{ contentHash: 'a'.repeat(64), name: MID_CENTURY_CHAIR }],
      }),
    },
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await userEvent.click(screen.getByRole('button', { name: 'Library' }))
    await expect(await screen.findByRole('button', { name: MID_CENTURY_CHAIR })).toBeInTheDocument()
  },
}

export const Textures: Story = {
  parameters: {
    msw: {
      handlers: packHandlers({ base: BASE, assets: [] }),
    },
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await userEvent.click(screen.getByRole('button', { name: 'Library' }))
    await userEvent.click(screen.getByRole('button', { name: 'Textures' }))
    const swatches = within(screen.getByRole('region', { name: 'Texture library' })).getAllByRole(
      'button',
      { name: /, \d/ },
    )
    await expect(swatches).toHaveLength(sampleTextures().length)
  },
}
