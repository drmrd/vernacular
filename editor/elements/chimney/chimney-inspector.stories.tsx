import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect } from 'storybook/test'
import {
  CHIMNEY_KIND_ID,
  createChimney,
  createEmptyProject,
  createFloor,
  type Chimney,
} from '../../../core'
import { sampleRoof } from '../../../core/roof/roof-samples-test-support'
import { createEditorSession } from '../../../session/testing'
import { inspectorStoryScene } from '../element-inspector-story-support'
import { ChimneyInspector } from './chimney-inspector'

function sceneOf(chimney: Chimney, roofed = true) {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0',
  })
  const ground = createFloor('Ground', { id: 'ground' })
  project.floors = [
    roofed ? { ...ground, roofs: [sampleRoof()] } : ground,
    createFloor('Upper', { id: 'upper' }),
  ]
  project.chimneys = [chimney]
  return inspectorStoryScene(
    createEditorSession(project),
    { kind: CHIMNEY_KIND_ID, id: chimney.id },
    null,
  )
}

const AXIS_ALIGNED = sceneOf(
  createChimney({ id: 'c1', position: { x: 2000, y: 1500 }, baseFloorId: 'ground' }),
)
const ROTATED = sceneOf(
  createChimney({
    id: 'c2',
    position: { x: 2000, y: 1500 },
    rotation: Math.PI / 2,
    baseFloorId: 'ground',
  }),
)
const UPPER_FLOOR_BASE = sceneOf(
  createChimney({ id: 'c3', position: { x: 2000, y: 1500 }, baseFloorId: 'upper' }),
)
const NO_ROOF_OVER = sceneOf(
  createChimney({ id: 'c4', position: { x: 2000, y: 1500 }, baseFloorId: 'ground' }),
  false,
)

const meta: Meta<typeof ChimneyInspector> = {
  title: 'Editor/Elements/ChimneyInspector',
  component: ChimneyInspector,
  tags: ['autodocs'],
}

export default meta

type Story = StoryObj<typeof ChimneyInspector>

export const Default: Story = {
  decorators: AXIS_ALIGNED.decorators,
  args: AXIS_ALIGNED.args,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByLabelText('Angle (deg)')).toHaveValue('0')
  },
}

export const Rotated: Story = {
  decorators: ROTATED.decorators,
  args: ROTATED.args,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByLabelText('Angle (deg)')).toHaveValue('90')
  },
}

export const UpperFloorBase: Story = {
  decorators: UPPER_FLOOR_BASE.decorators,
  args: UPPER_FLOOR_BASE.args,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('combobox', { name: 'Base floor' })).toHaveValue('upper')
  },
}

export const NoRoofOverIt: Story = {
  decorators: NO_ROOF_OVER.decorators,
  args: NO_ROOF_OVER.args,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('status')).toHaveTextContent('A chimney with no roof over it')
  },
}
