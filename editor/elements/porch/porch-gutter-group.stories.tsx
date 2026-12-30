import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn, within, expect } from 'storybook/test'
import { DEFAULT_PORCH_ROOF } from '../../../core'
import {
  PORCH_GUTTER,
  withPorchGutters,
} from '../../../core/porch/porch-gutter-samples-test-support'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { inEditorSession } from '../editor-session-decorator-test-support'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { PorchGutterGroup } from './porch-gutter-group'

const ON_ALL_EAVES = { south: PORCH_GUTTER, east: PORCH_GUTTER, west: PORCH_GUTTER }
const NARROW_OVERHANG_MM = PORCH_GUTTER.width / 2

function allEavesCheckbox(canvasElement: HTMLElement): HTMLElement {
  return within(canvasElement).getByRole('checkbox', { name: 'Box gutters on all eaves' })
}

const meta: Meta<typeof PorchGutterGroup> = {
  title: 'Editor/Elements/PorchGutterGroup',
  component: PorchGutterGroup,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth, inEditorSession],
  args: { units: 'metric', period: 'victorian', onChange: fn() },
}

export default meta

type Story = StoryObj<typeof PorchGutterGroup>

export const NoGutters: Story = {
  args: { porch: samplePorch() },
  play: async ({ canvasElement }) => {
    await expect(allEavesCheckbox(canvasElement)).not.toBeChecked()
    await expect(allEavesCheckbox(canvasElement)).not.toBePartiallyChecked()
  },
}

export const GuttersOnAllEaves: Story = {
  args: { porch: withPorchGutters(samplePorch(), ON_ALL_EAVES) },
  play: async ({ canvasElement }) => {
    await expect(allEavesCheckbox(canvasElement)).toBeChecked()
  },
}

export const GutterOnOneSide: Story = {
  args: { porch: withPorchGutters(samplePorch(), { south: PORCH_GUTTER }) },
  play: async ({ canvasElement }) => {
    await expect(allEavesCheckbox(canvasElement)).toBePartiallyChecked()
  },
}

export const GuttersNarrowedByTheOverhang: Story = {
  args: {
    porch: withPorchGutters(
      samplePorch({ roof: { ...DEFAULT_PORCH_ROOF, overhang: NARROW_OVERHANG_MM } }),
      ON_ALL_EAVES,
    ),
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent(
      'The overhang is narrower than the gutter, so the gutter is narrowed to the overhang.',
    )
  },
}
