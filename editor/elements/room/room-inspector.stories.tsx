import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, fn } from 'storybook/test'
import {
  EditorSessionProvider,
  SurfaceSelectionProvider,
  createSurfaceSelectionStore,
} from '../../../bridge'
import {
  BUILTIN_ELEMENT_KINDS,
  createEmptyProject,
  createFloor,
  createWall,
  ROOM_RECORD_ID_PREFIX,
} from '../../../core'
import { elementRefOf } from '../../../core/elements/element-ref-test-support'
import { createEditorSession } from '../../../session/testing'
import '../../shell/inspector.css'
import { singleSelectedElement } from '../selected-element'
import { RoomInspector } from './room-inspector'

const FLOOR_ID = 'ground'
const SIDE_MM = 3000
const WALLS = [
  createWall({ x: 0, y: 0 }, { x: SIDE_MM, y: 0 }),
  createWall({ x: SIDE_MM, y: 0 }, { x: SIDE_MM, y: SIDE_MM }),
  createWall({ x: SIDE_MM, y: SIDE_MM }, { x: 0, y: SIDE_MM }),
  createWall({ x: 0, y: SIDE_MM }, { x: 0, y: 0 }),
]
const RECORD_ID = 'parlor'
const ROOM_REF = elementRefOf(ROOM_RECORD_ID_PREFIX + RECORD_ID)

const project = createEmptyProject({
  name: 'Sample plan',
  units: 'imperial',
  period: 'modern',
  appVersion: '0.0.0',
})
project.floors = [createFloor('Ground', { id: FLOOR_ID, walls: WALLS })]
project.roomRecords = [
  {
    id: RECORD_ID,
    floorId: FLOOR_ID,
    boundary: WALLS.map((wall) => ({ wallId: wall.id })),
    name: 'Parlor',
    periodOverride: 'victorian',
    styleOverride: { styleId: 'craftsman' },
  },
]
const session = createEditorSession(project)
const graph = session.getSceneGraph()
const selected = singleSelectedElement([ROOM_REF], graph, BUILTIN_ELEMENT_KINDS)

const meta: Meta<typeof RoomInspector> = {
  title: 'Editor/Elements/RoomInspector',
  component: RoomInspector,
  tags: ['autodocs'],
  decorators: [
    (story) => (
      <EditorSessionProvider session={session}>
        <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
          {story()}
        </SurfaceSelectionProvider>
      </EditorSessionProvider>
    ),
  ],
}

export default meta

type Story = StoryObj<typeof RoomInspector>

export const Default: Story = {
  args: {
    element: ROOM_REF,
    nodes: selected?.nodes ?? [],
    project: session.getProject(),
    graph,
    activeFloorId: FLOOR_ID,
    dispatch: fn(),
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByLabelText('Name')).toHaveValue('Parlor')
    await expect(screen.getByText('Character and period')).toBeInTheDocument()
    await expect(screen.getByText('Finish (all rooms on this floor)')).toBeInTheDocument()
  },
}
