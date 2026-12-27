import { useLayoutEffect, useRef } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import {
  BUILTIN_ELEMENT_KINDS,
  createBay,
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  deriveSceneGraph,
  elementKey,
  elementPlanPrimitives,
  sceneGraphForFloor,
  type Bay,
  type Floor,
  type Opening,
  type SceneGraph,
} from '../../core'
import { drawPlan } from './draw-plan'
import { toDrawableOpenings } from './drawable-openings'
import { resolvePlanPalette } from './plan-palette'

// The plan symbol of a bay window, drawn the way the plan canvas draws it: the palette is read
// off the canvas element, so a theme wrapper around the canvas decides the inks. The host wall
// is open across the bay, the facets and their windows stand in front of it, and a selected bay
// shows its facets, windows, and open stretch in the selection color together. An oriel is drawn on
// its own floor, and a garden window is a box in front of a wall that stays closed.

const CANVAS_WIDTH = 560
const CANVAS_HEIGHT = 420
const SCALE = 0.06
const OFFSET = { x: 40, y: 330 }
const WALL_THICKNESS_MM = 150
const ROOM_WIDTH_MM = 8000
const ROOM_DEPTH_MM = 5000
const BAY_MIDDLE_MM = 4000
const HEAD_HEIGHT_MM = 2100
const BAY_ID = 'bay-1'
const GROUND_FLOOR_ID = 'ground'
const UPPER_FLOOR_ID = 'upper'
const UPPER_FLOOR_ELEVATION_MM = 3000
const ORIEL_WIDTH_MM = 1800
const ORIEL_DEPTH_MM = 450
const SKEWED_BOX_DEPTH_MM = 450
const SKEWED_BOX_END_DEPTH_MM = 900
const BAY_BESIDE_A_WINDOW_MM = 2600
const GARDEN_WINDOW_MIDDLE_MM = 6000

function roomWalls(idPrefix = ''): Floor['walls'] {
  const corners = [
    { x: 0, y: 0 },
    { x: ROOM_WIDTH_MM, y: 0 },
    { x: ROOM_WIDTH_MM, y: ROOM_DEPTH_MM },
    { x: 0, y: ROOM_DEPTH_MM },
  ]
  return corners.map((start, index) =>
    createWall(start, corners[(index + 1) % corners.length]!, {
      id: `${idPrefix}${['south', 'east', 'north', 'west'][index]!}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
}

function sceneOf(floors: Floor[]): SceneGraph {
  const project = {
    ...createEmptyProject({
      name: 'Sample bay',
      units: 'metric',
      period: 'victorian',
      appVersion: 'stories',
    }),
    floors,
  }
  return deriveSceneGraph(project, BUILTIN_ELEMENT_KINDS)
}

function groundFloor(changes: Partial<Floor> = {}): Floor {
  return { ...createFloor('Ground', { id: GROUND_FLOOR_ID, walls: roomWalls() }), ...changes }
}

function roomScene(bay: Bay, openings: Opening[] = []): SceneGraph {
  return sceneOf([groundFloor({ bays: [bay], openings })])
}

/** The upper floor of a house of two stories, with this bay on it and none on the ground floor. */
function upperRoomScene(bay: Bay): SceneGraph {
  const upper = createFloor('Upper', {
    id: UPPER_FLOOR_ID,
    elevation: UPPER_FLOOR_ELEVATION_MM,
    walls: roomWalls('upper-'),
  })
  return sceneGraphForFloor(sceneOf([groundFloor(), { ...upper, bays: [bay] }]), UPPER_FLOOR_ID)
}

function bayOnTheSouthWall(type: string, changes: Partial<Bay> = {}): Bay {
  return {
    ...createBay({
      hostWallId: 'south',
      position: BAY_MIDDLE_MM,
      side: 'negative',
      type,
      id: BAY_ID,
    }),
    ...changes,
  }
}

interface BayPlan {
  scene: SceneGraph
  label: string
  selected?: boolean
  floorId?: string
}

// The south wall runs along the bottom of the canvas, so a bay on its outside stands below it.
const CANTED: BayPlan = {
  scene: roomScene(bayOnTheSouthWall('canted-bay')),
  label: 'Floor plan of a room with a canted bay window on its south wall',
}
const BOX: BayPlan = {
  scene: roomScene(bayOnTheSouthWall('box-bay')),
  label: 'Floor plan of a room with a box bay window on its south wall',
}
const SKEWED_BOX: BayPlan = {
  scene: roomScene(
    bayOnTheSouthWall('box-bay', {
      depth: SKEWED_BOX_DEPTH_MM,
      endDepth: SKEWED_BOX_END_DEPTH_MM,
    }),
  ),
  label: 'Floor plan of a room with a box bay window whose front stands at an angle to its wall',
}
const BOW: BayPlan = {
  scene: roomScene(bayOnTheSouthWall('bow-window')),
  label: 'Floor plan of a room with a bow window on its south wall',
}
const CANTED_SELECTED: BayPlan = { ...CANTED, selected: true }
const BOX_SELECTED: BayPlan = { ...BOX, selected: true }
const WITH_HEAD_HEIGHT: BayPlan = {
  scene: roomScene(bayOnTheSouthWall('canted-bay', { headHeight: HEAD_HEIGHT_MM })),
  label: 'Floor plan of a room with a canted bay window under dashed head lines',
}
const ORIEL: BayPlan = {
  scene: upperRoomScene(
    bayOnTheSouthWall('canted-bay', {
      hostWallId: 'upper-south',
      support: 'bracket',
      width: ORIEL_WIDTH_MM,
      depth: ORIEL_DEPTH_MM,
    }),
  ),
  label: 'Floor plan of an upper room with an oriel window on its south wall',
  floorId: UPPER_FLOOR_ID,
}
const GARDEN_WINDOW: BayPlan = {
  scene: roomScene(bayOnTheSouthWall('canted-bay', { position: BAY_BESIDE_A_WINDOW_MM }), [
    createOpening({
      id: 'garden-window-1',
      type: 'garden-window',
      hostWallId: 'south',
      position: GARDEN_WINDOW_MIDDLE_MM,
    }),
  ]),
  label: 'Floor plan of a room with a canted bay window and a garden window on its south wall',
}

interface BayPlanCanvasProps {
  plan: BayPlan
  theme?: 'light' | 'dark' | undefined
}

function BayPlanCanvas({ plan, theme }: BayPlanCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const palette = resolvePlanPalette((name) =>
      getComputedStyle(canvas).getPropertyValue(name).trim(),
    )
    drawPlan(ctx, {
      walls: plan.scene.walls,
      rooms: plan.scene.rooms,
      openings: toDrawableOpenings(plan.scene.openings, new Set()),
      viewport: { scale: SCALE, offset: OFFSET },
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      selectedIds: new Set(),
      selectedNodeIds: new Set(plan.selected ? [elementKey({ kind: 'bay', id: BAY_ID })] : []),
      palette,
      elementPrimitives: elementPlanPrimitives(plan.scene, BUILTIN_ELEMENT_KINDS, {
        floorId: plan.floorId ?? GROUND_FLOOR_ID,
      }),
    })
  }, [plan])
  return (
    <div data-theme={theme} style={{ background: 'var(--color-surface)', display: 'inline-block' }}>
      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        aria-label={plan.label}
        role="img"
      />
    </div>
  )
}

const meta: Meta<typeof BayPlanCanvas> = {
  title: 'Editor/BayPlanSymbol',
  component: BayPlanCanvas,
}

export default meta

type Story = StoryObj<typeof BayPlanCanvas>

function shownStory(plan: BayPlan, theme?: 'light' | 'dark'): Story {
  return {
    render: () => <BayPlanCanvas plan={plan} theme={theme} />,
    play: async ({ canvasElement }) => {
      await expect(within(canvasElement).getByRole('img', { name: plan.label })).toBeVisible()
    },
  }
}

// Three facets at an angle to the wall, each with its window, and the wall open behind them.
export const CantedBay: Story = shownStory(CANTED)

export const CantedBayInTheDarkTheme: Story = shownStory(CANTED, 'dark')

// Three facets at right angles, as a box.
export const BoxBay: Story = shownStory(BOX)

export const BoxBayInTheDarkTheme: Story = shownStory(BOX, 'dark')

// A box whose east side reaches out twice as far as its west side, so its front stands at an angle.
export const SkewedBoxBay: Story = shownStory(SKEWED_BOX)

export const SkewedBoxBayInTheDarkTheme: Story = shownStory(SKEWED_BOX, 'dark')

// Five facets on an arc through the ends and the depth, each with its casement window.
export const BowWindow: Story = shownStory(BOW)

// A selected bay is outlined in the selection color: facets, windows, and the open stretch.
export const CantedBaySelected: Story = shownStory(CANTED_SELECTED)

export const CantedBaySelectedInTheDarkTheme: Story = shownStory(CANTED_SELECTED, 'dark')

export const BoxBaySelected: Story = shownStory(BOX_SELECTED)

export const BoxBaySelectedInTheDarkTheme: Story = shownStory(BOX_SELECTED, 'dark')

// A bay with a head height draws dashed head lines on both faces of the host wall.
export const WithHeadHeight: Story = shownStory(WITH_HEAD_HEIGHT)

export const WithHeadHeightInTheDarkTheme: Story = shownStory(WITH_HEAD_HEIGHT, 'dark')

// An oriel stands on brackets on the upper floor, so the plan of that floor draws its facets.
export const Oriel: Story = shownStory(ORIEL)

export const OrielInTheDarkTheme: Story = shownStory(ORIEL, 'dark')

// A garden window stands out from the outer face as a box, and the room does not grow into it.
export const GardenWindowBesideABay: Story = shownStory(GARDEN_WINDOW)

export const GardenWindowBesideABayInTheDarkTheme: Story = shownStory(GARDEN_WINDOW, 'dark')
