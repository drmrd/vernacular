import type { Decorator, Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, fn } from 'storybook/test'
import {
  EditorSessionProvider,
  SurfaceSelectionProvider,
  createSurfaceSelectionStore,
  type EditorSession,
} from '../../../bridge'
import {
  BUILTIN_ELEMENT_KINDS,
  CHIMNEY_KIND_ID,
  createChimney,
  createEmptyProject,
  createFloor,
  type Chimney,
} from '../../../core'
import { createEditorSession } from '../../../session/testing'
import { singleSelectedElement } from '../selected-element'
import { ChimneyInspector } from './chimney-inspector'

function sceneOf(chimney: Chimney) {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: 'ground' })]
  project.chimneys = [chimney]
  const session = createEditorSession(project)
  const graph = session.getSceneGraph()
  const element = { kind: CHIMNEY_KIND_ID, id: chimney.id }
  const selected = singleSelectedElement([element], graph, BUILTIN_ELEMENT_KINDS)
  return {
    session,
    args: {
      element,
      nodes: selected?.nodes ?? [],
      project,
      graph,
      activeFloorId: null,
      dispatch: fn(),
    },
  }
}

function withSession(session: EditorSession): Decorator {
  return (story) => (
    <EditorSessionProvider session={session}>
      <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
        {story()}
      </SurfaceSelectionProvider>
    </EditorSessionProvider>
  )
}

const AXIS_ALIGNED = sceneOf(
  createChimney({ id: 'c1', position: { x: 2000, y: 1500 }, baseFloorId: 'ground' }),
)
const ROTATED = sceneOf(
  createChimney({
    id: 'c2',
    position: { x: 2000, y: 1500 },
    rotation: Math.PI / 2,
    baseFloorId: 'ground',
  }),
)

const meta: Meta<typeof ChimneyInspector> = {
  title: 'Editor/Elements/ChimneyInspector',
  component: ChimneyInspector,
  tags: ['autodocs'],
}

export default meta

type Story = StoryObj<typeof ChimneyInspector>

export const Default: Story = {
  decorators: [withSession(AXIS_ALIGNED.session)],
  args: AXIS_ALIGNED.args,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByLabelText('Angle (deg)')).toHaveValue('0')
  },
}

export const Rotated: Story = {
  decorators: [withSession(ROTATED.session)],
  args: ROTATED.args,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByLabelText('Angle (deg)')).toHaveValue('90')
  },
}
