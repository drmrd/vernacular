import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn, within, expect } from 'storybook/test'
import { preferencesForUnits } from '../../../core'
import { southBay } from '../../../core/bay/bay-house-test-support'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { BayDefaultWindowFields } from './bay-default-window-fields'

const meta: Meta<typeof BayDefaultWindowFields> = {
  title: 'Editor/Elements/BayDefaultWindowFields',
  component: BayDefaultWindowFields,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth],
  args: {
    bay: southBay(),
    preferences: preferencesForUnits('metric'),
    onChange: fn(),
    onApplyToAll: fn(),
  },
}

export default meta

type Story = StoryObj<typeof BayDefaultWindowFields>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByLabelText('Default window type')).toHaveValue('double-hung-window')
    await expect(screen.getByLabelText('Default jamb')).toHaveValue('0.15')
    await expect(screen.getByRole('button', { name: 'Apply to all facets' })).toBeVisible()
  },
}
