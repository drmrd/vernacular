import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect } from 'storybook/test'
import { crossGableRoof } from '../../../core/roof/joined-roof-samples-test-support'
import { RoofGableNotices } from './roof-gable-notices'

const NORTH_Y_PAST_THE_MAIN_RIDGE_MM = 5000

const meta: Meta<typeof RoofGableNotices> = {
  title: 'Editor/Elements/RoofGableNotices',
  component: RoofGableNotices,
  tags: ['autodocs'],
  args: {
    roof: crossGableRoof(NORTH_Y_PAST_THE_MAIN_RIDGE_MM),
    edgeIds: ['north'],
    northBearing: undefined,
  },
}

export default meta

type Story = StoryObj<typeof RoofGableNotices>

export const NorthWall: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('status')).toHaveTextContent('The north gable-end wall')
  },
}

export const BothWalls: Story = {
  args: { edgeIds: ['south', 'north'] },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getAllByRole('status')).toHaveLength(2)
  },
}
