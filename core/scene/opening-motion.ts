import {
  builtinElementTypes,
  type HingeEdge,
  type OpeningTypeParameters,
} from '../registries/element-types'
import { getEntry } from '../registries/registry'

import { type HungSash, SASH_FRAME_WIDTH_MM } from './opening-fill'
import { openingPlanEnds } from './opening-span-ends'
import { planToWorld } from './plan-to-world'
import type { OpeningSceneNode } from './scene-graph'
import type { Vector3 } from './vector3'
import { wallTopOf } from './wall-height'

/**
 * The part of an opening's fill that a motion drives. 'primary' is the whole fill (a door
 * leaf, a pair of leaves, a whole sash). A HungSash is only the fill parts whose `sash`
 * names it.
 */
export type OpeningPartId = 'primary' | HungSash

/** Rotation of a leaf or sash about a fixed edge. */
export interface HingeMotion {
  kind: 'hinge'
  /** Which edge the leaf or sash pivots on. */
  edge: HingeEdge
  /** World point on the hinge edge held fixed through the swing. */
  pivot: Vector3
  /** Unit rotation axis in world space. */
  axis: Vector3
  /** Signed swing angle (radians) at full openness. */
  openAngle: number
  /** The part this motion drives (the representative moving leaf or sash). */
  partId: OpeningPartId
  /** How many parts move together in the full opening; a double has two. */
  partCount: number
}

/** The axis a slide motion travels along. */
export type SlideAxis = 'along-wall' | 'vertical'

/**
 * Translation of a leaf or sash along an axis. A hung window's lower sash rises and its upper
 * sash lowers by the same distance, unless the top of the wall stops the rise.
 */
export interface SlideMotion {
  kind: 'slide'
  /** Whether the part slides along the wall or vertically. */
  axis: SlideAxis
  /** World translation applied at full openness. */
  travel: Vector3
  /** The part this motion drives (the representative moving leaf or sash). */
  partId: OpeningPartId
  /** How many parts move together in the full opening; a double has two. */
  partCount: number
}

/** An opening with no moving part: a cased opening or a fixed window. */
export interface NoMotion {
  kind: 'none'
}

/** The motion an opening plays when opened in walk mode. */
export type OpeningMotion = HingeMotion | SlideMotion | NoMotion

// A fully open leaf turns a quarter circle from shut, which reads clearly as open.
const QUARTER_TURN_RAD = Math.PI / 2
// Openings hinged on a jamb turn about the vertical (world Y) axis.
const WORLD_UP: Vector3 = { x: 0, y: 1, z: 0 }
// The motion drives one representative part; partCount records how many move together.
const REPRESENTATIVE_PART: OpeningPartId = 'primary'
const SINGLE_PART = 1
const PAIRED_PARTS = 2

const NO_MOTION: NoMotion = { kind: 'none' }
const HUNG_SASHES: readonly HungSash[] = ['lower', 'upper']
const PRIMARY_ONLY: readonly OpeningPartId[] = ['primary']

/**
 * The moving parts of an opening type. A hung window has a lower and an upper sash, less the
 * one its type fixes shut; every other type moves its one primary part.
 */
export function openingParts(type: string): readonly OpeningPartId[] {
  const params = getEntry(builtinElementTypes, type)?.opening
  if (params?.family !== 'window-hung') {
    return PRIMARY_ONLY
  }
  return HUNG_SASHES.filter((sash) => sash !== params.fixedSash)
}

/**
 * The motion of one part of an opening. The upper sash of a hung window lowers by the rise that
 * the lower sash has under a wall with room for it; a part the type lacks does not move.
 */
export function openingPartMotion(
  type: string,
  opening: OpeningSceneNode,
  part: OpeningPartId,
): OpeningMotion {
  if (!openingParts(type).includes(part)) {
    return NO_MOTION
  }
  return part === 'upper' ? upperSashLowering(opening) : openingMotion(type, opening)
}

/**
 * Resolves how an opening moves from its element type, reading the type's
 * operation family from the registry. A swing door hinges on a jamb; a fixed
 * window or a cased opening has no moving part. A hung window raises its lower
 * sash only; openingPartMotion gives the motion of each sash.
 */
export function openingMotion(type: string, opening: OpeningSceneNode): OpeningMotion {
  const params = getEntry(builtinElementTypes, type)?.opening
  switch (params?.family) {
    case 'swing':
      return jambHinge(opening, partCountOf(params))
    // Fold and pivot openings reuse the jamb-hinge swing so the door still reads as
    // opening; their own motions are tracked separately.
    case 'fold':
    case 'pivot':
      return jambHinge(opening, SINGLE_PART)
    case 'slide':
      return alongWallSlide(opening, partCountOf(params))
    case 'window-hung':
      return lowerSashRise(opening)
    case 'window-slide':
      return alongWallSlide(opening, SINGLE_PART)
    case 'window-crank':
      return crankHinge(opening, params.hingeEdge)
    default:
      return NO_MOTION
  }
}

function partCountOf(params: OpeningTypeParameters): number {
  return params.double === true ? PAIRED_PARTS : SINGLE_PART
}

/**
 * A vertical-axis hinge about the opening's hinge jamb, the jamb taken from the
 * opening's orientation and the swing direction signed by its facing.
 */
function jambHinge(opening: OpeningSceneNode, partCount: number): HingeMotion {
  const ends = openingPlanEnds(opening)
  const pivot = planToWorld(opening.orientation.hinge === 'end' ? ends.end : ends.start, 0)
  const facingSign = opening.orientation.facing === 'negative' ? -1 : 1
  return {
    kind: 'hinge',
    edge: 'jamb',
    pivot,
    axis: WORLD_UP,
    // The axis map is orientation-preserving (a proper rotation onto the ground
    // plane), so a world rotation about +Y reads in plan as the opposite turn the
    // old mirrored map produced. Negating the angle keeps the leaf swinging toward
    // the same plan-space side its facing names.
    openAngle: -QUARTER_TURN_RAD * facingSign,
    partId: REPRESENTATIVE_PART,
    partCount,
  }
}

/**
 * A crank window's hinge: a jamb (vertical axis) for a casement, the head or the
 * sill (horizontal along-wall axis) for an awning or a hopper.
 */
function crankHinge(opening: OpeningSceneNode, edge: HingeEdge | undefined): HingeMotion {
  if (edge === 'head' || edge === 'sill') {
    return horizontalHinge(opening, edge)
  }
  return jambHinge(opening, SINGLE_PART)
}

/**
 * A hinge about a horizontal axis running along the wall, at the opening head or
 * sill. A head above the top of the wall hinges at that top, where its sash is cut.
 * The free edge cranks toward the opening's facing side.
 */
function horizontalHinge(opening: OpeningSceneNode, edge: Exclude<HingeEdge, 'jamb'>): HingeMotion {
  const headHeight = Math.min(opening.sillHeight + opening.height, wallTopOf(opening))
  const height = edge === 'head' ? headHeight : opening.sillHeight
  const pivot = planToWorld({ x: opening.center.x, y: opening.center.y }, height)
  const facingSign = opening.orientation.facing === 'negative' ? -1 : 1
  const edgeSense = edge === 'head' ? -1 : 1
  return {
    kind: 'hinge',
    edge,
    pivot,
    // Plan north (+y) maps to world -Z, so the along-wall axis Z negates along.y.
    // `0 - along.y` rather than `-along.y` keeps an axis-aligned wall's Z a clean +0.
    axis: { x: opening.along.x, y: 0, z: 0 - opening.along.y },
    // Orientation-preserving axis map: as with the jamb hinge, the world rotation
    // sign flips relative to the old mirrored map to keep the sash cranking toward
    // the side its facing names.
    openAngle: -QUARTER_TURN_RAD * facingSign * edgeSense,
    partId: REPRESENTATIVE_PART,
    partCount: SINGLE_PART,
  }
}

/** A slide one opening width along the wall, in the opening's along direction. */
function alongWallSlide(opening: OpeningSceneNode, partCount: number): SlideMotion {
  return {
    kind: 'slide',
    axis: 'along-wall',
    travel: {
      x: opening.along.x * opening.width,
      y: 0,
      // Plan north (+y) maps to world -Z, so the along-wall travel Z negates along.y.
      // `0 - ...` rather than negation keeps an axis-aligned wall's Z a clean +0.
      z: 0 - opening.along.y * opening.width,
    },
    partId: REPRESENTATIVE_PART,
    partCount,
  }
}

/**
 * A rise of the lower sash, meeting rail included, until its top meets the head, or the top of
 * the wall where that is lower. The lower sash sits one meeting-rail half-width above the middle
 * of the opening, so under the head it rises half the height less that half-width. The rise stops
 * at zero: a window no higher than its sash frame, or one whose lower sash already reaches the top
 * of the wall, has no room to open, and a negative rise would move the sash down out of the frame
 * at the sill.
 */
function lowerSashRise(opening: OpeningSceneNode): SlideMotion {
  const wallTopAboveSill = wallTopOf(opening) - opening.sillHeight
  const roomUnderWallTop = Math.max(0, wallTopAboveSill - meetingRailTopMm(opening.height))
  return verticalSlide('lower', Math.min(sashTravelMm(opening.height), roomUnderWallTop))
}

/** Millimeters up from a hung window's bottom to the top of its meeting rail, capped at the head. */
export function meetingRailTopMm(heightMm: number): number {
  return Math.min(heightMm, heightMm / 2 + SASH_FRAME_WIDTH_MM / 2)
}

/** Millimeters between the top of a hung window's meeting rail and the head. */
function sashTravelMm(heightMm: number): number {
  return heightMm - meetingRailTopMm(heightMm)
}

/** The upper sash slides down by its full travel, which the top of the wall does not limit. */
function upperSashLowering(opening: OpeningSceneNode): SlideMotion {
  return verticalSlide('upper', 0 - sashTravelMm(opening.height))
}

/** A slide of one sash up (positive travel) or down, in millimeters. */
function verticalSlide(partId: HungSash, travelY: number): SlideMotion {
  return {
    kind: 'slide',
    axis: 'vertical',
    travel: { x: 0, y: travelY, z: 0 },
    partId,
    partCount: SINGLE_PART,
  }
}
