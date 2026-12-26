import { test, expect } from '@playwright/test'
import { drawClosedRoom, gotoEditor, selectors } from './journeys/support'

// The Export bundle button triggers a synthetic-anchor download of a
// `.building` archive named by `bundleFilename(project.meta.name)`. The app
// boots with the default project "Untitled project", so the suggested filename
// is `untitled-project.building`.
const EXPECTED_FILENAME = 'untitled-project.building'

test.describe('Export bundle download', () => {
  test('downloads the default project as a named .building bundle', async ({
    page,
    browserName,
  }) => {
    // The download is observable on headless Chromium and Firefox. Headless
    // WebKit never renders the editor shell (the Floor plan canvas stays absent),
    // so the Export bundle button cannot be reached and the download cannot fire.
    test.skip(
      browserName === 'webkit',
      'Headless WebKit does not render the editor shell, so the button is unreachable',
    )

    await page.goto('/')

    await expect(page.getByLabel('Floor plan')).toBeVisible()

    await page.getByRole('button', { name: /^export$/i }).click()
    const exportItem = page.getByRole('menuitem', { name: 'Project bundle' })
    await expect(exportItem).toBeVisible()

    const [download] = await Promise.all([page.waitForEvent('download'), exportItem.click()])

    expect(download.suggestedFilename()).toBe(EXPECTED_FILENAME)
  })

  test('reports no missing asset for a floor with the grass texture of the starter pack', async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName === 'webkit',
      'Headless WebKit does not render the editor shell, so the button is unreachable',
    )

    await gotoEditor(page)
    await drawClosedRoom(page)
    await selectors.selectTool(page).click()
    await selectors.roomProxies(page).focus()
    await page.keyboard.press('Enter')
    await page.getByRole('button', { name: 'Library', exact: true }).click()
    await page.getByRole('button', { name: 'Textures', exact: true }).click()
    const grass = page
      .getByRole('region', { name: 'Texture library' })
      .getByRole('button', { name: /^Mown grass,/ })
    await grass.click()
    await expect(grass).toHaveAttribute('aria-pressed', 'true')

    await page.getByRole('button', { name: /^export$/i }).click()
    await page.getByRole('menuitem', { name: 'Project bundle' }).click()

    // The report of a missing asset comes before this notice, so it would be on screen by now.
    await expect(page.getByText(`Exported ${EXPECTED_FILENAME}`)).toBeVisible()
    await expect(page.getByText('The export does not include')).toHaveCount(0)
  })
})
