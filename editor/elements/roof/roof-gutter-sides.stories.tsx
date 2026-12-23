import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn, within, expect } from 'storybook/test'
import {
  gutteredHipRoof,
  hipRoofWithGutters,
  HOUSE_GUTTER,
} from '../../../core/roof/roof-gutter-samples-test-support'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { RoofGutterSides } from './roof-gutter-sides'

const SMALL_GUTTER = { ...HOUSE_GUTTER, width: 150, depth: 100 }

const meta: Meta<typeof RoofGutterSides> = {
  title: 'Editor/Elements/RoofGutterSides',
  component: RoofGutterSides,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth],
  args: { northBearing: 0, newGutter: HOUSE_GUTTER, onChange: fn() },
}

export default meta

type Story = StoryObj<typeof RoofGutterSides>

export const ClosedWhileTheGuttersAgree: Story = {
  args: { roof: gutteredHipRoof() },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByText('By side')).toBeVisible()
    await expect(screen.getByText('North side')).not.toBeVisible()
  },
}

export const OpenWhileTheGuttersDiffer: Story = {
  args: { roof: hipRoofWithGutters({ south: HOUSE_GUTTER, east: SMALL_GUTTER }) },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('checkbox', { name: 'South side' })).toBeChecked()
    await expect(screen.getByRole('checkbox', { name: 'East side' })).toBeChecked()
    await expect(screen.getByRole('checkbox', { name: 'North side' })).not.toBeChecked()
  },
}
