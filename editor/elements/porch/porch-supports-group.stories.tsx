import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn, within, expect } from 'storybook/test'
import { DEFAULT_PORCH_SUPPORTS } from '../../../core'
import { porchWithoutSupports, samplePorch } from '../../../core/porch/porch-samples-test-support'
import { inEditorSession } from '../editor-session-decorator-test-support'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { PorchSupportsGroup } from './porch-supports-group'

const PIER_HEIGHT_MM = 600

const meta: Meta<typeof PorchSupportsGroup> = {
  title: 'Editor/Elements/PorchSupportsGroup',
  component: PorchSupportsGroup,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth, inEditorSession],
  args: {
    porch: samplePorch(),
    units: 'imperial',
    onCommit: fn(),
    onPress: fn(),
  },
}

export default meta

type Story = StoryObj<typeof PorchSupportsGroup>

export const Off: Story = {
  args: { porch: porchWithoutSupports() },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('checkbox', { name: 'Supports' })).not.toBeChecked()
    await expect(screen.queryByLabelText('Column width')).not.toBeInTheDocument()
  },
}

export const OnPiers: Story = {
  args: {
    porch: samplePorch({
      supports: { ...DEFAULT_PORCH_SUPPORTS, shape: 'round', pierHeight: PIER_HEIGHT_MM },
    }),
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('checkbox', { name: 'Supports' })).toBeChecked()
    await expect(screen.getByRole('button', { name: 'Round' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(screen.getByLabelText('Pier height')).toBeVisible()
    await expect(screen.getByLabelText('Pier width')).toBeVisible()
  },
}
