import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { encodeDocument, type Project } from '../core'
import { SECOND_FILE_NAME } from '../session/handle/second-file-test-kit'
import { createTestPorts, type TestPorts } from '../session/handle/handle-test-kit'
import { storeFolderProject } from '../session/flows/choose-kept-file-test-kit'
import { failPoolWrites, house, IMAGE, MODEL } from '../session/flows/import-file-test-kit'
import {
  PROJECT_ID,
  mixedPaintBytes,
  placeFolderProject,
  placeFolderProjectReferringToImage,
  soundBytes,
} from '../session/flows/open-failed-test-kit'
import { folderRecord } from '../session/projects/rebuild-test-kit'
import { collectReferencedAssets, DirectoryAssetCache, type DirectoryPort } from '../storage'
import { contentHashOf } from '../storage/zip/zip-test-kit'
import { projectOf } from '../tests/fixtures/projects/versions/fixture-documents'
import {
  findTheProjectsPage,
  openProjectName,
  renderAppAt,
  settleForAWhile,
} from './app-test-support'
import { missingAssetsText } from './asset-report-text'
import {
  SNAPSHOT_FILE,
  clickInTheDialog,
  findTheFailedOpenDialog,
  openTheChoice,
} from './failed-open-dialog-test-support'
import { PROJECTS_ADDRESS, durablePortsWith } from './history-navigation-test-support'
import { setUpProjectsScreenTests } from './projects-screen-test-support'
import {
  OPEN_AS_NEW as OPEN_SECOND_AS_NEW,
  chooseInTheDialog,
  openTheTwoFilesDialog,
} from './two-files-dialog-test-support'

/** A library whose pack lists no asset and whose catalog reads, so that a pack asset counts as missing. */
vi.mock('./create-asset-library-registry', async () =>
  (await import('./asset-library-test-support')).assetLibraryModule(() => Promise.resolve([])),
)

setUpProjectsScreenTests()

const OPEN_AS_NEW = 'Open as a new project'
const ABOUT_ASSETS = /of the assets this project uses/
const ONE_NOT_STORED =
  'This browser could not store 1 of the assets this project uses. Its storage may be full. It shows as missing.'
const TWO_NOT_STORED =
  'This browser could not store 2 of the assets this project uses. Its storage may be full. They show as missing.'

/** Puts into the folder those assets of the house that it holds. */
async function holdInFolder(folder: DirectoryPort, assets: readonly Uint8Array[]): Promise<void> {
  const pool = new DirectoryAssetCache(folder)
  for (const bytes of assets) await pool.put(await contentHashOf(bytes), bytes)
}

/** Opens as a new project the one recovery copy of a folder project, which holds `copy`. */
async function openTheRecoveryCopy(copy: Project, held: readonly Uint8Array[]): Promise<void> {
  const ports = await durablePortsWith()
  const folder = await placeFolderProject(ports, mixedPaintBytes())
  await folder.writeFile(SNAPSHOT_FILE, encodeDocument(copy, undefined).bytes)
  await holdInFolder(folder, held)
  const dialog = await openTheDialogOfTheFolderProject(ports)
  await userEvent.click(await within(dialog).findByRole('button', { name: OPEN_AS_NEW }))
}

/** Opens as a new project the second plan file of a folder project, which holds `second`. */
async function openTheSecondFile(second: Project, held: readonly Uint8Array[]): Promise<void> {
  const ports = createTestPorts({ durable: true })
  const folder = await storeFolderProject(ports, 'newer-main')
  await folder.writeFile(SECOND_FILE_NAME, encodeDocument(second, undefined).bytes)
  await holdInFolder(folder, held)
  const secondFile = { name: SECOND_FILE_NAME, read: 'second' } as const
  await ports.index.put(folderRecord(PROJECT_ID, { secondFile }))
  const dialog = await openTheTwoFilesDialog(ports)
  failPoolWrites(ports)
  await chooseInTheDialog(dialog, OPEN_SECOND_AS_NEW)
}

/** From now on the pool rejects writes. Opens the dialog of the only project on the page. */
async function openTheDialogOfTheFolderProject(ports: TestPorts): Promise<HTMLElement> {
  failPoolWrites(ports)
  renderAppAt(ports, PROJECTS_ADDRESS)
  const page = await findTheProjectsPage()
  await userEvent.click(await within(page).findByRole('link'))
  return findTheFailedOpenDialog()
}

/** The warnings about assets that show once the new project is open, in the order of their text. */
async function assetWarnings(): Promise<(string | null)[]> {
  expect(await openProjectName()).toBeTruthy()
  await screen.findAllByText(ABOUT_ASSETS)
  await settleForAWhile()
  return screen
    .getAllByText(ABOUT_ASSETS)
    .map((warning) => warning.textContent)
    .sort()
}

describe.each([
  { source: 'a recovery copy', open: openTheRecoveryCopy },
  { source: 'the second plan file', open: openTheSecondFile },
])('opening $source of a folder project when the browser stores no asset', ({ open }) => {
  it('says that the assets of the folder were not stored, not that they were not found', async () => {
    const { project } = await house()

    await open(project, [MODEL, IMAGE])

    expect(await assetWarnings()).toEqual([TWO_NOT_STORED])
  })

  it('counts an asset that the folder lacks apart from one that was not stored', async () => {
    const { project } = await house()

    await open(project, [IMAGE])

    expect(await assetWarnings()).toEqual([ONE_NOT_STORED, missingAssetsText(1)])
  })
})

describe('opening a repaired copy of a folder project when the browser stores no asset', () => {
  it('counts the asset of the folder that was not stored apart from those that it lacks', async () => {
    const ports = await durablePortsWith()
    const { folder } = await placeFolderProjectReferringToImage(ports)
    await holdInFolder(folder, [IMAGE])
    const needed = collectReferencedAssets(projectOf(soundBytes()))
    const lacked = new Set(needed.map((reference) => reference.contentHash)).size - 1
    const dialog = await openTheDialogOfTheFolderProject(ports)

    await clickInTheDialog(await openTheChoice(dialog), OPEN_AS_NEW)

    expect(await assetWarnings()).toEqual([ONE_NOT_STORED, missingAssetsText(lacked)])
  })
})
