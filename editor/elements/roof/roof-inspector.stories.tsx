import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect } from 'storybook/test'
import { ROOF_KIND_ID, createEmptyProject, createFloor, type Roof } from '../../../core'
import { sampleRoof } from '../../../core/roof/roof-samples-test-support'
import { createEditorSession } from '../../../session/testing'
import { inspectorStoryScene } from '../element-inspector-story-support'
import { RoofInspector } from './roof-inspector'

function sceneOf(roof: Roof) {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [{ ...createFloor('Ground', { id: 'ground' }), roofs: [roof] }]
  return inspectorStoryScene(
    createEditorSession(project),
    { kind: ROOF_KIND_ID, id: roof.id },
    null,
  )
}

const HIP = sceneOf(sampleRoof())
const GABLE = sceneOf(sampleRoof({ east: 'gable', west: 'gable' }))

const meta: Meta<typeof RoofInspector> = {
  title: 'Editor/Elements/RoofInspector',
  component: RoofInspector,
  tags: ['autodocs'],
}

export default meta

type Story = StoryObj<typeof RoofInspector>

export const Hip: Story = {
  decorators: HIP.decorators,
  args: HIP.args,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('button', { name: 'Hip' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  },
}

export const Gable: Story = {
  decorators: GABLE.decorators,
  args: GABLE.args,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('button', { name: 'Gable' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  },
}
