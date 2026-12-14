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
  createFurnitureInstance,
  FURNITURE_KIND_ID,
} from '../../../core'
import { createEditorSession } from '../../../session/testing'
import { singleSelectedElement } from '../selected-element'
import { FurnitureInspector } from './furniture-inspector'

const FLOOR_ID = 'ground'
const FOOTPRINT = { width: 600, depth: 400 }
const HEIGHT_MM = 750
const PIECE = createFurnitureInstance({
  id: 'reading-chair',
  assetRef: { scope: 'user', contentHash: 'h' },
  position: { x: 1000, y: 1000 },
  footprint: FOOTPRINT,
  height: HEIGHT_MM,
  name: 'Reading chair',
})
const PIECE_REF = { kind: FURNITURE_KIND_ID, id: PIECE.id }

const project = createEmptyProject({
  name: 'Sample plan',
  units: 'imperial',
  period: 'modern',
  appVersion: '0.0.0',
})
const ground = createFloor('Ground', { id: FLOOR_ID })
ground.furniture = [PIECE]
project.floors = [ground]
const session = createEditorSession(project)
const graph = session.getSceneGraph()
const selected = singleSelectedElement([PIECE_REF], graph, BUILTIN_ELEMENT_KINDS)

const meta: Meta<typeof FurnitureInspector> = {
  title: 'Editor/Elements/FurnitureInspector',
  component: FurnitureInspector,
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

type Story = StoryObj<typeof FurnitureInspector>

export const Default: Story = {
  args: {
    element: PIECE_REF,
    nodes: selected?.nodes ?? [],
    project,
    graph,
    activeFloorId: FLOOR_ID,
    dispatch: fn(),
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByLabelText('Name')).toHaveValue('Reading chair')
    await expect(screen.getByRole('group', { name: 'Fit' })).toBeInTheDocument()
  },
}
