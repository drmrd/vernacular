import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect } from 'storybook/test'
import { UnknownOption } from './unknown-option'

const meta: Meta<typeof UnknownOption> = {
  title: 'Design System/UnknownOption',
  component: UnknownOption,
  tags: ['autodocs'],
  args: { value: 'cloakroom', known: false },
  render: (args) => (
    <select aria-label="Purpose" defaultValue={args.value}>
      <option value="">Untagged</option>
      <UnknownOption {...args} />
    </select>
  ),
}

export default meta

type Story = StoryObj<typeof UnknownOption>

export const Unknown: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('combobox')).toHaveDisplayValue('Unknown (cloakroom)')
  },
}
