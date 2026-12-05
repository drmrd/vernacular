import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { STORED_NAME } from '../session/flows/open-failed-test-kit'
import { expectOpenProject, renderAppAt, settleForAWhile, storedIds } from './app-test-support'
import { missingAssetsText } from './open-failure-text'
import {
  FILE_TITLE,
  changeTheSnapshot,
  clickInTheDialog,
  closeTheDialog,
  filesOfTheRepairableProject,
  findTheFailedOpenDialog,
  openTheDialogFromTheCard,
  portsWithACopyLackingAnAsset,
  portsWithRecoveryCopies,
} from './failed-open-dialog-test-support'
import { FIRST_ID, PROJECTS_ADDRESS, durablePortsWith } from './history-navigation-test-support'
import {
  dropOnThePage,
  setUpProjectsScreenTests,
  showThePageOn,
  textOfTheCards,
} from './projects-screen-test-support'

const HEADING = 'Recovery copies'
const OPEN_AS_NEW = 'Open as a new project'
const DOES_NOT_OPEN = 'This copy does not open.'
const COPY_CHANGED_WARNING = 'The copy changed after the list was read. The list is read again.'
const STORAGE_CAUSE = 'The storage did not answer.'

/** A library whose pack lists no asset and whose catalog reads, so that a pack asset counts as missing. */
vi.mock('./create-asset-library-registry', async () => {
  const { AssetRegistry, InMemoryAssetCache, UserSource } = await import('../storage')
  const userIndex = { list: () => Promise.resolve([]), add: () => Promise.resolve() }
  const packSource = {
    id: 'pack',
    read: () => Promise.resolve(undefined),
    list: () => Promise.resolve([]),
  }
  return {
    createAssetLibrary: () => ({
      registry: new AssetRegistry([{ kind: 'pack', source: packSource }]),
      userSource: new UserSource(new InMemoryAssetCache(), userIndex),
    }),
  }
})

setUpProjectsScreenTests()

/** The line of each copy of the list under its heading, in the order that the dialog shows them. */
async function linesOfTheCopies(dialog: HTMLElement): Promise<HTMLElement[]> {
  const heading = await within(dialog).findByRole('heading', { name: HEADING })
  const list = heading.closest('section')
  if (list === null) {
    throw new Error('The heading of the recovery copies has no list around it')
  }
  return waitFor(() => {
    const lines = within(list).getAllByRole('listitem')
    expect(lines.length).toBeGreaterThan(0)
    return lines
  })
}

describe('The recovery copies of the failed-open dialog on the Projects page', () => {
  it('lists the copies of the project at the start and opens one as a new project', async () => {
    const ports = await portsWithRecoveryCopies()
    const filesBefore = await filesOfTheRepairableProject(ports)
    const idsBefore = await storedIds(ports)
    const rendered = renderAppAt(ports, '')
    const dialog = await findTheFailedOpenDialog()

    const lines = await linesOfTheCopies(dialog)

    expect(lines).toHaveLength(2)
    const [snapshot, backup] = lines as [HTMLElement, HTMLElement]
    expect(snapshot).toHaveTextContent(/, from /)
    expect(within(snapshot).getByRole('button', { name: OPEN_AS_NEW })).toBeEnabled()
    expect(backup).toHaveTextContent(/, from /)
    expect(backup).toHaveTextContent(DOES_NOT_OPEN)
    expect(within(backup).queryByRole('button')).toBeNull()

    await clickInTheDialog(snapshot, OPEN_AS_NEW)

    await expectOpenProject(`${STORED_NAME} (recovery copy)`)
    await showThePageOn(rendered.bar)
    expect(await textOfTheCards()).toHaveLength(2)
    expect((await storedIds(ports)).length - idsBefore.length).toBe(1)
    expect(await filesOfTheRepairableProject(ports)).toEqual(filesBefore)
  })

  it('lists the copies after a click on the card that did not open', async () => {
    const { dialog } = await openTheDialogFromTheCard(await portsWithRecoveryCopies())

    expect(await linesOfTheCopies(dialog)).toHaveLength(2)
    expect(within(dialog).getByRole('button', { name: OPEN_AS_NEW })).toBeVisible()
  })

  it('shows no list for a file that did not import', async () => {
    renderAppAt(await durablePortsWith(FIRST_ID), PROJECTS_ADDRESS)

    await dropOnThePage(new File(['not a project'], 'broken.building'))

    const dialog = await findTheFailedOpenDialog(FILE_TITLE)
    await settleForAWhile()
    expect(within(dialog).queryByRole('heading', { name: HEADING })).toBeNull()
  })

  it('shows no list when the storage did not answer', async () => {
    const ports = await portsWithRecoveryCopies()
    vi.spyOn(ports.workspace, 'read').mockRejectedValueOnce(new Error('disk fault'))
    renderAppAt(ports, '')

    const dialog = await findTheFailedOpenDialog()
    await settleForAWhile()

    expect(within(dialog).getByRole('button', { name: 'Try again' })).toBeVisible()
    expect(within(dialog).queryByRole('heading', { name: HEADING })).toBeNull()
  })

  it('shows no list in the dialog of a dropped file after a stored project did not open', async () => {
    renderAppAt(await portsWithRecoveryCopies(), '')
    await linesOfTheCopies(await findTheFailedOpenDialog())
    await closeTheDialog()

    await dropOnThePage(new File(['not a project'], 'broken.building'))

    const dialog = await findTheFailedOpenDialog(FILE_TITLE)
    await settleForAWhile()
    expect(within(dialog).queryByRole('heading', { name: HEADING })).toBeNull()
  })

  it('shows the failure of a try when a storage fault stops the open of a copy', async () => {
    const ports = await portsWithRecoveryCopies()
    const idsBefore = await storedIds(ports)
    const { dialog } = await openTheDialogFromTheCard(ports)
    const [snapshot] = await linesOfTheCopies(dialog)
    vi.spyOn(ports.workspace, 'readRecoveryCopy').mockRejectedValue(new Error('disk fault'))

    await clickInTheDialog(snapshot!, OPEN_AS_NEW)

    expect(await findTheFailedOpenDialog()).toHaveTextContent(STORAGE_CAUSE)
    expect(await storedIds(ports)).toEqual(idsBefore)
  })

  it('reads the list again and warns when the copy changed', async () => {
    const ports = await portsWithRecoveryCopies()
    const idsBefore = await storedIds(ports)
    const { dialog } = await openTheDialogFromTheCard(ports)
    const [snapshot] = await linesOfTheCopies(dialog)
    await changeTheSnapshot(ports)

    await clickInTheDialog(snapshot!, OPEN_AS_NEW)

    expect(await screen.findByText(COPY_CHANGED_WARNING)).toBeInTheDocument()
    await waitFor(async () => {
      const [changed] = await linesOfTheCopies(dialog)
      expect(changed).toHaveTextContent(DOES_NOT_OPEN)
    })
    expect(within(dialog).getByRole('button', { name: 'Close' })).toHaveFocus()
    expect(await storedIds(ports)).toEqual(idsBefore)
  })

  it('warns about the assets that the copy lacks', async () => {
    const { dialog } = await openTheDialogFromTheCard(await portsWithACopyLackingAnAsset())
    const [snapshot] = await linesOfTheCopies(dialog)

    await clickInTheDialog(snapshot!, OPEN_AS_NEW)

    expect(await screen.findByText(missingAssetsText(1))).toBeInTheDocument()
  })

  it('opens once on a double click', async () => {
    const ports = await portsWithRecoveryCopies()
    const idsBefore = await storedIds(ports)
    const { dialog } = await openTheDialogFromTheCard(ports)
    const [snapshot] = await linesOfTheCopies(dialog)

    await userEvent.dblClick(within(snapshot!).getByRole('button', { name: OPEN_AS_NEW }))

    await expectOpenProject(`${STORED_NAME} (recovery copy)`)
    await settleForAWhile()
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect((await storedIds(ports)).length - idsBefore.length).toBe(1)
  })
})
