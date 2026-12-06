import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { UserEvent } from '@testing-library/user-event'
import type { ReactNode } from 'react'

import { surfaceKey, type LibraryItem, type SurfaceRef } from '../../core'
import { EditorSessionProvider, type EditorSession } from '../../bridge'
import {
  AssetRegistry,
  InMemoryAssetCache,
  UserSource,
  type UserLibraryIndex,
} from '../../session/testing'
import { AssetRegistryProvider } from '../../bridge/react/asset-registry-context'
import { UserAssetSourceProvider } from '../../bridge/react/user-asset-source-context'
import { NotificationProvider, ToastRegion } from '../design-system'
import { ActiveToolContext, type ToolId } from '../tools/active-tool-context'
import { FurniturePlacementProvider } from '../plan/furniture-placement-context'
import { newPaintSession } from '../paint/texture-picker-test-support'

import {
  MID_CENTURY_CHAIR_NAME,
  PACK_SCOPE,
  PACK_TEXTURE,
  libraryItem,
  listingSource,
  stockedRegistry,
} from './library-test-support'
import { LibraryLauncherPanel } from './library-launcher-panel'

const GLB_BYTES = Uint8Array.of(0x67, 0x6c, 0x54, 0x46, 1, 0, 0, 0, 9, 9, 9)
const ZIP_BYTES = Uint8Array.of(0x50, 0x4b, 3, 4)
const IMPORT_ACTION = /import a 3d model/i
const IMPORTED_NAME = 'Mid Century Chair'
const PLACEMENT_HINT = /click the canvas to place/i

function makeUserSource(): UserSource {
  const items: LibraryItem[] = []
  const index: UserLibraryIndex = {
    list: async () => items.slice(),
    add: async (item: LibraryItem) => {
      items.push(item)
    },
  }
  return new UserSource(new InMemoryAssetCache(), index)
}

interface HarnessOptions {
  source?: UserSource | null
  registry?: AssetRegistry
  tool?: ToolId
  setTool?: (tool: ToolId) => void
  /** The surface a texture choice lands on; none by default. */
  selected?: SurfaceRef | null
  /** Leave the surface selection provider out, as a host that never selects a surface would. */
  surfaceSelection?: boolean
}

function withUserSource(source: UserSource | null, panel: ReactNode): ReactNode {
  return source === null ? (
    panel
  ) : (
    <UserAssetSourceProvider source={source}>{panel}</UserAssetSourceProvider>
  )
}

function renderConnectedPanel(options: HarnessOptions = {}): EditorSession {
  const {
    source = null,
    registry = new AssetRegistry([]),
    tool = 'place-furniture',
    setTool = vi.fn(),
    selected = null,
    surfaceSelection = true,
  } = options
  const paint = newPaintSession(selected)
  const { session } = paint
  const wrap = surfaceSelection
    ? paint.wrap
    : (ui: ReactNode) => <EditorSessionProvider session={session}>{ui}</EditorSessionProvider>
  const panel = (
    <AssetRegistryProvider registry={registry}>
      <ActiveToolContext.Provider value={{ tool, setTool }}>
        <FurniturePlacementProvider>
          <LibraryLauncherPanel />
        </FurniturePlacementProvider>
      </ActiveToolContext.Provider>
    </AssetRegistryProvider>
  )
  render(
    <NotificationProvider>
      {wrap(withUserSource(source, panel))}
      <ToastRegion />
    </NotificationProvider>,
  )
  return session
}

async function openPanel(user: UserEvent): Promise<void> {
  await user.click(screen.getByRole('button', { name: 'Library' }))
}

async function chooseShelf(user: UserEvent, name: 'Furniture' | 'Textures'): Promise<void> {
  await user.click(
    within(screen.getByRole('group', { name: 'Shelf' })).getByRole('button', { name }),
  )
}

const SWATCH_NAME = new RegExp(`^${PACK_TEXTURE.name}, `)

function findSwatch(): Promise<HTMLElement> {
  return screen.findByRole('button', { name: SWATCH_NAME })
}

function fileInput(): HTMLInputElement {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]')
  if (input === null) {
    throw new Error('the launcher panel rendered no file input')
  }
  return input
}

async function armTheChair(user: UserEvent): Promise<void> {
  await openPanel(user)
  await user.click(await screen.findByRole('button', { name: MID_CENTURY_CHAIR_NAME }))
}

afterEach(cleanup)

describe('LibraryLauncherPanel import feedback', () => {
  it('announces a successful import and lists the new item without reopening the panel', async () => {
    const user = userEvent.setup()
    const source = makeUserSource()
    renderConnectedPanel({ source, registry: new AssetRegistry([{ kind: 'user', source }]) })
    await openPanel(user)

    await user.upload(fileInput(), new File([GLB_BYTES], `${IMPORTED_NAME}.glb`))

    expect(await screen.findByText(`Imported ${IMPORTED_NAME}`)).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: IMPORTED_NAME })).toBeInTheDocument()
  })

  it('reports a rejected file as an error toast instead of an unhandled rejection', async () => {
    const user = userEvent.setup()
    renderConnectedPanel({ source: makeUserSource() })
    await openPanel(user)

    await user.upload(fileInput(), new File([ZIP_BYTES], 'holiday-photos.glb'))

    expect(await screen.findByRole('alert')).toHaveTextContent(/import failed/i)
  })

  it('disables the import action while no user asset source is available', async () => {
    const user = userEvent.setup()
    renderConnectedPanel()
    await openPanel(user)

    expect(screen.getByRole('button', { name: IMPORT_ACTION })).toBeDisabled()
  })

  it('enables the import action once a user asset source is available', async () => {
    const user = userEvent.setup()
    renderConnectedPanel({ source: makeUserSource() })
    await openPanel(user)

    expect(screen.getByRole('button', { name: IMPORT_ACTION })).toBeEnabled()
  })
})

describe('LibraryLauncherPanel placement hint', () => {
  it('prompts for the canvas click while the place-furniture tool is active', async () => {
    const user = userEvent.setup()
    renderConnectedPanel({ registry: stockedRegistry(), tool: 'place-furniture' })

    await armTheChair(user)

    expect(screen.getByText(PLACEMENT_HINT)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: MID_CENTURY_CHAIR_NAME })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('stays quiet while a tool that does not place is the active one', async () => {
    const user = userEvent.setup()
    renderConnectedPanel({ registry: stockedRegistry(), tool: 'select' })

    await armTheChair(user)

    expect(screen.queryByText(PLACEMENT_HINT)).toBeNull()
    expect(screen.getByRole('button', { name: MID_CENTURY_CHAIR_NAME })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })
})

describe('LibraryLauncherPanel texture shelf', () => {
  const WALL_FACE: SurfaceRef = { kind: 'wall-face', wallId: 'w1', side: 'left' }

  it('choosing a swatch with a wall selected assigns the texture, and undo removes it', async () => {
    const user = userEvent.setup()
    const session = renderConnectedPanel({
      registry: stockedRegistry([PACK_TEXTURE]),
      selected: WALL_FACE,
    })
    await openPanel(user)
    await chooseShelf(user, 'Textures')

    await user.click(await findSwatch())

    expect(session.getProject().paint?.[surfaceKey(WALL_FACE)]).toMatchObject({
      kind: 'tiled-image',
      texture: PACK_TEXTURE.reference,
    })
    expect(await findSwatch()).toHaveAttribute('aria-pressed', 'true')
    session.undo()
    expect(session.getProject().paint?.[surfaceKey(WALL_FACE)]).toBeUndefined()
  })

  it('choosing a swatch does not arm furniture and keeps the active tool', async () => {
    const user = userEvent.setup()
    const setTool = vi.fn()
    renderConnectedPanel({
      registry: stockedRegistry([PACK_TEXTURE]),
      tool: 'place-furniture',
      setTool,
      selected: WALL_FACE,
    })
    await openPanel(user)
    await chooseShelf(user, 'Textures')
    await user.click(await findSwatch())

    await chooseShelf(user, 'Furniture')

    await screen.findByRole('button', { name: MID_CENTURY_CHAIR_NAME })
    expect(setTool).not.toHaveBeenCalled()
    expect(screen.queryByText(PLACEMENT_HINT)).toBeNull()
  })

  it('the Textures shelf lists the textures of the installed packs and none of their models', async () => {
    const user = userEvent.setup()
    renderConnectedPanel({ registry: stockedRegistry([PACK_TEXTURE]) })
    await openPanel(user)
    await screen.findByRole('button', { name: MID_CENTURY_CHAIR_NAME })

    await chooseShelf(user, 'Textures')

    expect(await findSwatch()).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: MID_CENTURY_CHAIR_NAME })).toBeNull()
  })
})

describe('LibraryLauncherPanel without a texture shelf showing', () => {
  it('a closed library, or one on the Furniture shelf, lists no textures and needs no surface selection', async () => {
    const user = userEvent.setup()
    const textures = vi.fn(async () => [PACK_TEXTURE])
    const source = { ...listingSource(PACK_SCOPE, [libraryItem()]), textures }
    renderConnectedPanel({
      registry: new AssetRegistry([{ kind: 'pack', source }]),
      surfaceSelection: false,
    })

    expect(screen.getByRole('button', { name: 'Library' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    await openPanel(user)
    await screen.findByRole('button', { name: MID_CENTURY_CHAIR_NAME })

    expect(textures).not.toHaveBeenCalled()
  })
})
