// editor/elements/inspector-panel-width-story-support.tsx
import type { Decorator } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'

/** The width of the inspector panel in the editor frame, in CSS pixels. */
export const INSPECTOR_PANEL_WIDTH_PX = 240

const PANEL_TEST_ID = 'inspector-panel'
const SUBPIXEL_SLACK_PX = 0.5

/** Renders a story in a container as wide as the inspector panel, so overflow shows up. */
export const atInspectorPanelWidth: Decorator = (story) => (
  <div data-testid={PANEL_TEST_ID} style={{ width: INSPECTOR_PANEL_WIDTH_PX }}>
    {story()}
  </div>
)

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
