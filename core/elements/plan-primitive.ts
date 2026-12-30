import type { SurfaceRef } from '../model/paint'
import type { Point } from '../model/types'

/** Drawing order, lowest first. */
export const PLAN_LAYERS = [
  'belowRooms',
  'belowWalls',
  'atWalls',
  'aboveWalls',
  'annotation',
] as const
export type PlanLayer = (typeof PLAN_LAYERS)[number]

export const PLAN_INKS = [
  'outline',
  'cutFill',
  'hiddenLine',
  'lightHiddenLine',
  'surfaceFill',
] as const
export type PlanInk = (typeof PLAN_INKS)[number]

export interface PlanStyle {
  fill?: PlanInk
  stroke?: PlanInk
  dash?: 'hidden'
}

export type PlanPrimitive = (
  | { shape: 'polygon'; points: readonly Point[]; layer: PlanLayer; style: PlanStyle }
  | { shape: 'polyline'; points: readonly Point[]; layer: PlanLayer; style: PlanStyle }
) & {
  /** On a roof line, and on all of a lower roof: gone while the roof lines are off. */
  hidesWithRoofLines?: true
  /** The surface whose finish tints the fill. */
  finish?: SurfaceRef
  /** The color to fill with, in place of the ink, as '#rrggbb'. */
  tint?: string
}

/** What a kind is told about the drawing it contributes to. */
export interface PlanContext {
  readonly floorId: string
}

/** A primitive together with the scene node that gave it. */
export interface PlacedPlanPrimitive {
  readonly nodeId: string
  readonly primitive: PlanPrimitive
}

export function planPrimitivesInLayer(
  placed: readonly PlacedPlanPrimitive[],
  layer: PlanLayer,
): readonly PlacedPlanPrimitive[] {
  return placed.filter((entry) => entry.primitive.layer === layer)
}

/** The primitives left once the whole of `layer` is dropped. */
export function planPrimitivesWithoutLayer(
  placed: readonly PlacedPlanPrimitive[],
  layer: PlanLayer,
): readonly PlacedPlanPrimitive[] {
  return placed.filter(({ primitive }) => primitive.layer !== layer)
}

/** The primitives left once the roof lines are dropped, whatever their layer. */
export function planPrimitivesWithoutRoofLines(
  placed: readonly PlacedPlanPrimitive[],
): readonly PlacedPlanPrimitive[] {
  return placed.filter(({ primitive }) => !primitive.hidesWithRoofLines)
}
