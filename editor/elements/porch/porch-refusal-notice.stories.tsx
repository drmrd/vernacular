import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { PorchRefusalNotice } from './porch-refusal-notice'

const meta: Meta<typeof PorchRefusalNotice> = {
  title: 'Editor/Elements/PorchRefusalNotice',
  component: PorchRefusalNotice,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth],
  args: { message: 'A roof needs at least one eave edge' },
}

export default meta

type Story = StoryObj<typeof PorchRefusalNotice>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('alert')).toBeVisible()
  },
}
