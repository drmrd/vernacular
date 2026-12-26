import { test, expect, type Page } from '@playwright/test'
import { drawWall, gotoEditor, selectors } from './journeys/support'

// Crash recovery is wired into the production app through the write-ahead autosave
// model: each autosave writes a recovery snapshot, saves the canonical store, then
// prunes the snapshot. A clean reload therefore restores silently from the canonical
// store with no recovery prompt; only a snapshot left behind by an interrupted cycle
// (a crash) triggers the prompt on the next boot.

test.describe('Crash recovery', () => {
  test('restores work silently on a clean reload without offering recovery', async ({ page }) => {
    await gotoEditor(page)

    const canvas = page.getByLabel('Floor plan')

    await page.getByRole('radio', { name: 'Wall', exact: true }).click()
    await canvas.click({ position: { x: 120, y: 200 } })
    await canvas.click({ position: { x: 520, y: 200 } })
    // Finish the run with Enter so the buffered wall commits.
    await page.keyboard.press('Enter')

    // The write-ahead cycle reports "saved" only after writeSnapshot, the canonical
    // save, and the prune all complete, so this waits out the prune.
    await expect(page.getByText('All changes saved')).toBeVisible()
    await expect(page.getByRole('option', { name: /^Wall \d+,/ })).toHaveCount(1)

    await page.reload()

    await expect(page.getByLabel('Floor plan')).toBeVisible()
    // The wall comes back from the canonical store, restored silently.
    await expect(page.getByRole('option', { name: /^Wall \d+,/ })).toHaveCount(1)
    // The snapshot was pruned on the successful save, so no recovery prompt appears.
    await expect(selectors.recoveryPrompt(page)).toHaveCount(0)
  })

  test('offers recovery after a crash leaves an unsaved snapshot', async ({
    page,
    browserName,
  }) => {
    // WebKit does not support createWritable on OPFS handles from the main thread,
    // so it cannot write the planted snapshot (same limitation as durable-storage).
    test.skip(browserName === 'webkit', 'WebKit lacks main-thread OPFS createWritable')

    // Plant a recovery snapshot at the production project's OPFS location through the
    // storage hook, simulating a crash that wrote a snapshot but never saved + pruned.
    await page.goto('/?e2e-storage')
    await page.waitForFunction(() => window.vernacularE2eStorage !== undefined)
    const planted = await page.evaluate(() => window.vernacularE2eStorage!.plantRecoverySnapshot())
    expect(planted).toBe(true)

    // Boot the production app: it opens the project through a document handle, and the
    // handle asks the store for the snapshots of its own project. It finds the planted
    // snapshot, so it offers to recover the unsaved work.
    await page.goto('/')
    await expect(page.getByLabel('Floor plan')).toBeVisible()
    await expect(selectors.recoveryPrompt(page)).toBeVisible()
  })

  test('a save before the answer keeps the crash copy, and Restore brings it back', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === 'webkit', 'WebKit lacks main-thread OPFS createWritable')

    await plantCrashCopyAndBoot(page)
    await saveBeforeTheAnswer(page)

    await page.getByRole('button', { name: 'Restore', exact: true }).click()

    await expect(selectors.breadcrumb(page)).toContainText('Recovered House')
  })

  test('a reload before the answer offers the same crash copy again', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === 'webkit', 'WebKit lacks main-thread OPFS createWritable')

    await plantCrashCopyAndBoot(page)
    await saveBeforeTheAnswer(page)

    await page.reload()

    await expect(selectors.planCanvas(page)).toBeVisible()
    await expect(selectors.recoveryPrompt(page)).toBeVisible()
  })

  test('offers the recovery of a project whose first save was cut off, and keeps it once restored', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === 'webkit', 'WebKit lacks main-thread OPFS createWritable')

    await page.goto('/?e2e-storage')
    await page.waitForFunction(() => window.vernacularE2eStorage !== undefined)
    await page.evaluate(() => window.vernacularE2eStorage!.plantInterruptedFirstSave())

    await page.goto('/')
    await expect(selectors.planCanvas(page)).toBeVisible()
    await expect(selectors.recoveryPrompt(page)).toBeVisible()
    await page.getByRole('button', { name: 'Restore', exact: true }).click()
    await expect(selectors.breadcrumb(page)).toContainText('Recovered House')
    await expect(selectors.savedStatus(page)).toBeVisible()

    await page.reload()
    await expect(selectors.planCanvas(page)).toBeVisible()
    await expect(selectors.breadcrumb(page)).toContainText('Recovered House')
    await expect(selectors.recoveryPrompt(page)).toHaveCount(0)
  })
})

// Plants a recovery snapshot of a project named 'Recovered House', as a crash leaves it, boots
// the app, and waits for the recovery prompt.
async function plantCrashCopyAndBoot(page: Page): Promise<void> {
  await page.goto('/?e2e-storage')
  await page.waitForFunction(() => window.vernacularE2eStorage !== undefined)
  const planted = await page.evaluate(() => window.vernacularE2eStorage!.plantRecoverySnapshot())
  expect(planted).toBe(true)

  await page.goto('/')
  await expect(selectors.planCanvas(page)).toBeVisible()
  await expect(selectors.recoveryPrompt(page)).toBeVisible()
}

// Draws a wall while the prompt waits, saves it through the keyboard, and waits until it is
// stored. The edit makes sure the save writes the document, and the status that leaves the saved
// text after the edit shows that the saved text read after the key press belongs to that save.
async function saveBeforeTheAnswer(page: Page): Promise<void> {
  await drawWall(page, { x: 120, y: 200 }, { x: 520, y: 200 })
  await expect(selectors.savedStatus(page)).toHaveCount(0)
  await page.keyboard.press('ControlOrMeta+s')
  await expect(selectors.savedStatus(page)).toBeVisible()
}
