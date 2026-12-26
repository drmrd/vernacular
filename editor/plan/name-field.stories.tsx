import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent, fn } from 'storybook/test'
import { NameField } from './name-field'

const meta: Meta<typeof NameField> = {
  title: 'Editor/NameField',
  component: NameField,
  tags: ['autodocs'],
}

export default meta

type Story = StoryObj<typeof NameField>

const STORED_NAME = 'Chair'
const ENTERED_NAME = 'Reading Chair'

export const Default: Story = {
  args: { inputId: 'furniture-name-f1', name: STORED_NAME, onCommit: fn() },
  play: async ({ args, canvasElement }) => {
    const input = within(canvasElement).getByLabelText('Name')
    await expect(input).toHaveValue(STORED_NAME)

    await userEvent.clear(input)
    await userEvent.type(input, `${ENTERED_NAME}{Enter}`)
    await expect(input).toHaveFocus()

    await userEvent.tab()
    await expect(args.onCommit).toHaveBeenCalledTimes(1)
    await expect(args.onCommit).toHaveBeenCalledWith(ENTERED_NAME)
  },
}

export const Unnamed: Story = {
  args: { inputId: 'furniture-name-f2', name: '', onCommit: fn() },
  play: async ({ args, canvasElement }) => {
    const input = within(canvasElement).getByLabelText('Name')
    await expect(input).toHaveValue('')

    await userEvent.click(input)
    await userEvent.tab()
    await expect(args.onCommit).not.toHaveBeenCalled()
  },
}
