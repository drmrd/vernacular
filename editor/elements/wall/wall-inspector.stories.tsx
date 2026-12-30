import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, fn } from 'storybook/test'
import {
  EditorSessionProvider,
  SurfaceSelectionProvider,
  createSurfaceSelectionStore,
} from '../../../bridge'
import {
  addFinishRegion,
  assignSurfaceTreatment,
  BUILTIN_ELEMENT_KINDS,
  builtinCladdingPatterns,
  createEmptyProject,
  createFloor,
  createWall,
  finishRegionRef,
  getEntry,
  treatmentForPattern,
  WALL_KIND_ID,
  type FinishRegionPart,
  type SurfaceRef,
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

const SOUTH_WALL = 'house-south'
const HOUSE_WALLS = [
  createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }, { id: SOUTH_WALL }),
  createWall({ x: 4000, y: 0 }, { x: 4000, y: 3000 }, { id: 'house-east' }),
  createWall({ x: 4000, y: 3000 }, { x: 0, y: 3000 }, { id: 'house-north' }),
  createWall({ x: 0, y: 3000 }, { x: 0, y: 0 }, { id: 'house-west' }),
]
const SOUTH_REF = { kind: WALL_KIND_ID, id: SOUTH_WALL }

/** A band around every wall of its scope, from the bottom to the height. */
function bandUpTo(mm: number): FinishRegionPart[] {
  const bottom = { from: 'bottom' as const, mm: 0 }
  return [{ kind: 'band', run: { kind: 'all' }, bottom, top: { from: 'bottom', mm } }]
}

function claddingNamed(patternId: string) {
  return treatmentForPattern(getEntry(builtinCladdingPatterns, patternId)!)
}

/** A session of a house of one room, and the inspector of its south wall with `surface` active. */
function southWallOfAHouse(prepare: (session: ReturnType<typeof createEditorSession>) => void) {
  const house = createEmptyProject({
    name: 'Sample house',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  house.floors = [createFloor('Ground', { id: FLOOR_ID, walls: HOUSE_WALLS })]
  const live = createEditorSession(house)
  prepare(live)
  const scene = live.getSceneGraph()
  const surfaces = createSurfaceSelectionStore()
  const area = live.getProject().finishRegions?.[0]
  const surface: SurfaceRef = area
    ? finishRegionRef(area)
    : { kind: 'wall-face', wallId: SOUTH_WALL, side: 'left' }
  surfaces.select(surface)
  const story: Story = {
    args: {
      element: SOUTH_REF,
      nodes: singleSelectedElement([SOUTH_REF], scene, BUILTIN_ELEMENT_KINDS)?.nodes ?? [],
      project: live.getProject(),
      graph: scene,
      activeFloorId: FLOOR_ID,
      dispatch: (command) => live.dispatch(command),
    },
    decorators: [
      (content) => (
        <EditorSessionProvider session={live}>
          <SurfaceSelectionProvider store={surfaces}>{content()}</SurfaceSelectionProvider>
        </EditorSessionProvider>
      ),
    ],
  }
  return story
}

/** Expects "An area" to be chosen under "Applies to", with the row of the named area. */
async function expectArea(canvasElement: HTMLElement, name: string) {
  const screen = within(canvasElement)
  await expect(screen.getByRole('button', { name: 'An area' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(screen.getByRole('button', { name: new RegExp(`^${name}`) })).toBeInTheDocument()
}

export const AreasOfTheRoomFromAWall: Story = {
  ...southWallOfAHouse((live) => {
    const [room] = live.getSceneGraph().rooms
    const target = { kind: 'room' as const, room: room! }
    live.dispatch(
      addFinishRegion({ id: 'wainscot', name: 'Wainscot', parts: bandUpTo(900), target }),
    )
  }),
  play: async ({ canvasElement }) => {
    await expectArea(canvasElement, 'Wainscot')
  },
}

export const BaseUnderShingles: Story = {
  ...southWallOfAHouse((live) => {
    const story = { kind: 'story-exterior' as const, floorId: FLOOR_ID }
    live.dispatch(assignSurfaceTreatment(story, claddingNamed('shingle-siding')))
    live.dispatch(
      addFinishRegion(
        { id: 'base', name: 'Base', parts: bandUpTo(900), target: story },
        claddingNamed('brick-running-bond'),
      ),
    )
  }),
  play: async ({ canvasElement }) => {
    await expectArea(canvasElement, 'Base')
    const screen = within(canvasElement)
    await expect(screen.getByRole('group', { name: 'Cladding' })).toBeInTheDocument()
  },
}
