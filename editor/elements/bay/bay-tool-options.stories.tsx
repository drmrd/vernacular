import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect } from 'storybook/test'
import { BayToolOptions } from './bay-tool-options'

const meta: Meta<typeof BayToolOptions> = {
  title: 'Editor/Elements/BayToolOptions',
  component: BayToolOptions,
  tags: ['autodocs'],
}

export default meta

type Story = StoryObj<typeof BayToolOptions>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByLabelText('Bay type')).toHaveValue('canted-bay')
    await expect(screen.getByLabelText('Bay preset')).toHaveValue('degrees-45')
  },
}
