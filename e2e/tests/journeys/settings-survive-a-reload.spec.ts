import { test, expect, type Locator, type Page } from '@playwright/test'
import { gotoEditor, selectors } from './support'

const THEME_KEY = 'vernacular.settings.theme'
const SNAP_PREFERENCES_KEY = 'vernacular.settings.snapPreferences'
const OLDER_SNAP_PREFERENCES_KEY = 'vernacular.snap-preferences'

// The text that an older build stored: the preferences as JSON, with the grid kind off and a
// catch radius that differs from the default, so the carried value is plainly the stored one.
const OLDER_SNAP_PREFERENCES_TEXT = JSON.stringify({
  enabled: true,
  kinds: {
    endpoint: true,
    intersection: true,
    midpoint: true,
    edge: true,
    angle: true,
    perpendicular: true,
    parallel: true,
    grid: false,
    trace: false,
  },
  pixelRadius: 14,
})

// The themed wrapper exposes the resolved theme as an attribute, so the specs read that
// rather than a color.
const themedShell = (page: Page) => page.locator('.design-system-theme')

const storedText = (page: Page, key: string) =>
  page.evaluate((storageKey) => window.localStorage.getItem(storageKey), key)

// The colors that show at the height `y` across the middle of the page (the middle of the
// page by default) and on the text of `text`, beside the colors that the theme around that
// text names for a surface and for its text.
const colorsAround = (text: Locator, y?: number) =>
  text.evaluate((element, height) => {
    const swatch = document.createElement('span')
    swatch.style.backgroundColor = 'var(--color-surface)'
    swatch.style.color = 'var(--color-text)'
    element.closest('[data-theme]')?.appendChild(swatch)
    const { backgroundColor, color } = getComputedStyle(swatch)
    const themed = { background: backgroundColor, text: color }
    swatch.remove()

    const clear = 'rgba(0, 0, 0, 0)'
    let painted = document.elementFromPoint(window.innerWidth / 2, height ?? window.innerHeight / 2)
    while (painted && getComputedStyle(painted).backgroundColor === clear) {
      painted = painted.parentElement
    }
    const background = painted ? getComputedStyle(painted).backgroundColor : clear
    return { shown: { background, text: getComputedStyle(element).color }, themed }
  }, y)

// Opens the application with the Dark theme stored and holds it on its loading screen.
async function gotoDarkLoadingScreen(page: Page): Promise<Locator> {
  await page.addInitScript((key) => {
    window.localStorage.setItem(key, '"dark"')
    // Storage that never answers holds the application on its loading screen.
    StorageManager.prototype.getDirectory = () => new Promise<never>(() => undefined)
    IDBFactory.prototype.open = () => new EventTarget() as IDBOpenDBRequest
  }, THEME_KEY)
  await page.goto('/')
  const loading = page.getByText('Loading project...')
  await expect(loading).toBeVisible()
  return loading
}

// Reload the page and wait until the editor is ready again.
async function reloadEditor(page: Page): Promise<void> {
  await page.reload()
  await expect(selectors.planCanvas(page)).toBeVisible()
}

test.use({ colorScheme: 'light' })

test('keeps the chosen theme after a reload', async ({ page }) => {
  await gotoEditor(page)
  await expect(themedShell(page)).toHaveAttribute('data-theme', 'light')

  await page.getByRole('banner').getByRole('button', { name: 'Settings', exact: true }).click()
  await page
    .getByRole('dialog', { name: 'Settings' })
    .getByRole('group', { name: 'Theme' })
    .getByRole('button', { name: 'Dark', exact: true })
    .click()
  await expect(themedShell(page)).toHaveAttribute('data-theme', 'dark')

  await reloadEditor(page)
  await expect(themedShell(page)).toHaveAttribute('data-theme', 'dark')
  await expect.poll(() => storedText(page, THEME_KEY)).toBe('"dark"')
})

test('paints the loading screen in the stored theme', async ({ page }) => {
  const loading = await gotoDarkLoadingScreen(page)

  const { shown, themed } = await colorsAround(loading)
  expect(shown).toEqual(themed)
})

test('paints the loading screen up to the body margin at the top', async ({ page }) => {
  const loading = await gotoDarkLoadingScreen(page)
  const bodyMargin = await page.evaluate(() => {
    const { marginTop, marginBottom } = getComputedStyle(document.body)
    return { top: parseFloat(marginTop), bottom: parseFloat(marginBottom) }
  })

  const { shown, themed } = await colorsAround(loading, bodyMargin.top + 1)
  expect.soft(shown).toEqual(themed)

  const extraScroll = await page.evaluate(
    () => document.documentElement.scrollHeight - document.documentElement.clientHeight,
  )
  expect(extraScroll).toBeLessThanOrEqual(bodyMargin.top + bodyMargin.bottom)
})

test('keeps the snap preferences that an older build stored', async ({ page }) => {
  // The first start finds nothing stored. The older text is then put in place from inside
  // the page, once, and only the reload that follows can see it: no script runs again at
  // that load, so nothing can restore the older key after the application has carried it.
  await gotoEditor(page)
  await page.evaluate(([key, text]) => window.localStorage.setItem(key, text), [
    OLDER_SNAP_PREFERENCES_KEY,
    OLDER_SNAP_PREFERENCES_TEXT,
  ] as const)
  expect(await storedText(page, SNAP_PREFERENCES_KEY)).toBeNull()

  await reloadEditor(page)

  await page.getByRole('button', { name: /^Snap/ }).click()
  await expect(page.getByRole('checkbox', { name: 'Grid' })).not.toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Midpoint' })).toBeChecked()
  expect(await storedText(page, OLDER_SNAP_PREFERENCES_KEY)).toBeNull()
  expect(await storedText(page, SNAP_PREFERENCES_KEY)).toBe(OLDER_SNAP_PREFERENCES_TEXT)
})
