// editor/elements/inspector-panel-width-story-support.tsx
import type { Decorator } from '@storybook/react-vite'

/** The width of the inspector panel in the editor frame, in CSS pixels. */
export const INSPECTOR_PANEL_WIDTH_PX = 240

/** Renders a story in a container as wide as the inspector panel, so overflow shows up. */
export const atInspectorPanelWidth: Decorator = (story) => (
  <div style={{ width: INSPECTOR_PANEL_WIDTH_PX }}>{story()}</div>
)
