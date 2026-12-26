import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { storedProject, type TestPorts } from '../session/handle/handle-test-kit'
import {
  backToTheProject,
  chooseFromTheProjectMenu,
  findCardLink,
  settleForAWhile,
} from './app-test-support'
import { chooseDeleteAndAnswer } from './card-actions-test-support'
import { FIRST_ID, nameOf } from './history-navigation-test-support'
import {
  addAFloor,
  changeVisibilityTo,
  openFirstProject,
  setUpProjectsScreenTests,
  showThePageOn,
} from './projects-screen-test-support'

const SAVE_FAILED_TOAST = 'Save failed. Your latest changes are not saved yet.'
const FIRST_NAME = nameOf(FIRST_ID)

setUpProjectsScreenTests()

/** Opens the first project, edits it, and chooses Save while every save fails. */
async function failASave() {
  const opened = await openFirstProject()
  const saves = vi.spyOn(opened.ports.workspace, 'save').mockRejectedValue(new Error('disk full'))
  await addAFloor()
  await chooseFromTheProjectMenu(/save/i)
  await screen.findAllByText(SAVE_FAILED_TOAST)
  return { ...opened, saves }
}

async function showTheProjectsPage(bar: Parameters<typeof showThePageOn>[0]): Promise<void> {
  await showThePageOn(bar)
  await findCardLink(FIRST_NAME)
}

/** Waits until the store holds the added floor, so that a save has worked. */
const waitForTheStoredEdit = (ports: TestPorts) =>
  waitFor(async () =>
    expect((await storedProject(ports.workspace, FIRST_ID)).floors).toHaveLength(2),
  )

const waitForNoNotice = () =>
  waitFor(() => expect(screen.queryAllByText(SAVE_FAILED_TOAST)).toHaveLength(0))

describe('The notice of a failed save in the application', () => {
  it('goes away when a later Save works', async () => {
    const { ports, saves } = await failASave()

    saves.mockRestore()
    await chooseFromTheProjectMenu(/save/i)

    await waitForTheStoredEdit(ports)
    await waitForNoNotice()
  })

  it('stays while the Projects page shows over the project that is still not saved', async () => {
    const { bar } = await failASave()

    await showTheProjectsPage(bar)
    await settleForAWhile()

    expect(screen.queryAllByText(SAVE_FAILED_TOAST)).not.toHaveLength(0)
  })

  it('goes away when a save works while the Projects page shows', async () => {
    const { ports, bar, saves } = await failASave()
    await showTheProjectsPage(bar)

    saves.mockRestore()
    changeVisibilityTo('hidden')

    await waitForTheStoredEdit(ports)
    await waitForNoNotice()
  })

  it('goes away when a save works after a visit to the Projects page and back', async () => {
    const { ports, bar, saves } = await failASave()
    await showTheProjectsPage(bar)
    await backToTheProject(FIRST_NAME)

    saves.mockRestore()
    await chooseFromTheProjectMenu(/save/i)

    await waitForTheStoredEdit(ports)
    await waitForNoNotice()
  })

  it('goes away when the project that could not be saved is deleted and so closes', async () => {
    const { bar } = await failASave()
    await showTheProjectsPage(bar)

    await chooseDeleteAndAnswer(FIRST_NAME, 'Delete project')
    await waitFor(() => expect(screen.queryByRole('link', { name: FIRST_NAME })).toBeNull())

    await waitForNoNotice()
  })
})
