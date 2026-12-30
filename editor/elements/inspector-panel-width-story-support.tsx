// editor/elements/inspector-panel-width-story-support.tsx
import type { Decorator } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'

/** The width of the inspector panel in the editor frame, in CSS pixels. */
export const INSPECTOR_PANEL_WIDTH_PX = 240

// The panel's padding and border take the rest of its width, so this is all a field gets.
const INSPECTOR_CONTENT_WIDTH_PX = 223

/** The width that the site panel has for its content, in CSS pixels. */
const SITE_PANEL_WIDTH_PX = 176

const PANEL_TEST_ID = 'inspector-panel'
const SUBPIXEL_SLACK_PX = 0.5

function atPanelWidth(width: number): Decorator {
  return (story) => (
    <div data-testid={PANEL_TEST_ID} style={{ width }}>
      {story()}
    </div>
  )
}

/** Renders a story in a container as wide as the inspector panel, so overflow shows up. */
export const atInspectorPanelWidth = atPanelWidth(INSPECTOR_PANEL_WIDTH_PX)

/** Renders a story in a container as wide as the content of the inspector panel. */
export const atInspectorContentWidth = atPanelWidth(INSPECTOR_CONTENT_WIDTH_PX)

/** Renders a story in a container as narrow as the site panel. */
export const atSitePanelWidth = atPanelWidth(SITE_PANEL_WIDTH_PX)

/** Fails with the labels of the buttons of the named group that end outside the panel box. */
export async function expectButtonsInsidePanel(
  canvasElement: HTMLElement,
  groupName: string,
): Promise<void> {
  const screen = within(canvasElement)
  const panelRight = screen.getByTestId(PANEL_TEST_ID).getBoundingClientRect().right
  const group = screen.getByRole('group', { name: groupName })
  const outside = within(group)
    .getAllByRole('button')
    .filter((button) => button.getBoundingClientRect().right > panelRight + SUBPIXEL_SLACK_PX)
    .map((button) => button.textContent)
  await expect(outside).toEqual([])
}

/** Fails when the content of the panel box is wider than the box. */
export async function expectPanelNotToScrollSideways(canvasElement: HTMLElement): Promise<void> {
  const panel = within(canvasElement).getByTestId(PANEL_TEST_ID)
  await expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth)
}

/**
 * Fails when the text of a closed select does not fit the content width of the inspector panel. A
 * select in a field is stretched to the panel however long its options are, so this measures a copy
 * that takes the width of its widest option.
 */
export async function expectSelectTextNotCutOff(select: HTMLElement): Promise<void> {
  const copy = select.cloneNode(true) as HTMLElement
  copy.removeAttribute('id')
  copy.style.width = 'max-content'
  select.after(copy)
  const { width } = copy.getBoundingClientRect()
  copy.remove()
  await expect(width).toBeLessThanOrEqual(INSPECTOR_CONTENT_WIDTH_PX)
}
