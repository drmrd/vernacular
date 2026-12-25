import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn, within, expect } from 'storybook/test'
import {
  porchWithFlightsOnTwoSides,
  porchWithNoRoomForAFlight,
  samplePorch,
} from '../../../core/porch/porch-samples-test-support'
import { inEditorSession } from '../editor-session-decorator-test-support'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { PorchStepsList } from './porch-steps-list'

const meta: Meta<typeof PorchStepsList> = {
  title: 'Editor/Elements/PorchStepsList',
  component: PorchStepsList,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth, inEditorSession],
  args: {
    porch: samplePorch(),
    units: 'imperial',
    northBearing: undefined,
    canAdd: true,
    onCommitSteps: fn(),
    onRemove: fn(),
    onPressSteps: fn(),
  },
}

export default meta

type Story = StoryObj<typeof PorchStepsList>

export const TwoFlights: Story = {
  args: { porch: porchWithFlightsOnTwoSides() },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('group', { name: 'South steps' })).toBeVisible()
    await expect(screen.getByRole('group', { name: 'East steps' })).toBeVisible()
    await expect(screen.getByRole('button', { name: 'Add steps' })).toBeVisible()
    await expect(screen.queryByRole('status')).not.toBeInTheDocument()
  },
}

export const MasonryFlight: Story = {
  args: {
    porch: samplePorch({
      steps: samplePorch().steps.map((flight) => ({ ...flight, material: 'masonry' })),
    }),
  },
  play: async ({ canvasElement }) => {
    const south = within(within(canvasElement).getByRole('group', { name: 'South steps' }))
    await expect(south.getByRole('combobox', { name: 'Material' })).toHaveDisplayValue('Masonry')
  },
}

export const EverySideTaken: Story = {
  args: { porch: porchWithNoRoomForAFlight(), canAdd: false },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('button', { name: 'Add steps' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    await expect(screen.getByText('No open edge has room for steps')).toBeInTheDocument()
  },
}
