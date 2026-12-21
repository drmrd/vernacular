import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, within } from 'storybook/test'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { AddPorchPartButton } from './add-porch-part-button'

const meta: Meta<typeof AddPorchPartButton> = {
  title: 'Editor/Elements/AddPorchPartButton',
  component: AddPorchPartButton,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth],
  args: {
    label: 'Add steps',
    unavailableReason: undefined,
    onPointerPress: fn(),
    onKeyboardPress: fn(),
  },
}

export default meta

type Story = StoryObj<typeof AddPorchPartButton>

export const Available: Story = {
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole('button', { name: 'Add steps' })
    await expect(button).toBeVisible()
    await expect(button).not.toHaveAttribute('aria-disabled')
  },
}

export const UnavailableWithAReason: Story = {
  args: { unavailableReason: 'No open side has room for steps' },
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole('button', { name: 'Add steps' })
    await expect(button).toHaveAttribute('aria-disabled', 'true')
    await expect(button).toHaveAccessibleDescription('No open side has room for steps')
  },
}
