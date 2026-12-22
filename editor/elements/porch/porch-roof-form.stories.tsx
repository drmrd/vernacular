import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn, within, expect } from 'storybook/test'
import { wrapAroundPorch } from '../../../core/porch/porch-inside-corner-samples-test-support'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { PorchRoofForm } from './porch-roof-form'

const meta: Meta<typeof PorchRoofForm> = {
  title: 'Editor/Elements/PorchRoofForm',
  component: PorchRoofForm,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth],
  args: { porch: samplePorch(), period: 'victorian', onPressForm: fn() },
}

export default meta

type Story = StoryObj<typeof PorchRoofForm>

export const RectanglePorch: Story = {
  play: async ({ canvasElement }) => {
    const group = within(within(canvasElement).getByRole('group', { name: 'Roof form' }))
    await expect(group.getByRole('button', { name: 'Hip' })).toHaveAttribute('aria-pressed', 'true')
    await expect(group.getByRole('button', { name: 'Gable' })).toBeVisible()
    await expect(group.getByRole('button', { name: 'Shed' })).toBeVisible()
  },
}

export const PorchWithInsideCorners: Story = {
  args: { porch: wrapAroundPorch() },
  play: async ({ canvasElement }) => {
    const group = within(within(canvasElement).getByRole('group', { name: 'Roof form' }))
    await expect(group.getAllByRole('button')).toHaveLength(2)
  },
}
