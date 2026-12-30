import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import type { SillOrLintelPart } from '../registries/sills-and-lintels'
import type { OpeningFillExtent } from './opening-fill'
import { outlineFromFace } from './opening-outline'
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
  /**
   * Set where a roof lowers the stone, whose top is then at the height of the roofing itself: the
   * stretches along the wall where the roofing lies on that top or a few millimeters above it. A
   * stretch can be a single place, as at the low end of a rake.
   */
  readonly underRoof?: readonly OpeningFillExtent[]
}

/** The roofs over one stone. */
export interface RoofOverStone {
  /** The lowest that a roof is over the stone, up from the floor line; Infinity where none is. */
  readonly lowestMm: number
  /** The stretches along the wall where a roof is that low, or a few millimeters higher. */
  readonly lowestAlong: readonly OpeningFillExtent[]
  /** The stretches along the wall where a roof is lower than a height up from the floor line. */
  readonly stretchesBelow: (heightMm: number) => readonly OpeningFillExtent[]
}

/** What the wall allows around one opening. */
export interface OpeningStoneSite {
  /** The side of the wall that takes the stones; `left` is the side the normal points to. */
  readonly side: 'left' | 'right'
  /** The ends of the outdoor face, along the wall from the center of the opening. */
  readonly reach: OpeningFillExtent
  /** The flat top of the wall above the opening, up from the floor line. */
  readonly topMm: number
  /** The roofs over a stone; absent where none can be lower than the flat top. */
  readonly roofOver?: (stone: Pick<OpeningStone, 'along' | 'across'>) => RoofOverStone
  /** The other openings of the same host wall. */
  readonly neighbors: readonly OpeningSceneNode[]
}

/** A stone that the wall or a roof leaves less than this share of its height is left out. */
const SMALLEST_SHARE = 0.5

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

/** Where a stone leaves the face of its wall and where it ends, both across from the centerline. */
export function faceAndFrontOf(across: OpeningFillExtent): readonly [number, number] {
  return across.min > 0 ? [across.min, across.max] : [across.max, across.min]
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

/**
 * The length of a lintel without the ends where a roof is lower than the least top. The lintel still
 * covers the opening, so a low stretch that reaches past a jamb takes the end only up to that jamb.
 */
function withoutLowEnds(
  node: OpeningSceneNode,
  lintel: Pick<OpeningStone, 'along' | 'across'>,
  { site, leastTopMm }: { site: OpeningStoneSite; leastTopMm: number },
): OpeningFillExtent {
  if (site.roofOver === undefined) return lintel.along
  const opening = voidAlong(node, node)
  return site
    .roofOver(lintel)
    .stretchesBelow(leastTopMm)
    .map((low) =>
      low.max > opening.max
        ? { min: -Infinity, max: Math.max(low.min, opening.max) }
        : { min: Math.min(low.max, opening.min), max: Infinity },
    )
    .reduce(sharedExtent, lintel.along)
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
  const fullAlong = [site.reach, ...stretches].reduce(sharedExtent, {
    min: -halfLength,
    max: halfLength,
  })
  if (!hasLength(fullAlong)) return []
  const across = acrossExtent(node.hostThickness, size.projection, site.side)
  const leastTopMm = plain.min + size.height * SMALLEST_SHARE
  const along =
    part === 'lintel'
      ? withoutLowEnds(node, { along: fullAlong, across }, { site, leastTopMm })
      : fullAlong
  const topUnderWall = Math.min(plain.max, site.topMm)
  const roof = site.roofOver?.({ along, across })
  const isLowered = roof !== undefined && roof.lowestMm < topUnderWall
  const up = { min: plain.min, max: isLowered ? roof.lowestMm : topUnderWall }
  if (leastTopMm - up.max > LENGTH_TOLERANCE_MM) return []
  return [{ part, along, up, across, ...(isLowered && { underRoof: roof.lowestAlong }) }]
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

/** The outline of a stone on the plan, out from the face of the wall by its projection. */
export function openingStoneOutline(
  node: OpeningSceneNode,
  stone: Pick<OpeningStone, 'along' | 'across'>,
): Point[] {
  const { along, across } = stone
  const [faceMm, frontMm] = faceAndFrontOf(across)
  return outlineFromFace(node, along, { faceMm, frontMm })
}
