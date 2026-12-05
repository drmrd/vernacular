import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { STORED_NAME } from '../session/flows/open-failed-test-kit'
import { expectOpenProject, renderAppAt, settleForAWhile, storedIds } from './app-test-support'
import {
  FILE_TITLE,
  clickInTheDialog,
  closeTheDialog,
  filesOfTheRepairableProject,
  findTheFailedOpenDialog,
  openTheDialogFromTheCard,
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
const STORAGE_CAUSE = 'The storage did not answer.'

setUpProjectsScreenTests()

/** The line of each copy of the list, in the order that the dialog shows them. */
async function linesOfTheCopies(dialog: HTMLElement): Promise<HTMLElement[]> {
  await within(dialog).findByRole('heading', { name: HEADING })
  return waitFor(() => {
    const lines = within(dialog)
      .queryAllByRole('listitem')
      .filter((item) => item.textContent?.includes(', from '))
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

    const [snapshot, backup] = await linesOfTheCopies(dialog)

    expect(await linesOfTheCopies(dialog)).toHaveLength(2)
    expect(snapshot).toHaveTextContent(/, from /)
    expect(within(snapshot!).getByRole('button', { name: OPEN_AS_NEW })).toBeEnabled()
    expect(backup).toHaveTextContent(/, from /)
    expect(backup).toHaveTextContent(DOES_NOT_OPEN)
    expect(within(backup!).queryByRole('button')).toBeNull()

    await clickInTheDialog(snapshot!, OPEN_AS_NEW)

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
