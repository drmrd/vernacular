import { useMemo } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent } from 'storybook/test'
import { EditorSessionProvider } from '../../bridge'
import { createEditorSession } from '../../session/testing'
import { createEmptyProject, createFloor, type UnitSystem } from '../../core'
import {
  atInspectorContentWidth,
  expectPanelNotToScrollSideways,
} from '../elements/inspector-panel-width-story-support'
import { FloorHeightsSection } from './floor-heights-section'

const meta: Meta<typeof FloorHeightsSection> = {
  title: 'Editor/FloorHeightsSection',
  component: FloorHeightsSection,
  tags: ['autodocs'],
  decorators: [atInspectorContentWidth],
}

export default meta

type Story = StoryObj<typeof FloorHeightsSection>

const FLOOR_ID = 'ground'
const UPPER_FLOOR_ID = 'upper'

const TWO_FLOORS = [
  createFloor('Ground', { id: FLOOR_ID, elevation: 0, defaultCeilingHeight: 2400 }),
  createFloor('Upper', { id: UPPER_FLOOR_ID, elevation: 2700, defaultCeilingHeight: 2200 }),
]

interface SectionHarnessProps {
  floorId: string
  units: UnitSystem
}

function SectionHarness({ floorId, units }: SectionHarnessProps) {
  const session = useMemo(() => {
    const project = createEmptyProject({
      name: 'Sample plan',
      units,
      period: 'modern',
      appVersion: '0.0.0',
    })
    project.floors = TWO_FLOORS
    return createEditorSession(project)
  }, [units])
  const project = session.getProject()
  const floor = project.floors.find((candidate) => candidate.id === floorId)
  return (
    <EditorSessionProvider session={session}>
      {floor !== undefined && <FloorHeightsSection project={project} floor={floor} />}
    </EditorSessionProvider>
  )
}

export const FloorHeights: Story = {
  render: () => <SectionHarness floorId={FLOOR_ID} units="metric" />,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const group = within(await screen.findByRole('group', { name: 'Floor heights' }))
    await expect(group.getByRole('textbox', { name: 'Ceiling height' })).toHaveValue('2.4')
    await expect(group.getByRole('textbox', { name: 'Story height' })).toHaveValue('2.7')
    await expect(group.getByRole('textbox', { name: 'Floor structure above' })).toHaveValue('0.3')
    await expectPanelNotToScrollSideways(canvasElement)
  },
}

export const TopFloorHeights: Story = {
  render: () => <SectionHarness floorId={UPPER_FLOOR_ID} units="imperial" />,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const group = within(await screen.findByRole('group', { name: 'Floor heights' }))
    await expect(group.getByRole('textbox', { name: 'Ceiling height' })).toBeVisible()
    await expect(group.queryByRole('textbox', { name: 'Story height' })).toBeNull()
    await expect(group.queryByRole('textbox', { name: 'Floor structure above' })).toBeNull()
    await expectPanelNotToScrollSideways(canvasElement)
  },
}

// A sentence beside a unit picker makes this the tallest state of the section.
export const StoryHeightRefused: Story = {
  render: () => <SectionHarness floorId={FLOOR_ID} units="imperial" />,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const group = within(await screen.findByRole('group', { name: 'Floor heights' }))
    const story = group.getByRole('textbox', { name: 'Story height' })
    await userEvent.clear(story)
    await userEvent.type(story, '8{Enter}')
    await expect(group.getByRole('alert')).toHaveTextContent(
      'The ceiling of a story must leave room for the floor above. Lower the ceiling or make the story taller.',
    )
    await expect(story).toHaveAttribute('aria-invalid', 'true')
    await expectPanelNotToScrollSideways(canvasElement)
  },
}
