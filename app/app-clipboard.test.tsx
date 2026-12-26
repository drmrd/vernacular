import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import {
  pressKey,
  refuseSystemClipboardReads,
  restoreSystemClipboard,
} from '../editor/plan/selection-keyboard-test-support'
import {
  backToTheProject,
  clickCardOf,
  expectOpenProject,
  findTheProjectsPage,
  projectWithWalls,
} from './app-test-support'
import {
  FIRST_ID,
  PROJECTS_ADDRESS,
  SECOND_ID,
  durablePortsWith,
  nameOf,
  visit,
} from './history-navigation-test-support'
import { openFirstProjectOn, setUpProjectsScreenTests } from './projects-screen-test-support'

setUpProjectsScreenTests()
afterEach(restoreSystemClipboard)

/** The walls that the plan of the open project offers, one option each. */
const wallsOnThePlan = () => screen.queryAllByRole('option', { name: /^Wall/ })

function pressCtrl(key: string): void {
  act(() => void pressKey(key, { ctrlKey: true }))
}

/** Selects the one wall as a keyboard user does: a proxy of the plan takes Enter, not a click. */
async function selectTheWallByKeyboard(): Promise<void> {
  const wall = await screen.findByRole('option', { name: /^Wall/ })
  act(() => wall.focus())
  await userEvent.keyboard('{Enter}')
  expect(wall).toHaveAttribute('aria-selected', 'true')
}

/**
 * Opens the first of two projects of one wall each, copies its wall, and shows the Projects page.
 * The second needs a wall too: a project without one opens under the Wall tool, which takes no paste.
 */
async function copyTheWallAndShowTheProjectsPage(): Promise<void> {
  const ports = await durablePortsWith(FIRST_ID, SECOND_ID)
  for (const id of [FIRST_ID, SECOND_ID]) {
    await ports.workspace.save(id, projectWithWalls(nameOf(id), 1))
  }
  const { bar } = await openFirstProjectOn(ports)
  await selectTheWallByKeyboard()
  pressCtrl('c')
  await visit(bar, PROJECTS_ADDRESS)
  await findTheProjectsPage()
}

/** Pastes in a browser that refuses to read its clipboard, so only the application's copy is left. */
function pasteTheCopyOfTheApplication(): void {
  refuseSystemClipboardReads()
  pressCtrl('v')
}

describe('a copy in the application', () => {
  it('is pasted after a visit to the Projects page', async () => {
    await copyTheWallAndShowTheProjectsPage()
    await backToTheProject(nameOf(FIRST_ID))
    await screen.findByRole('option', { name: /^Wall/ })

    pasteTheCopyOfTheApplication()

    await waitFor(() => expect(wallsOnThePlan()).toHaveLength(2))
  })

  it('is pasted into another project', async () => {
    await copyTheWallAndShowTheProjectsPage()
    await clickCardOf(nameOf(SECOND_ID))
    await expectOpenProject(nameOf(SECOND_ID))
    expect(wallsOnThePlan()).toHaveLength(1)

    pasteTheCopyOfTheApplication()

    await waitFor(() => expect(wallsOnThePlan()).toHaveLength(2))
  })
})
