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
  WALL_KIND_ID,
} from '../../../core'
import { createEditorSession } from '../../../session/testing'
import { singleSelectedElement } from '../selected-element'
import { WallInspector } from './wall-inspector'

const FLOOR_ID = 'ground'
const WALL = createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }, { id: 'wall-a' })
const WALL_REF = { kind: WALL_KIND_ID, id: WALL.id }

const project = createEmptyProject({
  name: 'Sample plan',
  units: 'imperial',
  period: 'modern',
  appVersion: '0.0.0',
})
project.floors = [createFloor('Ground', { id: FLOOR_ID, walls: [WALL] })]
const session = createEditorSession(project)
const graph = session.getSceneGraph()
const selected = singleSelectedElement([WALL_REF], graph, BUILTIN_ELEMENT_KINDS)

const meta: Meta<typeof WallInspector> = {
  title: 'Editor/Elements/WallInspector',
  component: WallInspector,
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

type Story = StoryObj<typeof WallInspector>

export const Default: Story = {
  args: {
    element: WALL_REF,
    nodes: selected?.nodes ?? [],
    project,
    graph,
    activeFloorId: FLOOR_ID,
    dispatch: fn(),
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByLabelText('Thickness')).toBeInTheDocument()
    await expect(screen.getByText('Finish')).toBeInTheDocument()
    await expect(screen.getByRole('button', { name: 'Outside A' })).toBeInTheDocument()
    await expect(screen.getByRole('button', { name: 'Outside B' })).toBeInTheDocument()
  },
}
