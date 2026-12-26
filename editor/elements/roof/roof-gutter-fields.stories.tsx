import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn, within, expect } from 'storybook/test'
import type { Roof } from '../../../core'
import {
  gutteredHipRoof,
  hipRoofWithGutters,
  HOUSE_GUTTER,
} from '../../../core/roof/roof-gutter-samples-test-support'
import { inEditorSession } from '../editor-session-decorator-test-support'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { gutteredEaves } from './guttered-eaves'
import { SharedGutterFields } from './roof-gutter-fields'

const SMALL_GUTTER = { ...HOUSE_GUTTER, width: 150, depth: 100 }

function eavesOf(roof: Roof) {
  return { eaves: gutteredEaves(roof.outline) }
}

const meta: Meta<typeof SharedGutterFields> = {
  title: 'Editor/Elements/SharedGutterFields',
  component: SharedGutterFields,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth, inEditorSession],
  args: { ownerId: 'story-roof', units: 'metric', onChange: fn() },
}

export default meta

type Story = StoryObj<typeof SharedGutterFields>

export const SameGutterOnEveryEave: Story = {
  args: eavesOf(gutteredHipRoof()),
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByLabelText('Gutter width')).toHaveValue('0.2')
    await expect(screen.getByLabelText('Gutter depth')).toHaveValue('0.125')
    await expect(screen.getByLabelText('Liner')).toHaveDisplayValue('Terne (tin)')
  },
}

export const GuttersThatDifferBySide: Story = {
  args: eavesOf(hipRoofWithGutters({ south: HOUSE_GUTTER, east: SMALL_GUTTER })),
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByText(/^The gutters differ by side\./)).toBeVisible()
    await expect(screen.queryByLabelText('Gutter width')).toBeNull()
  },
}
