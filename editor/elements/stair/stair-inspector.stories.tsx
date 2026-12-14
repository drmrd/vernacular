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
  createStair,
  STAIR_KIND_ID,
} from '../../../core'
import { createEditorSession } from '../../../session/testing'
import { singleSelectedElement } from '../selected-element'
import { StairInspector } from './stair-inspector'

const STAIR = createStair({
  id: 's1',
  position: { x: 2000, y: 1500 },
  rotation: Math.PI / 2,
  connection: { fromFloorId: 'ground', toFloorId: 'upper' },
})
const STAIR_REF = { kind: STAIR_KIND_ID, id: STAIR.id }

const project = createEmptyProject({
  name: 'Sample plan',
  units: 'imperial',
  period: 'modern',
  appVersion: '0.0.0',
})
project.stairs = [STAIR]
const session = createEditorSession(project)
const graph = session.getSceneGraph()
const selected = singleSelectedElement([STAIR_REF], graph, BUILTIN_ELEMENT_KINDS)

const meta: Meta<typeof StairInspector> = {
  title: 'Editor/Elements/StairInspector',
  component: StairInspector,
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

type Story = StoryObj<typeof StairInspector>

export const Default: Story = {
  args: {
    element: STAIR_REF,
    nodes: selected?.nodes ?? [],
    project,
    graph,
    activeFloorId: null,
    dispatch: fn(),
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByLabelText('Angle (deg)')).toHaveValue('90')
  },
}
