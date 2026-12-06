import { test, expect, type Locator, type Page } from '@playwright/test'
import { drawWall, selectors, webFontsSettled } from './support'
import {
  DECLARED_NAME,
  SHIPPED_NAME,
  UNDECLARED_NAME,
  serveSwatchSamples,
} from './texture-swatch-samples'

// The owner opens the library, switches to its Textures shelf, and sees every texture of the
// installed packs as a swatch with its name and tile size. With no surface selected the swatches
// say why they cannot be chosen. With a wall selected, a swatch chosen from the keyboard is
// pressed, and undo takes it back.

const SWATCH_PREVIEW_LIMIT_PX = 128
const TAB_PRESS_LIMIT = 30
const SELECT_HINT = 'Select a wall, a floor, or a ceiling to apply a texture.'

const libraryButton = (page: Page) => page.getByRole('button', { name: 'Library', exact: true })
const textureShelf = (page: Page) => page.getByRole('region', { name: 'Texture library' })
const swatches = (page: Page) => textureShelf(page).getByRole('list').getByRole('button')
const swatchNamed = (page: Page, name: string) => swatches(page).filter({ hasText: name })

const shelfChoice = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Shelf' }).getByRole('button', { name, exact: true })

async function openTexturesShelf(page: Page): Promise<void> {
  if (!(await shelfChoice(page, 'Textures').isVisible())) await libraryButton(page).click()
  await shelfChoice(page, 'Textures').click()
  await expect(textureShelf(page)).toBeVisible()
}

async function selectNewWall(page: Page): Promise<void> {
  await drawWall(page, { x: 120, y: 200 }, { x: 520, y: 200 })
  await selectors.selectTool(page).click()
  const proxy = selectors.wallProxy(page)
  await proxy.focus()
  await page.keyboard.press('Enter')
  await expect(proxy).toHaveAttribute('aria-selected', 'true')
}

// Tab visits the search box, the era chips, then the swatches in list order.
async function tabToSwatch(page: Page, swatch: Locator): Promise<void> {
  await textureShelf(page).getByRole('searchbox', { name: 'Search textures' }).focus()
  for (let presses = 0; presses < TAB_PRESS_LIMIT && !(await isFocused(swatch)); presses += 1) {
    await page.keyboard.press('Tab')
  }
  await expect(swatch).toBeFocused()
}

const isFocused = (locator: Locator) =>
  locator.evaluate((element) => element === document.activeElement)

async function previewWidth(swatch: Locator): Promise<number> {
  return swatch.locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth)
}

test('lists pack textures as swatches and applies one from the keyboard', async ({ page }) => {
  await serveSwatchSamples(page)
  await page.goto('/')
  await webFontsSettled(page)

  await openTexturesShelf(page)
  await expect(swatches(page)).toHaveCount(3)
  for (const name of [SHIPPED_NAME, DECLARED_NAME, UNDECLARED_NAME]) {
    await expect(swatchNamed(page, name)).toHaveAccessibleName(new RegExp(`^${name}, .+ × .+$`))
  }

  // A swatch reads its image once it scrolls into view, and the rail shows about one at a time.
  const declared = swatchNamed(page, DECLARED_NAME)
  await declared.scrollIntoViewIfNeeded()
  await expect(declared).toHaveAttribute('data-swatch-image', 'thumbnail')
  for (const name of [SHIPPED_NAME, UNDECLARED_NAME]) {
    const swatch = swatchNamed(page, name)
    await swatch.scrollIntoViewIfNeeded()
    await expect(swatch).toHaveAttribute('data-swatch-image', 'texture')
    expect(await previewWidth(swatch)).toBeLessThanOrEqual(SWATCH_PREVIEW_LIMIT_PX)
  }

  await expect(page.getByText(SELECT_HINT)).toBeVisible()
  for (const swatch of await swatches(page).all()) {
    await expect(swatch).toHaveAttribute('aria-disabled', 'true')
  }

  await shelfChoice(page, 'Furniture').click()
  await expect(page.getByRole('region', { name: 'Furniture library' })).toBeVisible()
  await expect(page.getByText(SHIPPED_NAME)).toHaveCount(0)
  await expect(page.getByText(DECLARED_NAME)).toHaveCount(0)
  await expect(page.getByText(UNDECLARED_NAME)).toHaveCount(0)

  await selectNewWall(page)
  await openTexturesShelf(page)
  const target = swatchNamed(page, DECLARED_NAME)
  await expect(page.getByText(SELECT_HINT)).toBeHidden()
  await expect(target).not.toHaveAttribute('aria-disabled', 'true')
  await tabToSwatch(page, target)
  await page.keyboard.press('Enter')
  await expect(target).toHaveAttribute('aria-pressed', 'true')

  await page.keyboard.press('ControlOrMeta+z')
  await expect(target).toHaveAttribute('aria-pressed', 'false')

  await page.keyboard.press('Escape')
  await expect(page.getByText(SELECT_HINT)).toBeVisible()
  await expect(target).toHaveAttribute('aria-disabled', 'true')
})
