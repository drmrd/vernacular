import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Project } from '../core'
import { planFileBytes } from '../core/model/shared-floor-id-test-support'
import { storeFolderProject } from '../session/flows/choose-kept-file-test-kit'
import {
  archiveWithImage,
  failPoolWrites,
  houseWithSharedFloorId,
  IMAGE,
} from '../session/flows/import-file-test-kit'
import {
  PROJECT_ID,
  mixedPaintBytes,
  placeFolderProject,
} from '../session/flows/open-failed-test-kit'
import type { TestPorts } from '../session/handle/handle-test-kit'
import { SECOND_FILE_NAME } from '../session/handle/second-file-test-kit'
import { folderRecord } from '../session/projects/rebuild-test-kit'
import { DirectoryAssetCache, type DirectoryPort } from '../storage'
import { contentHashOf } from '../storage/zip/zip-test-kit'
import {
  findTheProjectsPage,
  openProjectName,
  renderAppAt,
  settleForAWhile,
} from './app-test-support'
import {
  SNAPSHOT_FILE,
  clickInTheDialog,
  findTheFailedOpenDialog,
} from './failed-open-dialog-test-support'
import { PROJECTS_ADDRESS, durablePortsWith } from './history-navigation-test-support'
import { dropOnThePage, setUpProjectsScreenTests } from './projects-screen-test-support'
import {
  OPEN_AS_NEW as OPEN_SECOND_AS_NEW,
  chooseInTheDialog,
  openTheTwoFilesDialog,
} from './two-files-dialog-test-support'

setUpProjectsScreenTests()

const ONE_NOT_STORED =
  'This browser could not store 1 of the assets this project uses. Its storage may be full. It shows as missing.'
const FLOORS_HAD_ONE_ID =
  'Floors of this project had the same ID. Each one has its own ID now, and all of them are kept.'
const NOTICE_OF_EITHER = /assets this project uses|had the same ID/

/** Puts the image of the house into the pool of the folder. */
async function holdImage(folder: DirectoryPort): Promise<void> {
  await new DirectoryAssetCache(folder).put(await contentHashOf(IMAGE), IMAGE)
}

async function dropTheArchive(ports: TestPorts, project: Project): Promise<void> {
  const bytes = await archiveWithImage(project)
  failPoolWrites(ports)
  renderAppAt(ports, PROJECTS_ADDRESS)
  await dropOnThePage(new File([bytes.slice().buffer], 'house.building'))
}

async function openTheRecoveryCopy(ports: TestPorts, project: Project): Promise<void> {
  const folder = await placeFolderProject(ports, mixedPaintBytes())
  await folder.writeFile(SNAPSHOT_FILE, planFileBytes(project))
  await holdImage(folder)
  failPoolWrites(ports)
  renderAppAt(ports, PROJECTS_ADDRESS)
  await userEvent.click(await within(await findTheProjectsPage()).findByRole('link'))
  const dialog = await findTheFailedOpenDialog()
  await within(dialog).findByRole('button', { name: 'Open as a new project' })
  await clickInTheDialog(dialog, 'Open as a new project')
}

async function openTheSecondFile(ports: TestPorts, project: Project): Promise<void> {
  const folder = await storeFolderProject(ports, 'newer-main')
  await folder.writeFile(SECOND_FILE_NAME, planFileBytes(project))
  await holdImage(folder)
  const secondFile = { name: SECOND_FILE_NAME, read: 'second' } as const
  await ports.index.put(folderRecord(PROJECT_ID, { secondFile }))
  const dialog = await openTheTwoFilesDialog(ports)
  failPoolWrites(ports)
  await chooseInTheDialog(dialog, OPEN_SECOND_AS_NEW)
}

describe('a project whose floors share an id and whose image the browser does not store', () => {
  it.each([
    { source: 'an import', open: dropTheArchive },
    { source: 'a recovery copy opened as a new project', open: openTheRecoveryCopy },
    { source: 'a second plan file opened as a new project', open: openTheSecondFile },
  ])('$source shows the notice about the floors and the one about the image', async ({ open }) => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { project } = await houseWithSharedFloorId()

    await open(await durablePortsWith(), project)

    expect(await openProjectName()).toContain(project.meta.name)
    await screen.findByText(ONE_NOT_STORED)
    await settleForAWhile()
    const shown = screen.getAllByText(NOTICE_OF_EITHER).map((notice) => notice.textContent)
    expect(shown.sort()).toEqual([FLOORS_HAD_ONE_ID, ONE_NOT_STORED])
  })
})
