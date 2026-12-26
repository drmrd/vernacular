import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn, within, expect, userEvent } from 'storybook/test'
import { preferencesForUnits } from '../../../core'
import { HOUSE_WALL_THICKNESS_MM, southBay } from '../../../core/bay/bay-house-test-support'
import { sampleBoxBay } from '../../../core/bay/bay-test-support'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { BaySizeFields } from './bay-size-fields'

const meta: Meta<typeof BaySizeFields> = {
  title: 'Editor/Elements/BaySizeFields',
  component: BaySizeFields,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth],
  args: {
    bay: southBay(),
    hostThickness: HOUSE_WALL_THICKNESS_MM,
    face: 'outer',
    preferences: preferencesForUnits('metric'),
    onChange: fn(),
    onPress: fn(),
  },
}

export default meta

type Story = StoryObj<typeof BaySizeFields>

export const CantedBay: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByLabelText('Left side')).toHaveValue('0.849')
    await expect(screen.getByLabelText('Front')).toHaveValue('1.262')
    const lock = screen.getByRole('button', { name: 'Keep both sides equal' })
    await expect(lock).toHaveAttribute('aria-pressed', 'true')
    await expect(screen.getByLabelText('Right side')).toHaveAttribute('readonly')
  },
}

export const UnlockedAndEqual: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const lock = screen.getByRole('button', { name: 'Keep both sides equal' })
    await userEvent.click(lock)
    await expect(lock).toHaveAttribute('aria-pressed', 'false')
    await expect(screen.getByLabelText('Left side')).toHaveValue('0.849')
    await expect(screen.getByLabelText('Right side')).toHaveValue('0.849')
    await expect(screen.getByLabelText('Right side')).not.toHaveAttribute('readonly')
  },
}

export const UnlockedAndUnequal: Story = {
  args: { bay: { ...southBay(), endSideAngle: 60 } },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const lock = screen.getByRole('button', { name: 'Keep both sides equal' })
    await expect(lock).toHaveAttribute('aria-pressed', 'false')
    await expect(screen.getByLabelText('Left side')).toHaveValue('0.693')
    await expect(screen.getByLabelText('Right side')).toHaveValue('0.849')
  },
}

export const BoxBay: Story = {
  args: { bay: sampleBoxBay({ side: 'negative' }) },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByLabelText('Front')).toHaveValue('1.95')
    await expect(screen.getByLabelText('Left side')).toHaveValue('0.45')
    await expect(screen.getByLabelText('Right side')).toHaveValue('0.45')
    await expect(screen.getByLabelText('Right side')).toHaveAttribute('readonly')
    const lock = screen.getByRole('button', { name: 'Keep both sides equal' })
    await expect(lock).toHaveAttribute('aria-pressed', 'true')
    await expect(screen.queryByLabelText('Left side angle')).toBeNull()
  },
}
