import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn, within, expect } from 'storybook/test'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { PorchRoofGroup } from './porch-roof-group'

const meta: Meta<typeof PorchRoofGroup> = {
  title: 'Editor/Elements/PorchRoofGroup',
  component: PorchRoofGroup,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth],
  args: {
    porch: samplePorch(),
    units: 'imperial',
    onCommit: fn(),
    onPress: fn(),
    period: 'victorian',
    onPressForm: fn(),
    onPressOutline: fn(),
  },
}

export default meta

type Story = StoryObj<typeof PorchRoofGroup>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('checkbox', { name: 'Roof' })).toBeChecked()
    await expect(screen.getByLabelText('Pitch')).toBeVisible()
    await expect(screen.getByLabelText('Overhang')).toBeVisible()
  },
}
