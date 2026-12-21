import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect } from 'storybook/test'
import {
  DEFAULT_PORCH_SUPPORTS,
  PORCH_KIND_ID,
  createEmptyProject,
  createFloor,
  type Porch,
} from '../../../core'
import { porchWithoutSupports, samplePorch } from '../../../core/porch/porch-samples-test-support'
import { createEditorSession } from '../../../session/testing'
import { inspectorStoryScene } from '../element-inspector-story-support'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { PorchInspector } from './porch-inspector'

const FLOOR_ID = 'ground'
const GRADE_WITH_RISERS_MM = -1200
const PIER_HEIGHT_MM = 600

function sceneOf(porch: Porch, gradeElevation?: number) {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [{ ...createFloor('Ground', { id: FLOOR_ID }), porches: [porch] }]
  if (gradeElevation !== undefined) project.site = { gradeElevation }
  return inspectorStoryScene(
    createEditorSession(project),
    { kind: PORCH_KIND_ID, id: porch.id },
    FLOOR_ID,
  )
}

const NO_SUPPORTS = sceneOf(porchWithoutSupports(), GRADE_WITH_RISERS_MM)
const SUPPORTS_ON_PIERS = sceneOf(
  samplePorch({ supports: { ...DEFAULT_PORCH_SUPPORTS, pierHeight: PIER_HEIGHT_MM } }),
  GRADE_WITH_RISERS_MM,
)
const NO_RISERS = sceneOf(samplePorch())

const meta: Meta<typeof PorchInspector> = {
  title: 'Editor/Elements/PorchInspector',
  component: PorchInspector,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth],
}

export default meta

type Story = StoryObj<typeof PorchInspector>

async function expectDeckFields(canvasElement: HTMLElement) {
  const screen = within(canvasElement)
  await expect(screen.getByLabelText('Deck drop')).toBeVisible()
  await expect(screen.getByLabelText('Plate height')).toBeVisible()
  await expect(screen.getByRole('group', { name: 'Wall tie' })).toBeVisible()
}

export const NoSupports: Story = {
  decorators: NO_SUPPORTS.decorators,
  args: NO_SUPPORTS.args,
  play: ({ canvasElement }) => expectDeckFields(canvasElement),
}

export const SupportsOnPiers: Story = {
  decorators: SUPPORTS_ON_PIERS.decorators,
  args: SUPPORTS_ON_PIERS.args,
  play: ({ canvasElement }) => expectDeckFields(canvasElement),
}

export const NoRisers: Story = {
  decorators: NO_RISERS.decorators,
  args: NO_RISERS.args,
  play: ({ canvasElement }) => expectDeckFields(canvasElement),
}

export const AddArmBesideAddSteps: Story = {
  decorators: NO_RISERS.decorators,
  args: NO_RISERS.args,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('button', { name: 'Add steps' })).toBeVisible()
    await expect(screen.getByRole('button', { name: 'Add arm' })).toBeVisible()
  },
}
