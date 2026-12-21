import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn, within, expect } from 'storybook/test'
import { entryBayPorch } from '../../../core/porch/porch-inside-corner-samples-test-support'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { PorchRoofSides } from './porch-roof-sides'

const meta: Meta<typeof PorchRoofSides> = {
  title: 'Editor/Elements/PorchRoofSides',
  component: PorchRoofSides,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth],
  args: { porch: samplePorch(), onPressOutline: fn() },
}

export default meta

type Story = StoryObj<typeof PorchRoofSides>

export const RectanglePorch: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    for (const name of ['South edge', 'East edge', 'West edge']) {
      const row = within(screen.getByRole('group', { name }))
      await expect(row.getByRole('button', { name: 'Eave' })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      await expect(row.getByRole('button', { name: 'Gable' })).toBeVisible()
      await expect(row.getByRole('button', { name: 'Against a wall' })).toBeVisible()
    }
  },
}

export const PorchWithAnEntryBay: Story = {
  args: { porch: entryBayPorch() },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('group', { name: 'South edge 1' })).toBeVisible()
    await expect(screen.getByRole('group', { name: 'South edge 2' })).toBeVisible()
    await expect(screen.getAllByRole('group')).toHaveLength(6)
  },
}
