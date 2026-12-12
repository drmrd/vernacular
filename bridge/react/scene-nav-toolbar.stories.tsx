import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent, fn } from 'storybook/test'
import { SceneNavToolbar } from './scene-nav-toolbar'
import './scene-nav-toolbar.css'

const meta: Meta<typeof SceneNavToolbar> = {
  title: 'Bridge/SceneNavToolbar',
  component: SceneNavToolbar,
  tags: ['autodocs'],
  args: {
    mode: 'orbit',
    onModeChange: () => {},
    onReset: () => {},
    onToggleRoof: fn(),
  },
}

export default meta

type Story = StoryObj<typeof SceneNavToolbar>

const WHOLE_BUILDING_REASON = 'Roofs show in the whole-building view'

export const ShowRoofInTheWholeBuilding: Story = {
  args: { scope: 'building', showRoof: true },
  play: async ({ canvasElement, args }) => {
    const button = within(canvasElement).getByRole('button', { name: 'Show roof' })
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(button)
    await expect(args.onToggleRoof).toHaveBeenCalledTimes(1)
  },
}

export const ShowRoofInTheOneFloorView: Story = {
  args: { scope: 'floor', showRoof: true },
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole('button', { name: 'Show roof' })
    await expect(button).toHaveAttribute('aria-disabled', 'true')
    button.focus()
    await expect(button).toHaveAccessibleDescription(WHOLE_BUILDING_REASON)
  },
}
