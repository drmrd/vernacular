import type { Meta, StoryObj } from '@storybook/react-vite'
import type { Roof } from '../../../core'
import { fn, within, expect } from 'storybook/test'
import { SAMPLE_PLATE_HEIGHT_MM, sampleRoof } from '../../../core/roof/roof-samples-test-support'
import { inEditorSession } from '../editor-session-decorator-test-support'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { RoofPlateHeight } from './roof-plate-height'

const LOW_PLATE_HEIGHT_MM = 1800

function roofFollowingTheWalls(): Roof {
  const roof = sampleRoof()
  delete roof.plateHeight
  return roof
}

const meta: Meta<typeof RoofPlateHeight> = {
  title: 'Editor/Elements/RoofPlateHeight',
  component: RoofPlateHeight,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth, inEditorSession],
  args: {
    roof: sampleRoof(),
    units: 'imperial',
    plateHeight: SAMPLE_PLATE_HEIGHT_MM,
    belowWalls: false,
    onCommit: fn(),
    onUseWallHeight: fn(),
  },
}

export default meta

type Story = StoryObj<typeof RoofPlateHeight>

export const FollowingTheWalls: Story = {
  args: { roof: roofFollowingTheWalls() },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('button', { name: 'Use wall height' })).toBeDisabled()
  },
}

export const SetByHand: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('button', { name: 'Use wall height' })).toBeEnabled()
  },
}

export const BelowTheWallHeight: Story = {
  args: {
    roof: sampleRoof({}, { plateHeight: LOW_PLATE_HEIGHT_MM }),
    plateHeight: LOW_PLATE_HEIGHT_MM,
    belowWalls: true,
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('status')).toHaveTextContent('The plate height is below')
  },
}
