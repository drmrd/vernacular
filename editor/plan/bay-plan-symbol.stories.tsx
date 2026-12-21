import { useLayoutEffect, useRef } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import {
  BUILTIN_ELEMENT_KINDS,
  createBay,
  createEmptyProject,
  createFloor,
  createWall,
  deriveSceneGraph,
  elementKey,
  elementPlanPrimitives,
  type Bay,
  type SceneGraph,
} from '../../core'
import { drawPlan } from './draw-plan'
import { toDrawableOpenings } from './drawable-openings'
import { resolvePlanPalette } from './plan-palette'

// The plan symbol of a bay window, drawn the way the plan canvas draws it: the palette is read
// off the canvas element, so a theme wrapper around the canvas decides the inks. The host wall
// is open across the bay, the facets and their windows stand in front of it, and a selected bay
// shows its facets, windows, and open stretch in the selection color together.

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

function roomScene(bay: Bay): SceneGraph {
  const corners = [
    { x: 0, y: 0 },
    { x: ROOM_WIDTH_MM, y: 0 },
    { x: ROOM_WIDTH_MM, y: ROOM_DEPTH_MM },
    { x: 0, y: ROOM_DEPTH_MM },
  ]
  const walls = corners.map((start, index) =>
    createWall(start, corners[(index + 1) % corners.length]!, {
      id: ['south', 'east', 'north', 'west'][index]!,
      thickness: WALL_THICKNESS_MM,
    }),
  )
  const floor = { ...createFloor('Ground', { id: 'ground', walls }), bays: [bay] }
  const project = {
    ...createEmptyProject({
      name: 'Sample bay',
      units: 'metric',
      period: 'victorian',
      appVersion: 'stories',
    }),
    floors: [floor],
  }
  return deriveSceneGraph(project, BUILTIN_ELEMENT_KINDS)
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
        floorId: 'ground',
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
