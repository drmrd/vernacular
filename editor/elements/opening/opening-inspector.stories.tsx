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
  createOpening,
  createWall,
  OPENING_KIND_ID,
} from '../../../core'
import { createEditorSession } from '../../../session/testing'
import { singleSelectedElement } from '../selected-element'
import { OpeningInspector } from './opening-inspector'

const FLOOR_ID = 'ground'
const WALL = createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }, { id: 'wall-a' })
const DOOR = createOpening({
  id: 'front-door',
  type: 'single-swing-door',
  hostWallId: WALL.id,
  position: 2000,
})
const OPENING_REF = { kind: OPENING_KIND_ID, id: DOOR.id }

const project = createEmptyProject({
  name: 'Sample plan',
  units: 'imperial',
  period: 'modern',
  appVersion: '0.0.0',
})
const ground = createFloor('Ground', { id: FLOOR_ID, walls: [WALL] })
ground.openings = [DOOR]
project.floors = [ground]
const session = createEditorSession(project)
const graph = session.getSceneGraph()
const selected = singleSelectedElement([OPENING_REF], graph, BUILTIN_ELEMENT_KINDS)

const meta: Meta<typeof OpeningInspector> = {
  title: 'Editor/Elements/OpeningInspector',
  component: OpeningInspector,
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

type Story = StoryObj<typeof OpeningInspector>

export const Default: Story = {
  args: {
    element: OPENING_REF,
    nodes: selected?.nodes ?? [],
    project,
    graph,
    activeFloorId: FLOOR_ID,
    dispatch: fn(),
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByLabelText('Width')).toBeInTheDocument()
    await expect(screen.getByLabelText('Opening type')).toBeInTheDocument()
  },
}
