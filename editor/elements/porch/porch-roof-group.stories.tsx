import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn, within, expect } from 'storybook/test'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { inEditorSession } from '../editor-session-decorator-test-support'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { PorchRoofGroup } from './porch-roof-group'

const meta: Meta<typeof PorchRoofGroup> = {
  title: 'Editor/Elements/PorchRoofGroup',
  component: PorchRoofGroup,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth, inEditorSession],
  args: {
    porch: samplePorch(),
    units: 'imperial',
    onCommit: fn(),
    onPress: fn(),
    period: 'victorian',
    onPressForm: fn(),
    onPressOutline: fn(),
    onChangeGutters: fn(),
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

const MANSARD_BREAK_HEIGHT_MM = 600
const MANSARD_UPPER_PITCH = 0.25

// Break height and Upper pitch come between Pitch and Overhang when the roof has a profile.
export const MansardRoof: Story = {
  args: {
    porch: samplePorch({
      roof: {
        pitch: 3,
        overhang: 60,
        profile: { breaks: [{ height: MANSARD_BREAK_HEIGHT_MM, pitchAbove: MANSARD_UPPER_PITCH }] },
      },
    }),
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const labels = ['Pitch', 'Break height', 'Upper pitch', 'Overhang']
    const fields = labels.map((label) => screen.getByLabelText(label))
    await Promise.all(fields.map((field) => expect(field).toBeVisible()))
    fields.slice(1).forEach((field, index) => {
      const earlier = fields[index] as HTMLElement
      expect(earlier.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })
    await expect(screen.getByRole('button', { name: 'Mansard' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  },
}
