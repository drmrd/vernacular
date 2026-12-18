import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn, within, expect } from 'storybook/test'
import { atInspectorPanelWidth } from './inspector-panel-width-story-support'
import { PlateHeightField } from './plate-height-field'

const WALL_HEIGHT_MM = 2400
const STORED_HEIGHT_MM = 2700

const meta: Meta<typeof PlateHeightField> = {
  title: 'Editor/Elements/PlateHeightField',
  component: PlateHeightField,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth],
  args: {
    inputId: 'plate-height-sample',
    units: 'imperial',
    plateHeight: STORED_HEIGHT_MM,
    followsWalls: false,
    onCommit: fn(),
    onUseWallHeight: fn(),
  },
}

export default meta

type Story = StoryObj<typeof PlateHeightField>

export const FollowingTheWalls: Story = {
  args: { plateHeight: WALL_HEIGHT_MM, followsWalls: true },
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
