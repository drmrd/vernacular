import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn, within, expect } from 'storybook/test'
import { DEFAULT_PORCH_SUPPORTS } from '../../../core'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { porchWithoutSupports } from './porch-inspector-test-support'
import { PorchPartGroup } from './porch-part-group'

const meta: Meta<typeof PorchPartGroup<'supports'>> = {
  title: 'Editor/Elements/PorchPartGroup',
  component: PorchPartGroup,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth],
  args: {
    porch: samplePorch(),
    part: 'supports',
    label: 'Supports',
    defaultValue: DEFAULT_PORCH_SUPPORTS,
    onPress: fn(),
    children: <p>Fields of the part</p>,
  },
}

export default meta

type Story = StoryObj<typeof PorchPartGroup<'supports'>>

export const PartOff: Story = {
  args: { porch: porchWithoutSupports() },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('checkbox', { name: 'Supports' })).not.toBeChecked()
    await expect(screen.queryByText('Fields of the part')).not.toBeInTheDocument()
  },
}

export const PartOn: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('checkbox', { name: 'Supports' })).toBeChecked()
    await expect(screen.getByText('Fields of the part')).toBeVisible()
  },
}
