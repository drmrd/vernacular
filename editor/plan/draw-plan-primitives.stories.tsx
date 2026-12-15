import { useLayoutEffect, useRef } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import {
  BUILTIN_ELEMENT_KINDS,
  createFloor,
  deriveSceneGraph,
  elementKey,
  elementPlanPrimitives,
  planPrimitivesWithoutLayer,
} from '../../core'
import { buildChimneyRoofProject } from '../../bridge/react/roof-harness-fixtures'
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
      elementPrimitives: showRoofLines
        ? primitives
        : planPrimitivesWithoutLayer(primitives, 'aboveWalls'),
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

// With the Roof lines toggle off the layer above the walls goes, and the stack stays.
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
