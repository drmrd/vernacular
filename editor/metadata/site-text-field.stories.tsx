import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'
import { COORDINATE_HINT } from './coordinate-entry'
import { SiteTextField } from './site-text-field'

const meta: Meta<typeof SiteTextField> = {
  title: 'Editor/SiteTextField',
  component: SiteTextField,
  tags: ['autodocs'],
}

export default meta

type Story = StoryObj<typeof SiteTextField>

export const Default: Story = {
  args: { label: 'Latitude', text: '41.5', onType: fn(), onCommit: fn(), onEscape: fn() },
  play: async ({ args, canvasElement }) => {
    const input = within(canvasElement).getByLabelText('Latitude')
    await expect(input).toHaveValue('41.5')
    await expect(input).toBeValid()

    await userEvent.type(input, '2{Enter}')
    await expect(args.onType).toHaveBeenCalledWith('41.52')
    await expect(args.onCommit).toHaveBeenCalledTimes(1)
    await expect(input).toHaveFocus()
  },
}

export const Refused: Story = {
  args: {
    label: 'Longitude',
    text: '87W',
    error: COORDINATE_HINT,
    onType: fn(),
    onCommit: fn(),
    onEscape: fn(),
  },
  play: async ({ canvasElement }) => {
    const input = within(canvasElement).getByLabelText('Longitude')
    await expect(input).toBeInvalid()
    await expect(input).toHaveAccessibleDescription(COORDINATE_HINT)
  },
}
