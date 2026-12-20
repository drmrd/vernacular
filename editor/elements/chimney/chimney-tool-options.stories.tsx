import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect } from 'storybook/test'
import { ActiveToolProvider } from '../../tools/active-tool-provider'
import { ChimneyToolOptions } from './chimney-tool-options'
import { ChimneyToolProvider } from './chimney-tool-rotation'

const meta: Meta<typeof ChimneyToolOptions> = {
  title: 'Editor/Elements/ChimneyToolOptions',
  component: ChimneyToolOptions,
  tags: ['autodocs'],
  render: () => (
    <ActiveToolProvider>
      <ChimneyToolProvider>
        <ChimneyToolOptions />
      </ChimneyToolProvider>
    </ActiveToolProvider>
  ),
}

export default meta

type Story = StoryObj<typeof ChimneyToolOptions>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByLabelText('Placement angle (deg)')).toHaveValue('0')
  },
}
