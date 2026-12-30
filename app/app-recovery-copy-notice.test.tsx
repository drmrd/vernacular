import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { failSnapshotWrites } from '../session/handle/failed-snapshot-test-kit'
import { storedProject } from '../session/handle/handle-test-kit'
import { backToTheProject, chooseFromTheProjectMenu, settleForAWhile } from './app-test-support'
import { FIRST_ID, nameOf } from './history-navigation-test-support'
import {
  addAFloor,
  changeVisibilityTo,
  expectTheEditAndUndoIt,
  openFirstProject,
  setUpProjectsScreenTests,
  showTheProjectsPage,
} from './projects-screen-test-support'
import { RECOVERY_COPY_SENTENCE } from './recovery-copy-notice-test-support'

const SAVE_FAILED_TOAST = 'Save failed. Your latest changes are not saved yet.'
const FIRST_NAME = nameOf(FIRST_ID)

setUpProjectsScreenTests()

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

/** Opens the first project, adds a floor while no snapshot can be written, and chooses Save. */
async function saveWithoutARecoveryCopy() {
  const opened = await openFirstProject()
  const failing = failSnapshotWrites(opened.ports)
  await addAFloor()
  await chooseFromTheProjectMenu(/save/i)
  await screen.findByText(RECOVERY_COPY_SENTENCE)
  return { ...opened, failing }
}

describe('The notice of a missing recovery copy in the application', () => {
  it('says after a Save that the project is saved and its recovery copy is not written', async () => {
    const { ports } = await saveWithoutARecoveryCopy()

    expect(await screen.findByText('All changes saved')).toBeInTheDocument()
    expect(screen.queryAllByText(/save failed/i)).toHaveLength(0)
    expect((await storedProject(ports.workspace, FIRST_ID)).floors).toHaveLength(2)
  })

  it('stays while the Projects page shows over the open project', async () => {
    const { bar } = await saveWithoutARecoveryCopy()

    await showTheProjectsPage(bar)
    await settleForAWhile()

    expect(screen.getByText(RECOVERY_COPY_SENTENCE)).toBeInTheDocument()
  })

  it('stays dismissed on the Projects page and back in the editor', async () => {
    const { bar } = await saveWithoutARecoveryCopy()
    const banner = screen.getByRole('alert')
    expect(banner).toHaveTextContent(RECOVERY_COPY_SENTENCE)
    await userEvent.click(within(banner).getByRole('button', { name: 'Dismiss notification' }))

    await showTheProjectsPage(bar)
    await settleForAWhile()

    expect(screen.queryByText(RECOVERY_COPY_SENTENCE)).not.toBeInTheDocument()

    await backToTheProject(FIRST_NAME)
    await settleForAWhile()

    expect(screen.queryByText(RECOVERY_COPY_SENTENCE)).not.toBeInTheDocument()
  })

  it('goes when a later write works while the Projects page shows', async () => {
    const { ports, bar, failing } = await saveWithoutARecoveryCopy()
    await showTheProjectsPage(bar)
    await backToTheProject(FIRST_NAME)

    failing.stop()
    await expectTheEditAndUndoIt()
    await showTheProjectsPage(bar)
    changeVisibilityTo('hidden')

    await waitFor(async () =>
      expect((await storedProject(ports.workspace, FIRST_ID)).floors).toHaveLength(1),
    )
    await waitFor(() => expect(screen.queryByText(RECOVERY_COPY_SENTENCE)).not.toBeInTheDocument())
  })

  it('gives way to the notice of the failed save when the save fails too', async () => {
    const { ports } = await openFirstProject()
    failSnapshotWrites(ports)
    vi.spyOn(ports.workspace, 'save').mockRejectedValue(new Error('disk full'))
    await addAFloor()

    await chooseFromTheProjectMenu(/save/i)
    await screen.findAllByText(SAVE_FAILED_TOAST)
    await settleForAWhile()

    expect(screen.queryByText(RECOVERY_COPY_SENTENCE)).not.toBeInTheDocument()
  })
})
