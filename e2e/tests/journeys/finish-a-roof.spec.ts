import { test, expect, type Page } from '@playwright/test'
import { openPlantedProject } from './support'

// The owner gives a gabled roof one roofing for the whole roof, lets one plane differ, and then
// hands that plane back to the roof. The Finish section shows each step as a checked roofing
// option and, on a plane, the "Same as the roof" button only while the plane has its own finish.

const WHOLE_ROOF_ROOFING = 'Wood shingles'
const PLANE_ROOFING = 'Slate'

const roofing = (page: Page, name: string) => page.getByRole('radio', { name, exact: true })
const scope = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Applies to' }).getByRole('button', { name, exact: true })

async function selectTheRoof(page: Page): Promise<void> {
  const proxy = page.getByRole('option', { name: 'Roof 1' })
  await proxy.focus()
  await page.keyboard.press('Enter')
  await expect(proxy).toHaveAttribute('aria-selected', 'true')
}

test('gives a roof one roofing, a plane its own, and returns the plane to the roof', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Headless WebKit does not render the editor shell, so the plan is unreachable',
  )

  await openPlantedProject(page)
  await selectTheRoof(page)
  const gable = page.getByRole('group', { name: 'Form' }).getByRole('button', { name: 'Gable' })
  await gable.click()
  await expect(gable).toHaveAttribute('aria-pressed', 'true')

  await expect(scope(page, 'Whole roof')).toHaveAttribute('aria-pressed', 'true')
  await roofing(page, WHOLE_ROOF_ROOFING).click()
  await expect(roofing(page, WHOLE_ROOF_ROOFING)).toBeChecked()

  await scope(page, 'Plane 1').click()
  await expect(scope(page, 'Plane 1')).toHaveAttribute('aria-pressed', 'true')
  await expect(roofing(page, WHOLE_ROOF_ROOFING)).toBeChecked()
  await expect(page.getByRole('button', { name: 'Same as the roof' })).toHaveCount(0)

  await roofing(page, PLANE_ROOFING).click()
  await expect(roofing(page, PLANE_ROOFING)).toBeChecked()
  await expect(roofing(page, WHOLE_ROOF_ROOFING)).not.toBeChecked()

  await page.getByRole('button', { name: 'Same as the roof' }).click()
  await expect(roofing(page, WHOLE_ROOF_ROOFING)).toBeChecked()
  await expect(roofing(page, PLANE_ROOFING)).not.toBeChecked()
  await expect(page.getByRole('button', { name: 'Same as the roof' })).toHaveCount(0)
})
