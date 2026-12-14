import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, fn } from 'storybook/test'
import {
  EditorSessionProvider,
  SurfaceSelectionProvider,
  createSurfaceSelectionStore,
} from '../../../bridge'
import {
  BUILTIN_ELEMENT_KINDS,
  createDimension,
  createEmptyProject,
  createFloor,
  DIMENSION_KIND_ID,
} from '../../../core'
import { createEditorSession } from '../../../session/testing'
import { singleSelectedElement } from '../selected-element'
import { DimensionInspector } from './dimension-inspector'

const FLOOR_ID = 'ground'
const DIMENSION = createDimension({
  id: 'front-wall-length',
  start: { x: 0, y: 0 },
  end: { x: 4000, y: 0 },
})
const DIMENSION_REF = { kind: DIMENSION_KIND_ID, id: DIMENSION.id }

const project = createEmptyProject({
  name: 'Sample plan',
  units: 'imperial',
  period: 'modern',
  appVersion: '0.0.0',
})
const ground = createFloor('Ground', { id: FLOOR_ID })
ground.dimensions = [DIMENSION]
project.floors = [ground]
const session = createEditorSession(project)
const graph = session.getSceneGraph()
const selected = singleSelectedElement([DIMENSION_REF], graph, BUILTIN_ELEMENT_KINDS)

const meta: Meta<typeof DimensionInspector> = {
  title: 'Editor/Elements/DimensionInspector',
  component: DimensionInspector,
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

type Story = StoryObj<typeof DimensionInspector>

export const Default: Story = {
  args: {
    element: DIMENSION_REF,
    nodes: selected?.nodes ?? [],
    project,
    graph,
    activeFloorId: FLOOR_ID,
    dispatch: fn(),
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByText(/Length/)).toBeInTheDocument()
    await expect(screen.getByRole('button', { name: 'Remove' })).toBeInTheDocument()
  },
}
