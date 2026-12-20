import { act } from '@testing-library/react'
import type { Point } from '../../core'
import { armPorchTool, mountPorchTool, porchCorners } from './porch/porch-tool-test-support'
import { mountInCorners } from './roof/roof-tool-corners-test-support'
import {
  axisRectangle,
  inMillimeters,
  nudgeCandidateBy,
  press,
  roofCorners,
} from './roof/roof-tool-plan-test-support'
import {
  armRoofTool,
  mountRoofTool,
  rectangleWalls,
  type MountRoofToolOptions,
} from './roof/roof-tool-test-support'

type MountedPlan = ReturnType<typeof mountRoofTool>

/** The invented story with one corner tool armed and no control focused. */
export interface MountedCornerTool extends MountedPlan {
  /** The corners of each porch or roof the tool drew, in whole millimeters, in the order drawn. */
  readonly drawn: () => Point[][]
}

/** A second corner that the tool refuses, and one that it accepts from the same first corner. */
export interface RefusedCorner {
  /** Two corners of a shape drawn first, which the refused one lies inside. */
  readonly drawnFirst?: readonly [Point, Point]
  readonly first: Point
  readonly refused: Point
  readonly accepted: Point
  readonly sentence: string
}

export interface CornerTool {
  readonly label: string
  readonly mount: (options?: MountRoofToolOptions) => Promise<MountedCornerTool>
  readonly cornerSet: string
  readonly cornerSetOnFace: string
  readonly noFloor: string
  /** The outline in progress from the one corner set to where it ends, in whole millimeters. */
  readonly outlineTo: (first: Point, end: Point) => Point[]
}

export interface RectangleTool extends CornerTool {
  readonly placed: string
  readonly refusal: RefusedCorner
}

const ROOF_SENTENCES = {
  cornerSet: 'Roof corner set',
  cornerSetOnFace: 'Roof corner set on a wall face',
  noFloor: 'Choose a floor to draw a roof',
}

function withRoofs(mounted: MountedPlan): MountedCornerTool {
  return { ...mounted, drawn: () => mounted.roofs().map(roofCorners) }
}

export const ROOF_RECTANGLE: RectangleTool = {
  ...ROOF_SENTENCES,
  label: 'the Roof tool in Rectangle',
  mount: async (options) => {
    const mounted = mountRoofTool(options)
    await armRoofTool()
    // The clicked chip keeps focus, and a focused chip owns the arrow keys it roves with.
    act(() => (document.activeElement as HTMLElement).blur())
    return withRoofs(mounted)
  },
  outlineTo: axisRectangle,
  placed: 'Roof placed',
  refusal: {
    drawnFirst: [
      { x: 1000, y: -8000 },
      { x: 9000, y: -2000 },
    ],
    first: { x: 3000, y: -6000 },
    refused: { x: 6000, y: -4000 },
    accepted: { x: 14_000, y: -3000 },
    sentence: 'A roof already covers that rectangle',
  },
}

export const ROOF_CORNERS: CornerTool = {
  ...ROOF_SENTENCES,
  label: 'the Roof tool in Corners',
  mount: async (options) =>
    withRoofs(await mountInCorners({ walls: rectangleWalls(), ...options })),
  outlineTo: (first, end) => inMillimeters([first, end]),
}

export const PORCH: RectangleTool = {
  label: 'the Porch tool',
  mount: async (options) => {
    const mounted = mountPorchTool(options)
    await armPorchTool()
    return { ...mounted, drawn: () => mounted.porches().map(porchCorners) }
  },
  cornerSet: 'Porch corner set',
  cornerSetOnFace: 'Porch corner set on a wall face',
  noFloor: 'Choose a floor to draw a porch',
  outlineTo: axisRectangle,
  placed: 'Porch placed',
  refusal: {
    first: { x: 1000, y: -100 },
    refused: { x: 7000, y: 2000 },
    accepted: { x: 7000, y: -2500 },
    sentence: 'A porch cannot stand inside the house',
  },
}

export const RECTANGLE_TOOLS = [ROOF_RECTANGLE, PORCH] as const
export const CORNER_TOOLS = [ROOF_RECTANGLE, ROOF_CORNERS, PORCH] as const

/** One way to set a corner at a point. */
export interface CornerInput {
  readonly inputLabel: string
  readonly setCorner: (mounted: MountedCornerTool, point: Point) => Promise<void>
}

export const BY_PRESS: CornerInput = {
  inputLabel: 'a press',
  setCorner: async (mounted, point) => mounted.pressAt(point),
}

/** The point lies whole candidate steps from where the candidate shows. */
export const BY_ENTER: CornerInput = {
  inputLabel: 'Enter',
  setCorner: async ({ candidate }, point) => {
    const from = candidate()
    if (from === null) throw new Error('expected the candidate on the plan')
    await nudgeCandidateBy(point.x - from.x, point.y - from.y)
    await press('Enter')
  },
}

/** Each tool with each way to set a corner, for one table of cases over all of them. */
export function withInputs<T extends CornerTool>(
  tools: readonly T[],
  inputs: readonly CornerInput[] = [BY_PRESS, BY_ENTER],
): (T & CornerInput)[] {
  return tools.flatMap((tool) => inputs.map((input) => ({ ...tool, ...input })))
}

/** Sets a corner at each point in turn. */
export async function setCorners(
  mounted: MountedCornerTool,
  { setCorner }: CornerInput,
  points: readonly Point[],
): Promise<void> {
  for (const point of points) await setCorner(mounted, point)
}

/** The element that carries the live region's sentence; a repeated sentence replaces it. */
export function liveRegionCarrier(): Element | null {
  return document.querySelector('.plan-overlay__live > *')
}
