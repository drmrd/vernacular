import { readFile } from 'node:fs/promises'
import { test, expect, type Page } from '@playwright/test'
import { bayHouseWallInk } from './bay-house-wall-ink'
import { BOW_WINDOW_BAY, bowWindowProjectBytes } from './bow-window-sample'
import { CANTED_BAY, cantedBayProjectBytes } from './canted-bay-sample'

// The Export plan button triggers a synthetic-anchor download of an `.svg`
// file named by the project name. The app boots with the default project
// "Untitled project", so the suggested filename is `untitled-project.svg`.
const EXPECTED_FILENAME = 'untitled-project.svg'

/** Writes the project into the browser's private file system where the start finds it, and exports the plan. */
async function exportedPlanOfProject(page: Page, bytes: number[]): Promise<string> {
  await page.goto('/')
  await page.evaluate(async (projectBytes) => {
    const root = await navigator.storage.getDirectory()
    const folder = await root.getDirectoryHandle('current', { create: true })
    const file = await folder.getFileHandle('vernacular.json', { create: true })
    const writable = await file.createWritable()
    await writable.write(new Uint8Array(projectBytes))
    await writable.close()
  }, bytes)
  await page.goto('/')
  await expect(page.getByLabel('Floor plan')).toBeVisible()

  await page.getByRole('button', { name: /^export$/i }).click()
  const exportItem = page.getByRole('menuitem', { name: 'Plan (SVG)' })
  const [download] = await Promise.all([page.waitForEvent('download'), exportItem.click()])
  return readFile(await download.path(), 'utf8')
}

test.describe('Export plan download', () => {
  test('downloads the default project plan as a named .svg file', async ({ page, browserName }) => {
    // The download is observable on headless Chromium and Firefox. Headless
    // WebKit never renders the editor shell (the Floor plan canvas stays absent),
    // so the Export plan button cannot be reached and the download cannot fire.
    test.skip(
      browserName === 'webkit',
      'Headless WebKit does not render the editor shell, so the button is unreachable',
    )

    await page.goto('/')

    await expect(page.getByLabel('Floor plan')).toBeVisible()

    await page.getByRole('button', { name: /^export$/i }).click()
    const exportItem = page.getByRole('menuitem', { name: 'Plan (SVG)' })
    await expect(exportItem).toBeVisible()

    const [download] = await Promise.all([page.waitForEvent('download'), exportItem.click()])

    expect(download.suggestedFilename()).toBe(EXPECTED_FILENAME)
  })

  test('exports the roof as dashed lines and the stack through it as one polygon', async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName === 'webkit',
      'Headless WebKit does not render the editor shell, so the button is unreachable',
    )

    // The project is planted through the storage hook, then the production page opens it.
    await page.goto('/?e2e-storage')
    await page.waitForFunction(() => window.vernacularE2eStorage !== undefined)
    await page.evaluate(() => window.vernacularE2eStorage!.plantProjectWithRoofAndChimney())
    await page.goto('/')
    await expect(page.getByLabel('Floor plan')).toBeVisible()

    await page.getByRole('button', { name: /^export$/i }).click()
    const exportItem = page.getByRole('menuitem', { name: 'Plan (SVG)' })
    const [download] = await Promise.all([page.waitForEvent('download'), exportItem.click()])
    const exported = await readFile(await download.path(), 'utf8')

    const layers = await page.evaluate((text) => {
      const document = new DOMParser().parseFromString(text, 'image/svg+xml')
      const childrenOf = (layer: string) =>
        Array.from(document.querySelector(`[data-layer="${layer}"]`)?.children ?? [])
      return {
        roofShapes: childrenOf('elements-above-walls').map((shape) => ({
          tag: shape.tagName,
          dashed: shape.hasAttribute('stroke-dasharray'),
        })),
        stackShapes: childrenOf('elements-at-walls').map((shape) => shape.tagName),
      }
    }, exported)

    expect(layers.roofShapes.length).toBeGreaterThan(0)
    expect(layers.roofShapes).toContainEqual({ tag: 'polyline', dashed: true })
    expect(layers.stackShapes).toEqual(['polygon'])
  })

  test('exports a canted bay as an open stretch in its wall, three facets, and two dashed head lines', async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName === 'webkit',
      'Headless WebKit does not render the editor shell, so the button is unreachable',
    )

    const exported = await exportedPlanOfProject(page, cantedBayProjectBytes())

    const ink = await bayHouseWallInk(page, exported, CANTED_BAY)
    const headLines = await page.evaluate((text) => {
      const document = new DOMParser().parseFromString(text, 'image/svg+xml')
      return document.querySelectorAll('polyline[data-node-id="bay:bay-1"][stroke-dasharray]')
        .length
    }, exported)

    expect(ink.southWall).toEqual({ before: true, acrossTheBay: false, after: true })
    expect(ink.facets).toEqual([true, true, true])
    expect(headLines).toBe(2)
  })

  test('exports a bow window as an open stretch in its wall and five facets', async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName === 'webkit',
      'Headless WebKit does not render the editor shell, so the button is unreachable',
    )

    const exported = await exportedPlanOfProject(page, bowWindowProjectBytes())

    const ink = await bayHouseWallInk(page, exported, BOW_WINDOW_BAY)

    expect(ink.southWall).toEqual({ before: true, acrossTheBay: false, after: true })
    expect(ink.facets).toEqual([true, true, true, true, true])
  })
})
