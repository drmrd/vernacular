import { useEffect, useMemo, type ReactNode } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect } from 'storybook/test'
import {
  EditorSessionProvider,
  SelectionProvider,
  ActiveFloorProvider,
  SurfaceSelectionProvider,
  createSelectionStore,
  createActiveFloorStore,
  createSurfaceSelectionStore,
} from '../../bridge'
import { createEditorSession } from '../../session/testing'
import {
  createEmptyProject,
  createFloor,
  createWall,
  parseElementKey,
  type Floor,
  type UnitSystem,
  type Wall,
} from '../../core'
import {
  atInspectorPanelWidth,
  expectPanelNotToScrollSideways,
} from '../elements/inspector-panel-width-story-support'
import { Inspector } from './inspector'

const meta: Meta<typeof Inspector> = {
  title: 'Editor/Inspector',
  component: Inspector,
  tags: ['autodocs'],
  decorators: [
    (story) => (
      <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
        {story()}
      </SurfaceSelectionProvider>
    ),
  ],
}

export default meta

type Story = StoryObj<typeof Inspector>

const FLOOR_ID = 'ground'

interface InspectorHarnessProps {
  walls?: Wall[]
  selectId?: string
  /** Replaces the one floor that holds the walls. */
  floors?: Floor[]
  activeFloorId?: string
  units?: UnitSystem
  children?: ReactNode
}

// Mirrors inspector.test.tsx renderInspector: a project of one floor unless told, fed
// through the editor-session, selection, and active-floor providers. An optional
// id is selected on mount so a content-bearing story renders (the visual gate
// cannot snapshot an empty root, and a selection drives the wall inspector).
function InspectorHarness({
  walls = [],
  selectId,
  floors,
  activeFloorId = FLOOR_ID,
  units = 'imperial',
}: InspectorHarnessProps) {
  const session = useMemo(() => {
    const project = createEmptyProject({
      name: 'Sample plan',
      units,
      period: 'modern',
      appVersion: '0.0.0',
    })
    project.floors = floors ?? [createFloor('Ground', { id: FLOOR_ID, walls })]
    return createEditorSession(project)
  }, [walls, floors, units])
  const selection = useMemo(() => createSelectionStore(), [])
  const activeFloor = useMemo(() => createActiveFloorStore(activeFloorId), [activeFloorId])

  useEffect(() => {
    if (selectId !== undefined) {
      const element = parseElementKey(selectId)
      if (element !== null) selection.select(element)
    }
  }, [selection, selectId])

  return (
    <EditorSessionProvider session={session}>
      <SelectionProvider store={selection}>
        <ActiveFloorProvider store={activeFloor}>
          <Inspector />
        </ActiveFloorProvider>
      </SelectionProvider>
    </EditorSessionProvider>
  )
}

export const NothingSelected: Story = {
  render: () => <InspectorHarness />,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByText(/properties/i)).toBeInTheDocument()
    await expect(screen.getByText('Draw your first wall to get started')).toBeInTheDocument()
  },
}

const SELECTED_WALL = createWall({ x: 0, y: 0 }, { x: 1000, y: 0 })

export const WallSelected: Story = {
  render: () => <InspectorHarness walls={[SELECTED_WALL]} selectId={`wall:${SELECTED_WALL.id}`} />,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(await screen.findByText('1 selected')).toBeInTheDocument()
    const title = await screen.findByRole('heading', { level: 3 })
    await expect(title).toHaveTextContent(/wall/i)
    await expect(await screen.findByText('Transform')).toBeInTheDocument()
  },
}

const UPPER_FLOOR_ID = 'upper'

const TWO_FLOORS = [
  createFloor('Ground', { id: FLOOR_ID, elevation: 0, defaultCeilingHeight: 2400 }),
  createFloor('Upper', { id: UPPER_FLOOR_ID, elevation: 2700, defaultCeilingHeight: 2200 }),
]

export const FloorHeights: Story = {
  decorators: [atInspectorPanelWidth],
  render: () => <InspectorHarness floors={TWO_FLOORS} units="metric" />,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const group = within(await screen.findByRole('group', { name: 'Floor heights' }))
    await expect(group.getByRole('textbox', { name: 'Ceiling height' })).toHaveValue('2.4')
    await expect(group.getByRole('textbox', { name: 'Floor structure above' })).toHaveValue('0.3')
    await expectPanelNotToScrollSideways(canvasElement)
  },
}

export const TopFloorHeights: Story = {
  decorators: [atInspectorPanelWidth],
  render: () => <InspectorHarness floors={TWO_FLOORS} activeFloorId={UPPER_FLOOR_ID} />,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const group = within(await screen.findByRole('group', { name: 'Floor heights' }))
    await expect(group.getByRole('textbox', { name: 'Ceiling height' })).toBeVisible()
    await expect(group.queryByRole('textbox', { name: 'Floor structure above' })).toBeNull()
    await expectPanelNotToScrollSideways(canvasElement)
  },
}
