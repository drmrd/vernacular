import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect } from 'storybook/test'
import { ROOF_KIND_ID, createEmptyProject, createFloor, type Roof } from '../../../core'
import { sampleRoof } from '../../../core/roof/roof-samples-test-support'
import {
  MANSARD_UPPER_PITCH,
  mansardDeckRoof,
  mansardRoof,
} from '../../../core/roof/two-plane-roof-samples-test-support'
import { formatPitch } from '../pitch-entry'
import { createEditorSession } from '../../../session/testing'
import { inspectorStoryScene } from '../element-inspector-story-support'
import {
  atInspectorPanelWidth,
  expectButtonsInsidePanel,
} from '../inspector-panel-width-story-support'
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
const LOW_PLATE_HEIGHT_MM = 1800
const LOW_PLATE = sceneOf(sampleRoof({}, { plateHeight: LOW_PLATE_HEIGHT_MM }))
const MANSARD = sceneOf(mansardRoof())
const MANSARD_WITH_DECK = sceneOf(mansardDeckRoof())

const meta: Meta<typeof RoofInspector> = {
  title: 'Editor/Elements/RoofInspector',
  component: RoofInspector,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth],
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

export const PlateBelowTheWallHeight: Story = {
  decorators: LOW_PLATE.decorators,
  args: LOW_PLATE.args,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const statuses = screen.getAllByRole('status').map((status) => status.textContent)
    await expect(statuses).toContain(
      'The plate height is below the wall height, so the roof cuts the walls off below their full height.',
    )
  },
}

export const Mansard: Story = {
  decorators: MANSARD.decorators,
  args: MANSARD.args,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('button', { name: 'Mansard' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(screen.getByLabelText('Break height')).toBeVisible()
    await expect(screen.getByLabelText('Upper pitch')).toHaveValue(
      formatPitch(MANSARD_UPPER_PITCH, 'imperial'),
    )
    await expectButtonsInsidePanel(canvasElement, 'Form')
    await expectButtonsInsidePanel(canvasElement, 'Applies to')
  },
}

export const MansardWithDeck: Story = {
  decorators: MANSARD_WITH_DECK.decorators,
  args: MANSARD_WITH_DECK.args,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('button', { name: 'Mansard' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(screen.getByLabelText('Break height')).toBeVisible()
    await expect(screen.getByLabelText('Upper pitch')).toHaveValue('0')
    await expectButtonsInsidePanel(canvasElement, 'Form')
    await expectButtonsInsidePanel(canvasElement, 'Applies to')
  },
}
