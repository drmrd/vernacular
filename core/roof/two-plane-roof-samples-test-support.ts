import type { Roof } from '../model/roof'
import type { Point } from '../model/types'
import { createRoof } from './create-roof'

export const MANSARD_PLATE_HEIGHT_MM = 3000
export const MANSARD_LOWER_PITCH = 2
export const MANSARD_BREAK_HEIGHT_MM = 2000
export const MANSARD_UPPER_PITCH = 0.5
/** The run of the lower slope up to the break: the break height over the lower pitch. */
export const MANSARD_BREAK_RUN_MM = MANSARD_BREAK_HEIGHT_MM / MANSARD_LOWER_PITCH

/** The four sides of the two-plane samples, in outline order. */
export const SIDES = ['south', 'east', 'north', 'west']

/**
 * The 10 m by 8 m sample rectangle turned so that its long side runs along (4, 3): every corner is
 * the sample corner x * (0.8, 0.6) + y * (-0.6, 0.8), so (10000, 0) is (8000, 6000), (10000, 8000)
 * is (3200, 12400), and (0, 8000) is (-4800, 6400).
 */
export const TURNED_CORNERS: Point[] = [
  { x: 0, y: 0 },
  { x: 8000, y: 6000 },
  { x: 3200, y: 12400 },
  { x: -4800, y: 6400 },
]

/** The sample rectangle walked clockwise; the model keeps outlines counterclockwise. */
export const CLOCKWISE_CORNERS: Point[] = [
  { x: 0, y: 0 },
  { x: 0, y: 8000 },
  { x: 10000, y: 8000 },
  { x: 10000, y: 0 },
]

export interface TwoPlaneRoofOptions {
  overhang?: number
}

/**
 * A 10 m by 8 m roof with every side an eave and a break 2 m above the plate: a steep lower slope
 * (pitch 2) under a shallow upper slope (pitch 0.5), as on a mansard.
 */
export function mansardRoof({ overhang = 0 }: TwoPlaneRoofOptions = {}): Roof {
  return createRoof({
    id: 'mansard',
    edges: [
      { id: 'south', start: { x: 0, y: 0 } },
      { id: 'east', start: { x: 10000, y: 0 } },
      { id: 'north', start: { x: 10000, y: 8000 } },
      { id: 'west', start: { x: 0, y: 8000 } },
    ],
    pitch: MANSARD_LOWER_PITCH,
    overhang,
    rakeOverhang: 0,
    plateHeight: MANSARD_PLATE_HEIGHT_MM,
    profile: {
      breaks: [{ height: MANSARD_BREAK_HEIGHT_MM, pitchAbove: MANSARD_UPPER_PITCH }],
    },
  })
}

/**
 * The mansard's rectangle with the short sides, `east` and `west`, as gable ends: the same lower
 * pitch, break, and upper pitch, so each long side has a steep lower slope under a shallow upper
 * one, as on a gambrel.
 */
export function gambrelRoof({ overhang = 0 }: TwoPlaneRoofOptions = {}): Roof {
  const mansard = mansardRoof({ overhang })
  return {
    ...mansard,
    id: 'gambrel',
    outline: mansard.outline.map((edge) =>
      edge.id === 'east' || edge.id === 'west' ? { ...edge, kind: 'gable' } : edge,
    ),
  }
}

/**
 * The mansard with nothing above its break but one level deck: the same lower pitch and break
 * height, and a pitch above of 0.
 */
export function mansardDeckRoof({ overhang = 0 }: TwoPlaneRoofOptions = {}): Roof {
  return withDeck(mansardRoof({ overhang }), 'mansard-deck')
}

/** The gambrel with a level deck above its break in place of the shallow upper slopes. */
export function gambrelDeckRoof({ overhang = 0 }: TwoPlaneRoofOptions = {}): Roof {
  return withDeck(gambrelRoof({ overhang }), 'gambrel-deck')
}

/** The roof as it would be with no profile: the same outline, pitch, overhangs, and plate. */
export function withoutProfile(roof: Roof): Roof {
  const plain = { ...roof }
  delete plain.profile
  return plain
}

function withDeck(roof: Roof, id: string): Roof {
  return { ...roof, id, profile: { breaks: [{ height: MANSARD_BREAK_HEIGHT_MM, pitchAbove: 0 }] } }
}

/** The center line of the 10 m long samples, which the ridge of the cross wing follows. */
const WING_RIDGE_X_MM = 5000
const WING_SOUTH_Y_MM = -2000
const WING_NORTH_Y_MM = 3500
const WING_HALF_WIDTH_MM = 3000
const WING_PITCH = 1

export interface CrossWingOptions {
  halfWidth?: number
  /** How far north the wing runs: the y of its north gable wall. */
  northY?: number
}

/**
 * A gable wing, id `cross-wing`, that runs north into the south side of a two-plane sample from
 * 2 m in front of it. It shares the plate height of the sample, has no overhang, and has pitch 1,
 * so its ridge on x = 5000 is as high above the plate as the wing is half wide.
 */
export function crossWingRoof({
  halfWidth = WING_HALF_WIDTH_MM,
  northY = WING_NORTH_Y_MM,
}: CrossWingOptions = {}): Roof {
  const west = WING_RIDGE_X_MM - halfWidth
  const east = WING_RIDGE_X_MM + halfWidth
  return createRoof({
    id: 'cross-wing',
    edges: [
      { id: 'south', start: { x: west, y: WING_SOUTH_Y_MM }, kind: 'gable' },
      { id: 'east', start: { x: east, y: WING_SOUTH_Y_MM }, kind: 'eave' },
      { id: 'north', start: { x: east, y: northY }, kind: 'gable' },
      { id: 'west', start: { x: west, y: northY }, kind: 'eave' },
    ],
    pitch: WING_PITCH,
    overhang: 0,
    rakeOverhang: 0,
    plateHeight: MANSARD_PLATE_HEIGHT_MM,
  })
}
