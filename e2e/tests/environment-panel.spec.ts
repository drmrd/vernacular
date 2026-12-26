import { test, expect, type Page } from '@playwright/test'
import { editAndWaitForTheSave } from './journeys/support'

// A DOM-level journey through the Environment rail section: it drives the panel from the
// assembled editor with no 3D pane, since the tool rail renders in plan view. The visual
// truth of the lit scene is pinned separately by the CI scene-webgl baselines
// (scene-solar.spec.ts); this journey pins the panel-to-session wiring end to end.

// The exact copy the panel shows in realistic mode while the site has no location: the view
// is lit at a sample place instead of falling back to drafting light.
const SAMPLE_DAYLIGHT_NOTICE =
  'Sample daylight. Set the location and north in the Site panel for true sun angles.'

// Boot the assembled editor at its root and wait for the plan canvas, mirroring the other
// top-level DOM specs (smoke.spec.ts, keyboard-authoring.spec.ts, status-bar-visible.spec.ts).
async function gotoEditor(page: Page): Promise<void> {
  await page.goto('/')
  await expect(page.getByLabel('Floor plan')).toBeVisible()
}

test.describe('Journey: drive the environment panel', () => {
  test('opens in daylight, resolves the site location, scrubs weather, and manages scenes', async ({
    page,
  }) => {
    await gotoEditor(page)

    const environment = page.getByRole('region', { name: /environment/i })
    const site = page.getByRole('region', { name: /site/i })

    // 1. A fresh project opens in daylight.
    const daylight = environment
      .getByRole('group', { name: 'View style' })
      .getByRole('button', { name: 'Daylight' })
    await expect(daylight).toHaveAttribute('aria-pressed', 'true')

    // 2. Before the site has a location, daylight lights the view at a sample place and
    //    surfaces the sample daylight notice.
    await expect(
      environment.getByRole('status').filter({ hasText: SAMPLE_DAYLIGHT_NOTICE }),
    ).toBeVisible()

    // 3. Committing latitude and longitude in the Site panel clears the sample daylight
    //    notice and the panel's readout reflects the coordinates.
    const latitude = site.getByLabel(/latitude/i)
    const longitude = site.getByLabel(/longitude/i)
    await latitude.fill('47.6')
    await latitude.press('Enter')
    await longitude.fill('-122.33')
    await longitude.press('Enter')

    await expect(page.getByText(SAMPLE_DAYLIGHT_NOTICE)).toHaveCount(0)
    await expect(environment.getByText(/latitude 47\.6/i)).toBeVisible()
    await expect(environment.getByText(/longitude -122\.33/i)).toBeVisible()

    // A site with coordinates but no timezone legitimately raises a separate
    // missing-timezone notice; committing a timezone clears it so the panel reads cleanly.
    // This journey only pins the sample daylight notice, not the timezone one.
    const timezone = site.getByLabel(/timezone/i)
    await timezone.fill('America/Los_Angeles')
    await timezone.press('Enter')

    // 4. Scrubbing the cloud-cover dial moves the percentage readout with it.
    await expect(environment.getByText('0%')).toBeVisible()
    const cloudCover = environment.getByRole('slider', { name: /cloud cover/i })
    await cloudCover.fill('0.6')
    await expect(cloudCover).toHaveValue('0.6')
    await expect(environment.getByText('60%')).toBeVisible()

    // 5. Saving the current conditions under a name lists the scene.
    await environment.getByLabel(/scene name/i).fill('Winter dusk')
    await environment.getByRole('button', { name: /save scene/i }).click()
    await expect(environment.getByText(/no saved scenes/i)).toHaveCount(0)
    await expect(environment.getByRole('button', { name: /Apply Winter dusk/i })).toBeVisible()

    // 6. Removing it empties the saved-scenes list again.
    await environment.getByRole('button', { name: /Remove Winter dusk/i }).click()
    await expect(environment.getByRole('button', { name: /Remove Winter dusk/i })).toHaveCount(0)
    await expect(environment.getByText(/no saved scenes/i)).toBeVisible()
  })
})

// The site fields take text, so a minus sign can be typed. The keys go in one at a time, as a user
// types them: a value that is set at once never passes through the lone minus sign.
test.describe('Journey: type the coordinates of a site', () => {
  for (const place of [
    { where: 'west of Greenwich', latitude: '41.5', longitude: '-87.6' },
    { where: 'south of the equator', latitude: '-33.9', longitude: '18.4' },
  ]) {
    test(`keeps the coordinates of a place ${place.where} across a reload`, async ({ page }) => {
      await gotoEditor(page)
      const site = page.getByRole('region', { name: /site/i })
      const latitude = site.getByLabel(/latitude/i)
      const longitude = site.getByLabel(/longitude/i)

      await latitude.pressSequentially(place.latitude)
      await latitude.press('Enter')
      await longitude.pressSequentially(place.longitude)
      await editAndWaitForTheSave(page, () => longitude.press('Enter'))
      await expect(longitude).toHaveValue(place.longitude)

      await page.reload()
      await expect(page.getByLabel('Floor plan')).toBeVisible()
      await expect(latitude).toHaveValue(place.latitude)
      await expect(longitude).toHaveValue(place.longitude)
    })
  }
})
