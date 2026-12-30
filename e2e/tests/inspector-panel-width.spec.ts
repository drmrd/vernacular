import { test, expect, type Locator, type Page } from '@playwright/test'
import { selectAPorchWithSouthStepsAgainstTheFrontWall } from './journeys/porch-steps-support'
import { gotoEditor, openPlantedProject, selectors } from './journeys/support'

// The inspector panel is narrow. Nothing in it is wider than the panel, so the panel never
// scrolls sideways, the unit picker of a length field shows whole, and a focus ring has room.

// Each unit system with the unit its pickers offer first, which shows that the fields follow it.
const UNIT_SYSTEMS = [
  { system: 'Metric', unit: 'm' },
  { system: 'Imperial', unit: 'ft' },
]

const inspectorOf = (page: Page) => page.getByRole('complementary', { name: 'Inspector' })

// The part of the inspector that scrolls. It has no role or name of its own.
const paneBodyOf = (page: Page) => inspectorOf(page).locator('.ds-app-frame__pane-body')

async function selectThroughProxy(page: Page, name: string): Promise<void> {
  const proxy = page.getByRole('option', { name })
  await proxy.focus()
  await page.keyboard.press('Enter')
  await expect(proxy).toHaveAttribute('aria-selected', 'true')
}

// Focuses each control of the pane body in turn and gives the names of those that draw no focus
// ring, or whose ring crosses the left or the right edge that the pane body clips at.
async function controlsWithACutFocusRing(page: Page): Promise<string[]> {
  // A key press first, so that the focus moved from the script shows its ring.
  await page.keyboard.press('Tab')
  return paneBodyOf(page).evaluate((pane) => {
    // How far a ring reaches out from the box of its control.
    const reachOf = (style: CSSStyleDeclaration) => {
      const outline =
        style.outlineStyle === 'none'
          ? 0
          : parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset)
      const shadows = style.boxShadow.split(/,(?![^(]*\))/).map((shadow) => {
        const [x = 0, , blur = 0, spread = 0] = (shadow.match(/-?[\d.]+px/g) ?? []).map(parseFloat)
        return Math.abs(x) + blur + spread
      })
      return Math.max(outline, ...shadows)
    }
    // A disabled control, or one in a closed section, takes no focus.
    const controls = [...pane.querySelectorAll<HTMLElement>('input, select, button')].filter(
      (control) => !control.matches(':disabled') && control.checkVisibility(),
    )
    const cut = controls.flatMap((control) => {
      // Firefox draws no ring on a control that a script focuses unless it is asked to.
      control.focus({ focusVisible: true } as FocusOptions)
      const ring = reachOf(getComputedStyle(control))
      const box = control.getBoundingClientRect()
      const left = pane.getBoundingClientRect().left + pane.clientLeft
      const fits =
        ring > 0 && box.left - ring >= left && box.right + ring <= left + pane.clientWidth
      return fits ? [] : [control.getAttribute('aria-label') || control.id || control.textContent]
    })
    pane.scrollLeft = 0
    return cut.map(String)
  })
}

async function expectThePickerWhole(page: Page, picker: Locator): Promise<void> {
  await picker.scrollIntoViewIfNeeded()
  // Scrolling to the picker may also scroll sideways, which would hide that it is cut off.
  await paneBodyOf(page).evaluate((pane) => (pane.scrollLeft = 0))
  await expect.soft(picker, 'the unit picker').toBeInViewport({ ratio: 1 })
}

async function expectThePanelToHoldItsContent(page: Page, pickerName: string): Promise<void> {
  for (const { system, unit } of UNIT_SYSTEMS) {
    await page.getByRole('button', { name: system, exact: true }).click()
    const picker = inspectorOf(page).getByRole('group', { name: pickerName }).first()
    await expect(picker.getByRole('button', { name: unit, exact: true })).toBeVisible()

    const widths = await paneBodyOf(page).evaluate((pane) => ({
      scroll: pane.scrollWidth,
      client: pane.clientWidth,
    }))
    expect.soft(widths.scroll, `${system} scroll width`).toBeLessThanOrEqual(widths.client)
    await expectThePickerWhole(page, picker)
    const cut = await controlsWithACutFocusRing(page)
    expect.soft(cut, `${system} controls with a cut focus ring`).toEqual([])
  }
}

test.describe('The width of the inspector panel', () => {
  test.beforeEach(({ browserName }) => {
    test.skip(
      browserName === 'webkit',
      'Headless WebKit does not render the editor shell, so the plan is unreachable',
    )
  })

  test('holds the floor heights with nothing selected', async ({ page }) => {
    await gotoEditor(page)
    // Only a floor with a floor above it shows the structure row.
    await selectors.addFloorButton(page).click()
    await page.getByRole('button', { name: 'Ground', exact: true }).click()
    await expect(inspectorOf(page).getByRole('textbox', { name: 'Story height' })).toBeVisible()
    await expect(
      inspectorOf(page).getByRole('textbox', { name: 'Floor structure above' }),
    ).toBeVisible()
    await expect(inspectorOf(page).getByRole('combobox', { name: 'Project period' })).toBeVisible()
    await expect(inspectorOf(page).getByRole('combobox', { name: 'Floor period' })).toBeVisible()

    await expectThePanelToHoldItsContent(page, 'Ceiling height unit')
  })

  test('holds the fields of a porch with steps, a railing, supports, and a roof', async ({
    page,
  }) => {
    await gotoEditor(page)
    await selectAPorchWithSouthStepsAgainstTheFrontWall(page)
    await inspectorOf(page).getByRole('checkbox', { name: 'Railing' }).check()

    await expectThePanelToHoldItsContent(page, 'Deck drop unit')
  })

  test('holds the fields and the finishes of a chimney stack', async ({ page }) => {
    await openPlantedProject(page)
    await selectThroughProxy(page, 'Chimney 1')

    await expectThePanelToHoldItsContent(page, 'Width unit')
  })

  test('holds the fields, the gutters, and the finishes of a roof', async ({ page }) => {
    await openPlantedProject(page)
    await selectThroughProxy(page, 'Roof 1')
    await inspectorOf(page).getByRole('checkbox', { name: 'Box gutters on all eaves' }).check()
    await inspectorOf(page).getByText('By side', { exact: true }).click()

    await expectThePanelToHoldItsContent(page, 'Overhang unit')
  })
})
