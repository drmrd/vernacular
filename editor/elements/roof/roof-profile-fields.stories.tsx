import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn, within, expect } from 'storybook/test'
import {
  MANSARD_BREAK_HEIGHT_MM,
  MANSARD_UPPER_PITCH,
} from '../../../core/roof/two-plane-roof-samples-test-support'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { RoofProfileFields } from './roof-profile-fields'

const meta: Meta<typeof RoofProfileFields> = {
  title: 'Editor/Elements/RoofProfileFields',
  component: RoofProfileFields,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth],
  args: {
    inputIds: { breakHeight: 'story-break-height', upperPitch: 'story-upper-pitch' },
    profile: { breaks: [{ height: MANSARD_BREAK_HEIGHT_MM, pitchAbove: MANSARD_UPPER_PITCH }] },
    units: 'imperial',
    onChangeProfile: fn(),
  },
}

export default meta

type Story = StoryObj<typeof RoofProfileFields>

export const Mansard: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByLabelText('Break height')).toBeVisible()
    await expect(screen.getByLabelText('Upper pitch')).toBeVisible()
  },
}

export const Metric: Story = {
  args: { units: 'metric' },
}

export const LevelDeckAbove: Story = {
  args: { profile: { breaks: [{ height: MANSARD_BREAK_HEIGHT_MM, pitchAbove: 0 }] } },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByLabelText('Upper pitch')).toBeVisible()
  },
}

export const NoProfile: Story = {
  args: { profile: undefined },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.queryByLabelText('Break height')).not.toBeInTheDocument()
  },
}
