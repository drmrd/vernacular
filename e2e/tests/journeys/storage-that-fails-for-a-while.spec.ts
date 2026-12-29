import { test, expect, type BrowserContext, type Page } from '@playwright/test'
import {
  deleteFromCard,
  drawTwoWallsAndWaitForSave,
  drawWall,
  drawWallAndWaitForSave,
  editAndWaitForTheSave,
  expectWallCount,
  gotoEditor,
  projectIdOfAddress,
  renameFromCard,
  selectors,
  showProjectsPage,
} from './support'
import {
  leaveRoomFor,
  letTheStorageCountItsRoom,
  plantFile,
  refusedPlanFileWrites,
  storedFiles,
  storedPlanFile,
} from './storage-with-little-room'

// A storage that fails for a while loses nothing. A start on which the origin private file system
// does not open says so on the cards of the projects there, and the next start opens them. While
// the storage is full, a delete of another project frees it, and the open project is then saved.
// When only the recovery copy finds no room, the project is saved without one and a banner says so.
// A save that lacks room takes it from the spare recovery files, and a Restore keeps the stored
// project in the backups first or does nothing.

const FIRST_NAME = 'Hubbard House'
const SECOND_NAME = 'Untitled project'
const DID_NOT_ANSWER = 'The storage of this project did not answer. Reload the page to try again.'
const NOT_SAVED = 'Save failed'
const NO_RECOVERY_COPY =
  'The open project was saved, but its recovery copy could not be written. If the browser closes during a save or after a failed one, the changes in that save are lost. The storage may be full. Export the project to keep a copy elsewhere.'
const RESTORE_REFUSED =
  'Restore failed: The saved project could not be copied to its backups first, so nothing was replaced. The storage may be full.'

const RECOVERY_COPIES = /^(session-start|snapshot-.*)\.json$/
const COPIES_OF_A_RESTORE = /^replaced-by-restore-.*\.json$/

const AUTOSAVE_FOLDER = '.house-autosave'
const BACKUPS_FOLDER = '.house-backups'
const SESSION_START = 'session-start.json'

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

// Gives the page a storage that has no room for a file whose name matches and takes every other
// write. The pattern is its source, because a script of the page takes only plain data.
function refuseTheFilesNamed(source: string): void {
  const pattern = new RegExp(source)
  const { createWritable } = FileSystemFileHandle.prototype
  FileSystemFileHandle.prototype.createWritable = function (options) {
    return pattern.test(this.name)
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

// Draws one more wall across the plan at the given height and waits until it is stored.
async function drawAnotherWallAndWaitForSave(page: Page, y: number): Promise<void> {
  await editAndWaitForTheSave(page, () => drawWall(page, { x: 120, y }, { x: 520, y }))
  await expect(page.getByText(NOT_SAVED, { exact: true })).toHaveCount(0)
}

// Opens the stored project 'Saved House' with the recovery copy 'Recovered House' that a crash
// left beside it, and gives its id.
async function openWithACrashCopy(page: Page): Promise<string> {
  await page.goto('/?e2e-storage')
  await page.waitForFunction(() => window.vernacularE2eStorage !== undefined)
  expect(await page.evaluate(() => window.vernacularE2eStorage!.plantRecoverySnapshot())).toBe(true)
  await gotoEditor(page)
  await expect(selectors.recoveryPrompt(page)).toBeVisible()
  await expect(selectors.breadcrumb(page)).toContainText('Saved House')
  return projectIdOfAddress(page)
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
  await page.addInitScript(refuseTheFilesNamed, RECOVERY_COPIES.source)
  await gotoEditor(page)
  await drawWallAndWaitForSave(page)

  const banner = page.getByRole('alert').filter({ hasText: NO_RECOVERY_COPY })
  await expect(banner).toBeVisible()
  await expect(page.getByText(NOT_SAVED, { exact: true })).toHaveCount(0)

  await page.reload()
  await expect(selectors.planCanvas(page)).toBeVisible()
  await expectWallCount(page, 1)
})

test('saves each edit when the storage has room for the plan file and not for its recovery copies too', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'WebKit lacks main-thread OPFS createWritable')
  await letTheStorageCountItsRoom(page)
  await gotoEditor(page)
  await drawTwoWallsAndWaitForSave(page)
  const id = await projectIdOfAddress(page)

  // Each wall makes the plan file larger, so the room is set again before the second edit. The
  // recovery copies fit and take the room of the save, which finds none at its first try.
  for (const [edit, y] of [420, 260].entries()) {
    await leaveRoomFor(page, id, 2.5)
    await drawAnotherWallAndWaitForSave(page, y)
    expect(await refusedPlanFileWrites(page)).toBe(edit + 1)
  }
  await expect(page.getByRole('alert').filter({ hasText: NO_RECOVERY_COPY })).toHaveCount(0)

  await page.reload()
  await expect(selectors.planCanvas(page)).toBeVisible()
  await expectWallCount(page, 4)
  await expect(selectors.recoveryPrompt(page)).toHaveCount(0)
})

test('saves the next edit of a project whose room an earlier build left taken', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'WebKit lacks main-thread OPFS createWritable')
  await letTheStorageCountItsRoom(page)
  await gotoEditor(page)
  await drawTwoWallsAndWaitForSave(page)
  const id = await projectIdOfAddress(page)
  const leftBehind = { id, folder: AUTOSAVE_FOLDER, name: SESSION_START }
  await plantFile(page, leftBehind, await storedPlanFile(page, id))
  await leaveRoomFor(page, id, 0.5)
  await page.reload()
  await expect(selectors.planCanvas(page)).toBeVisible()
  await expectWallCount(page, 2)
  expect(Object.keys(await storedFiles(page, id, AUTOSAVE_FOLDER))).toEqual([SESSION_START])

  await drawAnotherWallAndWaitForSave(page, 420)
  expect(await refusedPlanFileWrites(page)).toBe(1)

  await page.reload()
  await expect(selectors.planCanvas(page)).toBeVisible()
  await expectWallCount(page, 3)
})

test('keeps the stored project in the backups when a Restore replaces it, and saves the next edit', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'WebKit lacks main-thread OPFS createWritable')
  const id = await openWithACrashCopy(page)
  const replaced = await storedPlanFile(page, id)

  await page.getByRole('button', { name: 'Restore', exact: true }).click()
  await expect(selectors.breadcrumb(page)).toContainText('Recovered House')
  const backups = await storedFiles(page, id, BACKUPS_FOLDER)
  expect(Object.keys(backups)).toEqual([expect.stringMatching(COPIES_OF_A_RESTORE)])
  expect(Object.values(backups)).toEqual([replaced])

  await drawAnotherWallAndWaitForSave(page, 420)
  await page.reload()
  await expect(selectors.breadcrumb(page)).toContainText('Recovered House')
  await expectWallCount(page, 1)
})

test('refuses a Restore that cannot keep the stored project first, and the project stays open', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'WebKit lacks main-thread OPFS createWritable')
  await page.addInitScript(refuseTheFilesNamed, COPIES_OF_A_RESTORE.source)
  const id = await openWithACrashCopy(page)

  await page.getByRole('button', { name: 'Restore', exact: true }).click()
  await expect(page.getByText(RESTORE_REFUSED, { exact: true })).toBeVisible()
  await expect(selectors.recoveryPrompt(page)).toBeVisible()
  await expect(selectors.breadcrumb(page)).toContainText('Saved House')
  expect(await storedFiles(page, id, BACKUPS_FOLDER)).toEqual({})

  await drawAnotherWallAndWaitForSave(page, 420)
  await page.reload()
  await expect(selectors.breadcrumb(page)).toContainText('Saved House')
  await expectWallCount(page, 1)
  await expect(selectors.recoveryPrompt(page)).toBeVisible()
})
