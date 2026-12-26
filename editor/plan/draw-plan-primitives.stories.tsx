import { useLayoutEffect, useRef } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import {
  BUILTIN_ELEMENT_KINDS,
  createFloor,
  createRoof,
  deriveSceneGraph,
  elementKey,
  elementPlanPrimitives,
  planPrimitivesWithoutRoofLines,
} from '../../core'
import { buildChimneyRoofProject, loopWalls } from '../../bridge/react/roof-harness-fixtures'
import { drawPlan } from './draw-plan'
import { nodeIdsOfKeys } from './node-ids-of-keys'
import { resolvePlanPalette } from './plan-palette'

// The room of the roof harness under its hip roof, with the stack through the south plane,
// drawn the way the plan canvas draws it: the palette is read off the canvas element, so a
// theme wrapper around the canvas decides the inks.

const CANVAS_WIDTH = 560
const CANVAS_HEIGHT = 400
// The room is 6000 by 4000 mm; this offset leaves room for the eaves around it.
const VIEWPORT = { scale: 0.08, offset: { x: 40, y: 360 } }
const HOST_FLOOR_ID = 'demo'
const HOST_FLOOR_LABEL = 'Floor plan of a room under a hip roof with a chimney stack'
const FLOOR_ABOVE_LABEL = 'Floor plan of an empty floor above a lower hip roof'
const UPPER_STORY_LABEL = 'Floor plan of an upper story over a lower roof'

const GRAPH = deriveSceneGraph(buildChimneyRoofProject())
const ALL_PRIMITIVES = elementPlanPrimitives(GRAPH, BUILTIN_ELEMENT_KINDS, {
  floorId: HOST_FLOOR_ID,
})

// A floor above the room, so the hip roof below it draws solid over its filled planes.
const FLOOR_ABOVE_ID = 'above'
const FLOOR_ABOVE_ELEVATION_MM = 3000
const PROJECT_WITH_FLOOR_ABOVE = buildChimneyRoofProject()
const LOWER_ROOF_PRIMITIVES = elementPlanPrimitives(
  deriveSceneGraph({
    ...PROJECT_WITH_FLOOR_ABOVE,
    floors: [
      ...PROJECT_WITH_FLOOR_ABOVE.floors,
      createFloor('Above', { id: FLOOR_ABOVE_ID, elevation: FLOOR_ABOVE_ELEVATION_MM }),
    ],
  }),
  BUILTIN_ELEMENT_KINDS,
  { floorId: FLOOR_ABOVE_ID },
)

// An invented upper story whose south wall stands on the abutting edge of the roof below it. Its
// room reaches out over that roof on one side.
const SOUTH_WALL_Y_MM = 2200
const UPPER_STORY_GRAPH = deriveSceneGraph({
  ...PROJECT_WITH_FLOOR_ABOVE,
  chimneys: [],
  floors: [
    {
      ...createFloor('Below', { id: HOST_FLOOR_ID }),
      roofs: [
        createRoof({
          id: 'lower-roof',
          edges: [
            { id: 'south', start: { x: 0, y: 0 }, kind: 'eave' },
            { id: 'east', start: { x: 6000, y: 0 }, kind: 'eave' },
            { id: 'north', start: { x: 6000, y: SOUTH_WALL_Y_MM }, kind: 'abutting' },
            { id: 'west', start: { x: 0, y: SOUTH_WALL_Y_MM }, kind: 'eave' },
          ],
          pitch: 0.5,
          overhang: 400,
          rakeOverhang: 300,
        }),
      ],
    },
    createFloor('Above', {
      id: FLOOR_ABOVE_ID,
      elevation: FLOOR_ABOVE_ELEVATION_MM,
      walls: loopWalls(
        [
          { x: 0, y: SOUTH_WALL_Y_MM },
          { x: 1000, y: SOUTH_WALL_Y_MM },
          { x: 1000, y: 1000 },
          { x: 3000, y: 1000 },
          { x: 3000, y: SOUTH_WALL_Y_MM },
          { x: 6000, y: SOUTH_WALL_Y_MM },
          { x: 6000, y: 4000 },
          { x: 0, y: 4000 },
        ],
        'above',
      ),
    }),
  ],
})
const PRIMITIVES_UNDER_THE_UPPER_STORY = elementPlanPrimitives(
  UPPER_STORY_GRAPH,
  BUILTIN_ELEMENT_KINDS,
  { floorId: FLOOR_ABOVE_ID },
)

const STACK_NODE_IDS: ReadonlySet<string> = nodeIdsOfKeys(GRAPH, [
  elementKey({ kind: 'chimney', id: 'stack' }),
])
const ROOF_NODE_IDS: ReadonlySet<string> = nodeIdsOfKeys(GRAPH, [
  elementKey({ kind: 'roof', id: 'roof' }),
])

interface PlanPrimitivesCanvasProps {
  primitives?: typeof ALL_PRIMITIVES
  walls?: typeof GRAPH.walls
  rooms?: typeof GRAPH.rooms
  label?: string
  showRoofLines?: boolean
  selectedNodeIds?: ReadonlySet<string>
  hoveredNodeIds?: ReadonlySet<string>
  theme?: 'light' | 'dark'
}

function PlanPrimitivesCanvas({
  primitives = ALL_PRIMITIVES,
  walls = GRAPH.walls,
  rooms = GRAPH.rooms,
  label = HOST_FLOOR_LABEL,
  showRoofLines = true,
  selectedNodeIds,
  hoveredNodeIds,
  theme,
}: PlanPrimitivesCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const palette = resolvePlanPalette((name) =>
      getComputedStyle(canvas).getPropertyValue(name).trim(),
    )
    drawPlan(ctx, {
      walls,
      rooms,
      viewport: VIEWPORT,
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      selectedIds: new Set(),
      palette,
      elementPrimitives: showRoofLines ? primitives : planPrimitivesWithoutRoofLines(primitives),
      ...(selectedNodeIds === undefined ? {} : { selectedNodeIds }),
      ...(hoveredNodeIds === undefined ? {} : { hoveredNodeIds }),
    })
  }, [primitives, walls, rooms, showRoofLines, selectedNodeIds, hoveredNodeIds])
  return (
    <div data-theme={theme} style={{ background: 'var(--color-surface)', display: 'inline-block' }}>
      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        aria-label={label}
        role="img"
      />
    </div>
  )
}

const meta: Meta<typeof PlanPrimitivesCanvas> = {
  title: 'Editor/PlanPrimitives',
  component: PlanPrimitivesCanvas,
}

export default meta

type Story = StoryObj<typeof PlanPrimitivesCanvas>

async function expectCanvasShown(canvasElement: HTMLElement, label = HOST_FLOOR_LABEL) {
  const screen = within(canvasElement)
  await expect(screen.getByRole('img', { name: label })).toBeVisible()
}

// The stack draws with the walls and the roof lines above them, on the floor that hosts the stack.
export const OnTheHostFloor: Story = {
  render: () => <PlanPrimitivesCanvas />,
  play: async ({ canvasElement }) => expectCanvasShown(canvasElement),
}

// The same plan inside a dark theme wrapper: the primitives take the dark palette.
export const OnTheHostFloorInTheDarkTheme: Story = {
  render: () => <PlanPrimitivesCanvas theme="dark" />,
  play: async ({ canvasElement }) => expectCanvasShown(canvasElement),
}

// With the Roof lines toggle off the roof lines go, and the stack stays.
export const WithRoofLinesOff: Story = {
  render: () => <PlanPrimitivesCanvas showRoofLines={false} />,
  play: async ({ canvasElement }) => expectCanvasShown(canvasElement),
}

// A selected stack is outlined again in the selection color over the walls and the roof lines.
export const WithTheStackSelected: Story = {
  render: () => <PlanPrimitivesCanvas selectedNodeIds={STACK_NODE_IDS} />,
  play: async ({ canvasElement }) => expectCanvasShown(canvasElement),
}

// A hovered roof is outlined again in the hover color.
export const WithTheRoofHovered: Story = {
  render: () => <PlanPrimitivesCanvas hoveredNodeIds={ROOF_NODE_IDS} />,
  play: async ({ canvasElement }) => expectCanvasShown(canvasElement),
}

// On the floor above, the roof below draws its planes filled and its lines solid.
export const OnTheFloorAbove: Story = {
  render: () => (
    <PlanPrimitivesCanvas
      primitives={LOWER_ROOF_PRIMITIVES}
      walls={[]}
      rooms={[]}
      label={FLOOR_ABOVE_LABEL}
    />
  ),
  play: async ({ canvasElement }) => expectCanvasShown(canvasElement, FLOOR_ABOVE_LABEL),
}

// The room and the walls of the upper floor cover the lower roof. The wall on the abutting edge
// shows its whole thickness, and the hip line stops at the room that reaches over the roof.
export const UnderTheRoomsOfTheFloorAbove: Story = {
  render: () => (
    <PlanPrimitivesCanvas
      primitives={PRIMITIVES_UNDER_THE_UPPER_STORY}
      walls={UPPER_STORY_GRAPH.walls}
      rooms={UPPER_STORY_GRAPH.rooms}
      label={UPPER_STORY_LABEL}
    />
  ),
  play: async ({ canvasElement }) => expectCanvasShown(canvasElement, UPPER_STORY_LABEL),
}
