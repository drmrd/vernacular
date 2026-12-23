import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn, within, expect } from 'storybook/test'
import { createEmptyProject, createFloor, type Roof } from '../../../core'
import {
  gutteredHipRoof,
  hipRoofWithGutters,
  HOUSE_GUTTER,
} from '../../../core/roof/roof-gutter-samples-test-support'
import { inEditorSession } from '../editor-session-decorator-test-support'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { RoofGutterGroup } from './roof-gutter-group'

const FLOOR_ID = 'ground'

function projectWithRoof(roof: Roof) {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  return { ...project, floors: [{ ...createFloor('Ground', { id: FLOOR_ID }), roofs: [roof] }] }
}

function roofArgs(roof: Roof) {
  return { roof, project: projectWithRoof(roof) }
}

const WITHOUT_GUTTERS = roofArgs(hipRoofWithGutters({}))
const ON_ALL_EAVES = roofArgs(gutteredHipRoof())
const ON_ONE_EAVE = roofArgs(hipRoofWithGutters({ south: HOUSE_GUTTER }))
const NARROWED = roofArgs(gutteredHipRoof({ overhang: HOUSE_GUTTER.width / 2 }))
const NO_OVERHANG = roofArgs(gutteredHipRoof({ overhang: 0 }))

function allEavesCheckbox(canvasElement: HTMLElement): HTMLElement {
  return within(canvasElement).getByRole('checkbox', { name: 'Box gutters on all eaves' })
}

const meta: Meta<typeof RoofGutterGroup> = {
  title: 'Editor/Elements/RoofGutterGroup',
  component: RoofGutterGroup,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth, inEditorSession],
  args: { floorId: FLOOR_ID, dispatch: fn() },
}

export default meta

type Story = StoryObj<typeof RoofGutterGroup>

export const NoGutters: Story = {
  args: WITHOUT_GUTTERS,
  play: async ({ canvasElement }) => {
    await expect(allEavesCheckbox(canvasElement)).not.toBeChecked()
    await expect(allEavesCheckbox(canvasElement)).not.toBePartiallyChecked()
  },
}

export const GuttersOnAllEaves: Story = {
  args: ON_ALL_EAVES,
  play: async ({ canvasElement }) => {
    await expect(allEavesCheckbox(canvasElement)).toBeChecked()
  },
}

export const GutterOnOneEave: Story = {
  args: ON_ONE_EAVE,
  play: async ({ canvasElement }) => {
    await expect(allEavesCheckbox(canvasElement)).toBePartiallyChecked()
  },
}

export const GuttersNarrowedByTheOverhang: Story = {
  args: NARROWED,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent(
      'The overhang is narrower than the gutter, so the gutter is narrowed to the overhang.',
    )
  },
}

export const GuttersOnEavesWithNoOverhang: Story = {
  args: NO_OVERHANG,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent(
      'The eaves have no overhang, so the roof shows no gutter.',
    )
  },
}
