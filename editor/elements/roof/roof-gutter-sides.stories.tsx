import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn, within, expect } from 'storybook/test'
import type { Roof } from '../../../core'
import {
  gutteredHipRoof,
  hipRoofWithGutters,
  HOUSE_GUTTER,
} from '../../../core/roof/roof-gutter-samples-test-support'
import { inEditorSession } from '../editor-session-decorator-test-support'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { gutteredEaves } from './guttered-eaves'
import { RoofGutterSides } from './roof-gutter-sides'
import { roofSideNames } from './roof-side-names'

const NORTH_BEARING = 0
const SMALL_GUTTER = { ...HOUSE_GUTTER, width: 150, depth: 100 }

function sidesOf(roof: Roof) {
  const eaves = roof.outline.filter(({ kind }) => kind === 'eave')
  const names = roofSideNames(roof, NORTH_BEARING)
  return { ownerId: roof.id, eaves, names, guttered: gutteredEaves(eaves) }
}

const meta: Meta<typeof RoofGutterSides> = {
  title: 'Editor/Elements/RoofGutterSides',
  component: RoofGutterSides,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth, inEditorSession],
  args: { units: 'metric', newGutter: HOUSE_GUTTER, onChange: fn() },
}

export default meta

type Story = StoryObj<typeof RoofGutterSides>

export const ClosedWhileTheGuttersAgree: Story = {
  args: sidesOf(gutteredHipRoof()),
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByText('By side')).toBeVisible()
    await expect(screen.getByText('North side')).not.toBeVisible()
  },
}

export const OpenWhileTheGuttersDiffer: Story = {
  args: sidesOf(hipRoofWithGutters({ south: HOUSE_GUTTER, east: SMALL_GUTTER })),
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('checkbox', { name: 'South side' })).toBeChecked()
    await expect(screen.getByRole('checkbox', { name: 'East side' })).toBeChecked()
    await expect(screen.getByRole('checkbox', { name: 'North side' })).not.toBeChecked()
    await expect(screen.getByLabelText('South side gutter width')).toHaveValue('0.2')
    await expect(screen.getByLabelText('East side gutter width')).toHaveValue('0.15')
    await expect(screen.queryByLabelText('North side gutter width')).toBeNull()
  },
}
