import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn, within, expect } from 'storybook/test'
import { preferencesForUnits } from '../../../core'
import { HOUSE_WALL_THICKNESS_MM, southBay } from '../../../core/bay/bay-house-test-support'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { BayFacetWindowFields } from './bay-facet-window-fields'

const meta: Meta<typeof BayFacetWindowFields> = {
  title: 'Editor/Elements/BayFacetWindowFields',
  component: BayFacetWindowFields,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth],
  args: {
    bay: southBay(),
    hostThickness: HOUSE_WALL_THICKNESS_MM,
    face: 'outer',
    preferences: preferencesForUnits('metric'),
    onWindowChange: fn(),
  },
}

export default meta

type Story = StoryObj<typeof BayFacetWindowFields>

export const WindowThatFillsItsFacet: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByLabelText('Facet')).toHaveDisplayValue('Left side')
    await expect(screen.getByLabelText('Window')).toBeChecked()
    await expect(screen.getByLabelText('Window width')).toHaveValue('')
  },
}

export const BlankFacet: Story = {
  args: { bay: southBay({ facets: [{}, {}, {}] }) },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByLabelText('Window')).not.toBeChecked()
    await expect(screen.queryByLabelText('Window type')).toBeNull()
  },
}
