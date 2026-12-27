import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, shift, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import type { SillOrLintelPart } from '../registries/sills-and-lintels'
import type { OpeningFillExtent } from './opening-fill'
import { openingStoneChoice, type OpeningStoneChoice, type StoneSize } from './opening-stone-choice'
import type { OpeningSceneNode } from './scene-graph'

/**
 * One stone as a box in the frame of its opening: `along` from the center of the opening along
 * the wall, `up` from the floor line, and `across` from the centerline of the wall along the
 * normal of the opening. All in millimeters.
 */
export interface OpeningStone {
  readonly part: SillOrLintelPart
  readonly along: OpeningFillExtent
  readonly up: OpeningFillExtent
  readonly across: OpeningFillExtent
}

/** What the wall allows around one opening. */
export interface OpeningStoneSite {
  /** The side of the wall that takes the stones; `left` is the side the normal points to. */
  readonly side: 'left' | 'right'
  /** The ends of the outdoor face, along the wall from the center of the opening. */
  readonly reach: OpeningFillExtent
  /** The lowest top of the wall above the opening, up from the floor line. */
  readonly topMm: number
  /** The other openings of the same host wall. */
  readonly neighbors: readonly OpeningSceneNode[]
}

/** A lintel that the wall top leaves less than this share of its height is left out. */
const SMALLEST_LINTEL_SHARE = 0.5

const STONE_PARTS: readonly SillOrLintelPart[] = ['sill', 'lintel']

/** The part that two extents share; its length is negative when they lie apart. */
function sharedExtent(a: OpeningFillExtent, b: OpeningFillExtent): OpeningFillExtent {
  return { min: Math.max(a.min, b.min), max: Math.min(a.max, b.max) }
}

function hasLength(extent: OpeningFillExtent): boolean {
  return extent.max - extent.min > LENGTH_TOLERANCE_MM
}

function overlap(a: OpeningFillExtent, b: OpeningFillExtent): boolean {
  return hasLength(sharedExtent(a, b))
}

/** Where the void of `other` lies along the wall, from the center of `node`. */
function voidAlong(other: OpeningSceneNode, node: OpeningSceneNode): OpeningFillExtent {
  const place = dot(subtract(other.center, node.center), node.along)
  return { min: place - other.width / 2, max: place + other.width / 2 }
}

function voidUp(node: OpeningSceneNode): OpeningFillExtent {
  return { min: node.sillHeight, max: node.sillHeight + node.height }
}

/** The stretch of wall on this opening's side of the middle of the gap to a void beside it. */
function upToMiddleOfGap(own: OpeningFillExtent, beside: OpeningFillExtent): OpeningFillExtent {
  return beside.max > own.max
    ? { min: -Infinity, max: (own.max + beside.min) / 2 }
    : { min: (beside.max + own.min) / 2, max: Infinity }
}

function acrossExtent(
  hostThickness: number,
  projection: number,
  side: OpeningStoneSite['side'],
): OpeningFillExtent {
  const face = hostThickness / 2
  const front = face + projection
  return side === 'left' ? { min: face, max: front } : { min: -front, max: -face }
}

/** The height of a stone before the wall cuts it: below the opening or above its head. */
function plainUp(
  node: OpeningSceneNode,
  part: SillOrLintelPart,
  height: number,
): OpeningFillExtent {
  const { min: bottom, max: head } = voidUp(node)
  return part === 'sill' ? { min: bottom - height, max: bottom } : { min: head, max: head + height }
}

/**
 * The height of the void of an opening together with its sill and its lintel. A part that
 * follows the cladding counts as stone.
 */
function voidAndStonesUp(node: OpeningSceneNode): OpeningFillExtent {
  const { min: bottom, max: head } = voidUp(node)
  const { sill, lintel } = openingStoneChoice(node, true)
  return { min: bottom - (sill?.height ?? 0), max: head + (lintel?.height ?? 0) }
}

/** Whether the void of `other` lies clear of this opening's along the wall. */
function isBeside(other: OpeningSceneNode, node: OpeningSceneNode): boolean {
  return !overlap(voidAlong(other, node), voidAlong(node, node))
}

/** Whether a neighbor lies above or below the opening within the band `up`. */
function isBlockedByNeighbor(
  node: OpeningSceneNode,
  up: OpeningFillExtent,
  neighbors: readonly OpeningSceneNode[],
): boolean {
  return neighbors.some((other) => !isBeside(other, node) && overlap(voidUp(other), up))
}

/**
 * The stretches along the wall that the neighbors beside the opening leave to its stone, which
 * lies at the height `up`. A neighbor counts with both of its stones, so that two stones that
 * would share space meet halfway.
 */
function stretchesBesideNeighbors(
  node: OpeningSceneNode,
  up: OpeningFillExtent,
  neighbors: readonly OpeningSceneNode[],
): OpeningFillExtent[] {
  const own = voidAlong(node, node)
  return neighbors
    .filter((other) => isBeside(other, node) && overlap(voidAndStonesUp(other), up))
    .map((other) => upToMiddleOfGap(own, voidAlong(other, node)))
}

/** The one stone of a part, or none where the wall leaves no room for it. */
function stoneOfPart(
  node: OpeningSceneNode,
  { part, size }: { part: SillOrLintelPart; size: StoneSize },
  site: OpeningStoneSite,
): OpeningStone[] {
  const plain = plainUp(node, part, size.height)
  if (isBlockedByNeighbor(node, plain, site.neighbors)) return []

  const halfLength = node.width / 2 + size.extension
  const stretches = stretchesBesideNeighbors(node, plain, site.neighbors)
  const along = [site.reach, ...stretches].reduce(sharedExtent, {
    min: -halfLength,
    max: halfLength,
  })
  const up = part === 'sill' ? plain : { min: plain.min, max: Math.min(plain.max, site.topMm) }
  if (!hasLength(along) || up.max - up.min < size.height * SMALLEST_LINTEL_SHARE) return []
  return [{ part, along, up, across: acrossExtent(node.hostThickness, size.projection, site.side) }]
}

/** The stones of an opening, the sill first; a part that the wall leaves no room for is left out. */
export function openingStoneBoxes(
  node: OpeningSceneNode,
  choice: OpeningStoneChoice,
  site: OpeningStoneSite,
): OpeningStone[] {
  return STONE_PARTS.flatMap((part) => {
    const size = choice[part]
    return size === undefined ? [] : stoneOfPart(node, { part, size }, site)
  })
}

/**
 * The outline of a stone on the plan, as four points: at the face of the wall at one end, out
 * by the projection, along to the other end, and back to the face. It is open at the face.
 */
export function openingStoneOutline(node: OpeningSceneNode, stone: OpeningStone): Point[] {
  const { along, across } = stone
  const [face, front] = across.min > 0 ? [across.min, across.max] : [across.max, across.min]
  const cornerAt = (alongMm: number, acrossMm: number): Point =>
    shift(shift(node.center, node.along, alongMm), node.normal, acrossMm)
  return [
    cornerAt(along.min, face),
    cornerAt(along.min, front),
    cornerAt(along.max, front),
    cornerAt(along.max, face),
  ]
}
