import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { LibraryItem } from '../storage'
import { COPY_NAME, SECOND_NAME } from '../session/flows/choose-kept-file-test-kit'
import { IMAGE } from '../session/flows/import-file-test-kit'
import { documentPlacing } from '../session/handle/second-file-test-kit'
import { contentHashOf } from '../storage/zip/zip-test-kit'
import { furnitureItem } from './action-test-support'
import { expectOpenProject, settleForAWhile } from './app-test-support'
import { missingAssetsText } from './asset-report-text'
import { setUpProjectsScreenTests } from './projects-screen-test-support'
import {
  OPEN_AS_NEW,
  chooseInTheDialog,
  openTheTwoFilesDialog,
  portsWithTwoFiles,
} from './two-files-dialog-test-support'

/** What the library of the application lists now. A case sets it before it renders. */
const library = vi.hoisted(() => ({ items: [] as LibraryItem[] }))

vi.mock('./create-asset-library-registry', async () =>
  (await import('./asset-library-test-support')).assetLibraryModule(() =>
    Promise.resolve(library.items),
  ),
)

setUpProjectsScreenTests()
afterEach(() => {
  library.items = []
})

const ABOUT_ASSETS = /of the assets this project uses/

/** An asset that a pack supplies when the library lists it. */
async function packReference() {
  return {
    scope: 'pack:vernacular-starter@1.0.0',
    contentHash: await contentHashOf(IMAGE),
  } as const
}

/** Opens as a new project the second plan file of a project, which places an asset of a pack. */
async function openTheSecondFileWithAPackAsset(): Promise<void> {
  const second = documentPlacing(await packReference(), SECOND_NAME)
  const { ports } = await portsWithTwoFiles('newer-main', second)
  await chooseInTheDialog(await openTheTwoFilesDialog(ports), OPEN_AS_NEW)
  await expectOpenProject(COPY_NAME)
}

describe('The second plan file that places an asset of a pack, opened as a new project', () => {
  it('shows no asset warning when an installed pack supplies the asset', async () => {
    library.items = [furnitureItem(await packReference())]

    await openTheSecondFileWithAPackAsset()

    await settleForAWhile()
    expect(screen.queryByText(ABOUT_ASSETS)).not.toBeInTheDocument()
  })

  it('warns that the asset shows as missing when no pack supplies it', async () => {
    await openTheSecondFileWithAPackAsset()

    expect(await screen.findByText(missingAssetsText(1))).toBeInTheDocument()
  })
})
