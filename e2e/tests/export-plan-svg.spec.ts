import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'
import { cantedBayProjectBytes } from './canted-bay-sample'

// The Export plan button triggers a synthetic-anchor download of an `.svg`
// file named by the project name. The app boots with the default project
// "Untitled project", so the suggested filename is `untitled-project.svg`.
const EXPECTED_FILENAME = 'untitled-project.svg'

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

    // The project is written into the browser's private file system where the start finds it.
    await page.goto('/')
    await page.evaluate(async (bytes) => {
      const root = await navigator.storage.getDirectory()
      const folder = await root.getDirectoryHandle('current', { create: true })
      const file = await folder.getFileHandle('vernacular.json', { create: true })
      const writable = await file.createWritable()
      await writable.write(new Uint8Array(bytes))
      await writable.close()
    }, cantedBayProjectBytes())
    await page.goto('/')
    await expect(page.getByLabel('Floor plan')).toBeVisible()

    await page.getByRole('button', { name: /^export$/i }).click()
    const exportItem = page.getByRole('menuitem', { name: 'Plan (SVG)' })
    const [download] = await Promise.all([page.waitForEvent('download'), exportItem.click()])
    const exported = await readFile(await download.path(), 'utf8')

    const drawn = await page.evaluate((text) => {
      const document = new DOMParser().parseFromString(text, 'image/svg+xml')
      const idOf = (element: Element) => element.getAttribute('data-node-id') ?? ''
      const all = Array.from(document.querySelectorAll('[data-node-id]'))
      return {
        southStrokes: all.filter((element) => idOf(element) === 'wall:south').length,
        facets: [...new Set(all.map(idOf).filter((id) => id.startsWith('wall:bay:bay-1:facet:')))],
        headLines: all.filter(
          (element) =>
            idOf(element) === 'bay:bay-1' &&
            element.tagName === 'polyline' &&
            element.hasAttribute('stroke-dasharray'),
        ).length,
      }
    }, exported)

    // The host wall is two strokes with a gap where the bay opens it.
    expect(drawn.southStrokes).toBe(2)
    expect(drawn.facets).toHaveLength(3)
    expect(drawn.headLines).toBe(2)
  })
})
