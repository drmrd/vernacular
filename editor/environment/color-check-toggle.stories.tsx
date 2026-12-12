import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { ColorCheckToggle } from './color-check-toggle'

const meta: Meta<typeof ColorCheckToggle> = {
  title: 'Editor/ColorCheckToggle',
  component: ColorCheckToggle,
  tags: ['autodocs'],
  args: {
    colorCheck: false,
    unavailable: false,
    onColorCheckChange: fn(),
  },
}

export default meta

type Story = StoryObj<typeof ColorCheckToggle>

export const Default: Story = {}

export const Pressed: Story = {
  args: { colorCheck: true },
}

export const UnavailableInDrafting: Story = {
  args: { unavailable: true },
}
