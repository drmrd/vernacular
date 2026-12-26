import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { LibraryItem } from '../storage'
import { PROJECT_ID, STORED_NAME } from '../session/flows/open-failed-test-kit'
import { documentPlacing } from '../session/handle/second-file-test-kit'
import { furnitureItem } from './action-test-support'
import { expectOpenProject, settleForAWhile } from './app-test-support'
import {
  SNAPSHOT_FILE,
  openTheDialogFromTheCard,
  portsWithARepairableProject,
} from './failed-open-dialog-test-support'
import { setUpProjectsScreenTests } from './projects-screen-test-support'

const PACK_ASSET = { scope: 'pack:vernacular-starter@1.0.0', contentHash: 'e'.repeat(64) } as const

/** What the library of the application lists now. A case sets it before it renders. */
const library = vi.hoisted(() => ({ items: [] as LibraryItem[] }))

vi.mock('./create-asset-library-registry', async () =>
  (await import('./asset-library-test-support')).assetLibraryModule(() =>
    Promise.resolve(library.items),
  ),
)

setUpProjectsScreenTests()

describe('A recovery copy that places an asset of a pack, opened as a new project', () => {
  it('shows no asset warning when an installed pack supplies the asset', async () => {
    library.items = [furnitureItem(PACK_ASSET)]
    const ports = await portsWithARepairableProject()
    const copy = documentPlacing(PACK_ASSET, STORED_NAME)
    await ports.root.writeFile(`${PROJECT_ID}/${SNAPSHOT_FILE}`, copy)
    const { dialog } = await openTheDialogFromTheCard(ports)

    const openAsNew = await within(dialog).findByRole('button', { name: 'Open as a new project' })
    await userEvent.click(openAsNew)

    await expectOpenProject(`${STORED_NAME} (recovery copy)`)
    await settleForAWhile()
    expect(screen.queryByText(/of the assets this project uses/)).not.toBeInTheDocument()
  })
})
