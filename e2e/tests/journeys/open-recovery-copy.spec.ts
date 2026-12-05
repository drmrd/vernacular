import { test, expect, type Page } from '@playwright/test'
import { selectors } from './support'

// A stored project that did not open keeps a sound snapshot and a backup of bytes that are not a
// plan file. The dialog at the start lists both, the snapshot first. "Open as a new project" on
// the snapshot opens a copy under its own name and leaves every stored file as it was: after a
// reload the Projects page has two cards. The files are planted and read through the
// query-parameter-guarded hook installed by src/e2e-storage-hook.ts.

const COPY_NAME = 'Recovery Copy House (recovery copy)'
const COPY_LINE = /, from /
const SNAPSHOT_LINE = /^Unsaved changes, from /
const BACKUP_LINE = /^A stored file that could not be read, from /
const DOES_NOT_OPEN = 'This copy does not open.'
const PROJECTS_PAGE_ADDRESS = '#/projects'
const CARD_COUNT_AFTER_THE_COPY = 2
const COPY_COUNT = 2

async function openStorageHook(page: Page): Promise<void> {
  await page.goto('/?e2e-storage')
  await page.waitForFunction(() => window.vernacularE2eStorage !== undefined)
}

async function plantTheProject(page: Page): Promise<string> {
  await openStorageHook(page)
  return page.evaluate(() => window.vernacularE2eStorage!.plantProjectWithRecoveryCopies())
}

async function storedFilesOf(page: Page, id: string): Promise<Record<string, string>> {
  await openStorageHook(page)
  return page.evaluate(
    (projectId) => window.vernacularE2eStorage!.storedFilesOfProject(projectId),
    id,
  )
}

test('opens a recovery copy of a project that did not open and keeps every stored file unchanged', async ({
  page,
  browserName,
}) => {
  // WebKit does not support createWritable on OPFS handles from the main thread,
  // so it cannot write the planted files (same limitation as durable-storage).
  test.skip(browserName === 'webkit', 'WebKit lacks main-thread OPFS createWritable')

  const plantedId = await plantTheProject(page)
  const before = await storedFilesOf(page, plantedId)
  expect(Object.keys(before)).toContain(`${plantedId}/vernacular.json`)

  await page.goto('/')
  const dialog = selectors.failedOpenDialog(page)
  await expect(dialog.getByRole('heading', { name: 'Recovery copies' })).toBeVisible()
  const items = dialog.getByRole('listitem').filter({ hasText: COPY_LINE })
  await expect(items).toHaveCount(COPY_COUNT)
  const snapshot = items.nth(0)
  const backup = items.nth(1)
  await expect(snapshot).toContainText(SNAPSHOT_LINE)
  await expect(backup).toContainText(BACKUP_LINE)
  await expect(backup).toContainText(DOES_NOT_OPEN)
  await expect(backup.getByRole('button')).toHaveCount(0)

  await snapshot.getByRole('button', { name: 'Open as a new project' }).click()
  await expect(selectors.planCanvas(page)).toBeVisible()
  await expect(selectors.breadcrumb(page)).toContainText(COPY_NAME)

  await page.reload()
  await expect(selectors.planCanvas(page)).toBeVisible()
  await page.evaluate((address) => {
    window.location.hash = address
  }, PROJECTS_PAGE_ADDRESS)
  await expect(selectors.projectCards(page)).toHaveCount(CARD_COUNT_AFTER_THE_COPY)

  expect(await storedFilesOf(page, plantedId)).toEqual(before)
})
