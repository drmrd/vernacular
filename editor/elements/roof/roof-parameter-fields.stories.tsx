import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn, within, expect } from 'storybook/test'
import { SAMPLE_PLATE_HEIGHT_MM, sampleRoof } from '../../../core/roof/roof-samples-test-support'
import { inEditorSession } from '../editor-session-decorator-test-support'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { RoofParameterFields } from './roof-parameter-fields'

const meta: Meta<typeof RoofParameterFields> = {
  title: 'Editor/Elements/RoofParameterFields',
  component: RoofParameterFields,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth, inEditorSession],
  args: {
    roof: sampleRoof(),
    units: 'imperial',
    plateHeight: SAMPLE_PLATE_HEIGHT_MM,
    plateBelowWalls: false,
    onChange: fn(),
    onUseWallHeight: fn(),
  },
}

export default meta

type Story = StoryObj<typeof RoofParameterFields>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByLabelText('Pitch')).toBeVisible()
    await expect(screen.getByLabelText('Overhang')).toBeVisible()
    await expect(screen.getByLabelText('Rake overhang')).toBeVisible()
    await expect(screen.getByLabelText('Plate height')).toBeVisible()
  },
}

export const Metric: Story = {
  args: { units: 'metric' },
}
