import { test, expect, type BrowserContext, type Page } from '@playwright/test'
import {
  deleteFromCard,
  drawTwoWallsAndWaitForSave,
  drawWall,
  drawWallAndWaitForSave,
  expectWallCount,
  gotoEditor,
  projectIdOfAddress,
  renameFromCard,
  selectors,
  showProjectsPage,
} from './support'

// A storage that fails for a while loses nothing. A start on which the origin private file system
// does not open says so on the cards of the projects there, and the next start opens them. While
// the storage is full, a delete of another project frees it, and the open project is then saved.
// When only the recovery copy finds no room, the project is saved without one and a banner says so.

const FIRST_NAME = 'Hubbard House'
const SECOND_NAME = 'Untitled project'
const DID_NOT_ANSWER = 'The storage of this project did not answer. Reload the page to try again.'
const NOT_SAVED = 'Save failed'
const NO_RECOVERY_COPY =
  'The open project was saved, but its recovery copy could not be written. If the browser closes during a save or after a failed one, the changes in that save are lost. The storage may be full. Export the project to keep a copy elsewhere.'

declare global {
  interface Window {
    fillTheStorage?: () => void
  }
}

// Makes the file system of the browser refuse to open for as long as the page lives.
function refuseTheFileSystem(): void {
  StorageManager.prototype.getDirectory = () =>
    Promise.reject(new DOMException('The file system did not open.', 'UnknownError'))
}

// Makes the file system refuse to open until the tab loads again. The flag in the session storage
// of the tab outlives the reload.
function refuseTheFileSystemOnce(): void {
  const refusedAlready = 'the-file-system-refused-already'
  if (sessionStorage.getItem(refusedAlready) !== null) return
  sessionStorage.setItem(refusedAlready, 'yes')
  StorageManager.prototype.getDirectory = () =>
    Promise.reject(new DOMException('The file system did not open.', 'UnknownError'))
}

// Gives the page a storage that refuses every write from `fillTheStorage()` until a whole folder
// is removed. A failed write removes its own empty file, which frees nothing.
function letTheStorageFillUp(): void {
  let full = false
  window.fillTheStorage = () => {
    full = true
  }
  const { createWritable } = FileSystemFileHandle.prototype
  FileSystemFileHandle.prototype.createWritable = function (options) {
    return full
      ? Promise.reject(new DOMException('The storage is full.', 'QuotaExceededError'))
      : createWritable.call(this, options)
  }
  const { removeEntry } = FileSystemDirectoryHandle.prototype
  FileSystemDirectoryHandle.prototype.removeEntry = async function (name, options) {
    await removeEntry.call(this, name, options)
    if (options?.recursive === true) full = false
  }
}

// Gives the page a storage that has no room for the files of a recovery copy and takes every other
// write.
function refuseTheRecoveryCopies(): void {
  const { createWritable } = FileSystemFileHandle.prototype
  FileSystemFileHandle.prototype.createWritable = function (options) {
    return /^(session-start|snapshot-.*)\.json$/.test(this.name)
      ? Promise.reject(new DOMException('The storage is full.', 'QuotaExceededError'))
      : createWritable.call(this, options)
  }
}

// A project with one wall, renamed from its card, and a second one with two walls, which stays
// open. Gives their ids, the first project first.
async function storeTwoProjects(page: Page): Promise<[string, string]> {
  await gotoEditor(page)
  await drawWallAndWaitForSave(page)
  const first = await projectIdOfAddress(page)
  await showProjectsPage(page)
  await renameFromCard(page, SECOND_NAME, FIRST_NAME)
  await selectors.projectsPage(page).getByRole('button', { name: 'New project' }).click()
  await expect(selectors.planCanvas(page)).toBeVisible()
  await drawTwoWallsAndWaitForSave(page)
  return [first, await projectIdOfAddress(page)]
}

// Starts the application in a tab of its own, and closes the tab when the step is over.
async function inANewTab(
  context: BrowserContext,
  { refused }: { refused: boolean },
  step: (page: Page) => Promise<void>,
): Promise<void> {
  const page = await context.newPage()
  if (refused) await page.addInitScript(refuseTheFileSystem)
  await page.goto('/')
  await step(page)
  await page.close()
}

async function openFromItsCard(page: Page, id: string, walls: number): Promise<void> {
  await showProjectsPage(page)
  await selectors.projectCardLink(page, id).click()
  await expect(selectors.planCanvas(page)).toBeVisible()
  await expectWallCount(page, walls)
}

test('keeps the cards of two projects through a start on which their storage does not answer', async ({
  page,
  context,
  browserName,
}) => {
  // WebKit keeps its projects in IndexedDB, so a file system that does not open hides none.
  test.skip(browserName === 'webkit', 'WebKit lacks main-thread OPFS createWritable')
  const [first, second] = await storeTwoProjects(page)
  await page.close()

  await inANewTab(context, { refused: true }, async (tab) => {
    const dialog = selectors.failedOpenDialog(tab)
    await expect(dialog).toContainText('The storage did not answer.')
    await expect(dialog.getByText('Reload the page to try again.', { exact: true })).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Reload page' })).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Export' })).toHaveCount(0)
    await dialog.getByRole('button', { name: 'Close' }).click()
    await expect(selectors.projectCard(tab, FIRST_NAME)).toContainText(DID_NOT_ANSWER)
    await expect(selectors.projectCard(tab, SECOND_NAME)).toContainText(DID_NOT_ANSWER)
  })

  await inANewTab(context, { refused: false }, async (tab) => {
    await expect(selectors.planCanvas(tab)).toBeVisible()
    await openFromItsCard(tab, first, 1)
    await openFromItsCard(tab, second, 2)
  })
})

test('opens the project after "Reload page" once its storage answers again', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'WebKit lacks main-thread OPFS createWritable')
  await gotoEditor(page)
  await drawWallAndWaitForSave(page)
  await page.addInitScript(refuseTheFileSystemOnce)
  await page.reload()

  const dialog = selectors.failedOpenDialog(page)
  await expect(dialog).toContainText('The storage did not answer.')
  const reloaded = page.waitForEvent('load')
  await dialog.getByRole('button', { name: 'Reload page' }).click()
  await reloaded

  await expect(selectors.planCanvas(page)).toBeVisible()
  await expectWallCount(page, 1)
  await expect(dialog).toHaveCount(0)
})

test('saves the open project once a delete of another project frees a full storage', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'WebKit lacks main-thread OPFS createWritable')
  await page.addInitScript(letTheStorageFillUp)
  await storeTwoProjects(page)

  await page.evaluate(() => window.fillTheStorage?.())
  await drawWall(page, { x: 120, y: 420 }, { x: 520, y: 420 })
  await expectWallCount(page, 3)
  await expect(page.getByText(NOT_SAVED, { exact: true })).toBeVisible()

  await showProjectsPage(page)
  await deleteFromCard(page, FIRST_NAME)
  await selectors
    .projectsPage(page)
    .getByRole('button', { name: `Back to ${SECOND_NAME}` })
    .click()
  await expect(selectors.savedStatus(page)).toBeVisible()

  await page.reload()
  await expect(selectors.planCanvas(page)).toBeVisible()
  await expectWallCount(page, 3)
})

test('saves the open project and says so when the storage has no room for its recovery copy', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'WebKit lacks main-thread OPFS createWritable')
  await page.addInitScript(refuseTheRecoveryCopies)
  await gotoEditor(page)
  await drawWallAndWaitForSave(page)

  const banner = page.getByRole('alert').filter({ hasText: NO_RECOVERY_COPY })
  await expect(banner).toBeVisible()
  await expect(page.getByText(NOT_SAVED, { exact: true })).toHaveCount(0)

  await page.reload()
  await expect(selectors.planCanvas(page)).toBeVisible()
  await expectWallCount(page, 1)
})
