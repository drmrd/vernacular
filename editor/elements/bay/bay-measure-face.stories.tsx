import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect } from 'storybook/test'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { BayMeasureFaceChoice } from './bay-measure-face'

const meta: Meta<typeof BayMeasureFaceChoice> = {
  title: 'Editor/Elements/BayMeasureFaceChoice',
  component: BayMeasureFaceChoice,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth],
}

export default meta

type Story = StoryObj<typeof BayMeasureFaceChoice>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const choice = within(canvasElement).getByRole('group', { name: 'Measure at' })
    await expect(within(choice).getByRole('button', { name: 'Outer face' })).toBeVisible()
    await expect(within(choice).getByRole('button', { name: 'Inner face' })).toBeVisible()
  },
}
