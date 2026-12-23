import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn, within, expect } from 'storybook/test'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { inEditorSession } from '../editor-session-decorator-test-support'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { PorchRailingGroup } from './porch-railing-group'

const meta: Meta<typeof PorchRailingGroup> = {
  title: 'Editor/Elements/PorchRailingGroup',
  component: PorchRailingGroup,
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

type Story = StoryObj<typeof PorchRailingGroup>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('checkbox', { name: 'Railing' })).toBeChecked()
    await expect(screen.getByLabelText('Railing height')).toBeVisible()
  },
}
