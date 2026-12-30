import { useLayoutEffect, useRef } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import {
  BUILTIN_ELEMENT_KINDS,
  createEmptyProject,
  createFloor,
  deriveSceneGraph,
  elementPlanPrimitives,
  type PorchSceneNode,
  type SceneGraph,
} from '../../core'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../../core/porch/porch-samples-test-support'
import { PORCH_HARNESS_FIXTURES } from '../../bridge/react/porch-harness-fixtures'
import { INSIDE_CORNER_PORCH_HARNESS_FIXTURES } from '../../bridge/react/inside-corner-porch-harness-fixtures'
import { PORCH_MANSARD_HARNESS_FIXTURES } from '../../bridge/react/porch-mansard-harness-fixtures'
import { PORCH_STONE_STEPS_HARNESS_FIXTURES } from '../../bridge/react/porch-stone-steps-harness-fixtures'
import { drawPlan } from './draw-plan'
import { resolvePlanPalette } from './plan-palette'

// The plan symbol of a porch, drawn the way the plan canvas draws it: the palette is read off
// the canvas element, so a theme wrapper around the canvas decides the inks. The deck takes the
// surface fill, which reads apart from a room and from the ground and is not a cut element.

const CANVAS_WIDTH = 560
const CANVAS_HEIGHT = 540
const SCALE = 0.07
/** A smaller scale for the porches that turn a corner, so the whole porch and house fit. */
const CORNER_PORCH_SCALE = 0.06
const INSIDE_CORNER_SCALE = 0.055
/** A larger scale, so the front edge of a stone tread and the riser under it read as two lines. */
const STONE_STEPS_SCALE = 0.11

function samplePorchScene(): SceneGraph {
  const floor = createFloor('Sample porch', { elevation: 0 })
  const project = {
    ...createEmptyProject({
      name: 'Sample porch',
      units: 'metric',
      period: 'victorian',
      appVersion: 'stories',
    }),
    site: { gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation },
    floors: [{ ...floor, porches: [samplePorch()] }],
  }
  return deriveSceneGraph(project, BUILTIN_ELEMENT_KINDS)
}

/** The floor a porch stands on, read off the scene so a fixture's floor id is never repeated here. */
function hostFloorId(scene: SceneGraph): string {
  const [porch] = scene.elements.porch as PorchSceneNode[]
  if (porch === undefined) throw new Error('the scene has a porch')
  return porch.floorId
}

interface PorchPlan {
  scene: SceneGraph
  /** Where the world origin lies on the canvas, in pixels. */
  offset: { x: number; y: number }
  label: string
  /** Pixels per millimeter, when the porch needs a scale other than `SCALE`. */
  scale?: number
}

// The harness porches stand against the south wall of a room that runs north from the origin,
// so the origin sits low on the canvas; the sample porch has no room and sits higher.
const SAMPLE: PorchPlan = {
  scene: samplePorchScene(),
  offset: { x: 50, y: 400 },
  label: 'Floor plan of a porch with square columns and a flight of steps',
}
const ROUND_COLUMNS_ON_PIERS: PorchPlan = {
  scene: PORCH_HARNESS_FIXTURES.porch,
  offset: { x: 50, y: 300 },
  label: 'Floor plan of a porch with round columns on piers beside a room',
}
const STOOP: PorchPlan = {
  scene: PORCH_HARNESS_FIXTURES['porch-stoop'],
  offset: { x: 50, y: 300 },
  label: 'Floor plan of a stoop with one flight of steps beside a room',
}
const STONE_STEPS: PorchPlan = {
  scene: PORCH_STONE_STEPS_HARNESS_FIXTURES['porch-stone-steps'],
  offset: { x: -105, y: 130 },
  label: 'Floor plan of a porch with two flights of stone steps between cheek walls beside a room',
  scale: STONE_STEPS_SCALE,
}
// The porches that turn a corner reach west of the room's west wall, so the origin moves right.
const L_SHAPED: PorchPlan = {
  scene: PORCH_HARNESS_FIXTURES['porch-l-shaped'],
  offset: { x: 158, y: 310 },
  label: 'Floor plan of an L-shaped porch round the corner of a room',
  scale: CORNER_PORCH_SCALE,
}
const WRAP_AROUND: PorchPlan = {
  scene: PORCH_HARNESS_FIXTURES['porch-wrap-around'],
  offset: { x: 158, y: 310 },
  label: 'Floor plan of a wrap-around porch with a hip roof round the corner of a room',
  scale: CORNER_PORCH_SCALE,
}
// The L-shaped house of the inside-corner porch lies west and north of the origin.
const INSIDE_CORNER: PorchPlan = {
  scene: INSIDE_CORNER_PORCH_HARNESS_FIXTURES['porch-inside-corner'],
  offset: { x: 200, y: 480 },
  label: 'Floor plan of a porch in the angle of an L-shaped house, with a valley in its roof',
  scale: INSIDE_CORNER_SCALE,
}

const MANSARD_WITH_A_DECK: PorchPlan = {
  scene: PORCH_MANSARD_HARNESS_FIXTURES['porch-mansard'],
  offset: { x: 50, y: 300 },
  label: 'Floor plan of a porch with a mansard roof and a flat deck beside a room',
}
const WRAP_AROUND_MANSARD: PorchPlan = {
  scene: PORCH_MANSARD_HARNESS_FIXTURES['porch-mansard-wrap-around'],
  offset: { x: 158, y: 310 },
  label: 'Floor plan of a wrap-around porch with a mansard roof round the corner of a room',
  scale: CORNER_PORCH_SCALE,
}

interface PorchPlanCanvasProps {
  plan: PorchPlan
  theme?: 'light' | 'dark' | undefined
}

function PorchPlanCanvas({ plan, theme }: PorchPlanCanvasProps) {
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
      viewport: { scale: plan.scale ?? SCALE, offset: plan.offset },
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      selectedIds: new Set(),
      palette,
      elementPrimitives: elementPlanPrimitives(plan.scene, BUILTIN_ELEMENT_KINDS, {
        floorId: hostFloorId(plan.scene),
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

const meta: Meta<typeof PorchPlanCanvas> = {
  title: 'Editor/PorchPlanSymbol',
  component: PorchPlanCanvas,
}

export default meta

type Story = StoryObj<typeof PorchPlanCanvas>

function shownStory(plan: PorchPlan, theme?: 'light' | 'dark'): Story {
  return {
    render: () => <PorchPlanCanvas plan={plan} theme={theme} />,
    play: async ({ canvasElement }) => {
      await expect(within(canvasElement).getByRole('img', { name: plan.label })).toBeVisible()
    },
  }
}

// The deck, the columns, the railing, the flight with its arrow, and the roof lines.
export const SamplePorch: Story = shownStory(SAMPLE)

export const SamplePorchInTheDarkTheme: Story = shownStory(SAMPLE, 'dark')

// Round columns stand on piers, drawn as squares below the deck's columns.
export const RoundColumnsOnPiers: Story = shownStory(ROUND_COLUMNS_ON_PIERS)

export const RoundColumnsOnPiersInTheDarkTheme: Story = shownStory(ROUND_COLUMNS_ON_PIERS, 'dark')

// A small deck with one flight and nothing above it.
export const Stoop: Story = shownStory(STOOP)

export const StoopInTheDarkTheme: Story = shownStory(STOOP, 'dark')

// Each stone tread has a line at its front edge and a dashed line at the face of the riser under its
// nosing. The cheek walls stand as outlines at both sides of each flight.
export const StoneSteps: Story = shownStory(STONE_STEPS)

export const StoneStepsInTheDarkTheme: Story = shownStory(STONE_STEPS, 'dark')

// One deck round the corner of the room, with no line across it where the arms meet, and columns
// and railings on the open edges only.
export const LShaped: Story = shownStory(L_SHAPED)

// The hip roof turns the corner: a hip line runs from the outer corner toward the corner of the
// room, and a hip closes each arm's end.
export const WrapAroundWithAHipRoof: Story = shownStory(WRAP_AROUND)

// The porch's own inside corner lies between two open edges, so a valley line runs from it to the
// inside corner of the house.
export const InsideCornerWithAValley: Story = shownStory(INSIDE_CORNER)

// The break line runs round the flat deck, between the steep lower planes and the deck.
export const MansardWithADeck: Story = shownStory(MANSARD_WITH_A_DECK)

// The break line runs the whole way round the outline, and the upper planes meet at the corner.
export const WrapAroundMansard: Story = shownStory(WRAP_AROUND_MANSARD)
