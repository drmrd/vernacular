import { polygonArea } from '../geometry/polygon'
import type { FinishRegionScope, WallFaceId } from '../model/finish-regions'
import type { FloorPlanGeometry, NetworkEdge, WallNetwork } from '../topology/floor-plan-geometry'
import { edgesByWallId } from '../topology/wall-face-records'
import {
  isScopeOnStory,
  roomOfScope,
  sidesOfScope,
  type FinishRegionInput,
} from './finish-region-covers'
import { visibleStretches } from './visible-wall-stretches'
import { roofedRoomBeside, roofedRoomFinder, wallPieces } from './wall-pieces'

/** The wall side that a person comes to next, and the end of it that meets the side before it. */
interface FaceNeighbor {
  face: WallFaceId
  end: 'start' | 'end'
}

/** One wall side of a scope, with the side that a person comes to next at each of its ends. */
export interface ScopeFace {
  face: WallFaceId
  /** At the start of the wall. Absent at a free end, and where no face of the scope meets it. */
  atStart?: FaceNeighbor
  /** At the end of the wall. `end` is the end of the neighbor that meets this one. */
  atEnd?: FaceNeighbor
}

/** One side of a wall edge, as a person passes it who goes around with the walls on the right. */
interface Passage {
  edge: NetworkEdge
  side: WallFaceId['side']
}

/** The passages of one way around, the last one followed by the first. */
type Contour = readonly Passage[]

const SIDES = ['left', 'right'] as const

function isSamePassage(one: Passage, other: Passage): boolean {
  return one.edge === other.edge && one.side === other.side
}

function passageKey({ edge, side }: Passage): string {
  return `${edge.index} ${side}`
}

function isOnFace({ edge, side }: Passage, face: WallFaceId): boolean {
  return edge.wallId === face.wallId && side === face.side
}

/** The visible passages of the scope in wall order, those of one face in the order of the walk. */
function passagesOfScope(geometry: FloorPlanGeometry, scope: FinishRegionScope): Passage[] {
  // Absent outdoors, as the roofed room beside an outdoor face is.
  const room = roomOfScope(geometry, scope)
  const edgesOfWall = edgesByWallId(geometry.network.edges)
  const roofedRoomAt = roofedRoomFinder(geometry)
  const stretches = geometry.network.walls.flatMap((wall) => {
    const edges = edgesOfWall.get(wall.id) ?? []
    const pieces = wallPieces(geometry, wall, edges).map((piece, index) => ({
      ...piece,
      wallId: wall.id,
      edge: edges[index] as NetworkEdge,
    }))
    return SIDES.flatMap((side) => {
      const inScope = pieces
        .filter((piece) => roofedRoomBeside(piece, side, roofedRoomAt) === room)
        .map((piece) => ({ ...piece, side }))
      return side === 'left' ? inScope : [...inScope].reverse()
    })
  })
  return visibleStretches(geometry, stretches)
}

/** The passage that follows at the junction ahead, among the edges that `isWalked` lets through. */
function passageAfter(
  { edges, fans }: WallNetwork,
  { edge, side }: Passage,
  isWalked: (edge: NetworkEdge) => boolean,
): Passage {
  const junction = side === 'left' ? edge.to : edge.from
  const fan = (fans.get(junction) as readonly number[])
    .map((index) => edges[index] as NetworkEdge)
    .filter(isWalked)
  // The fan is counterclockwise, so the edge before this one is the next one on its own side.
  const next = fan.at(fan.indexOf(edge) - 1) as NetworkEdge
  return { edge: next, side: next.from === junction ? 'left' : 'right' }
}

/** Each way around that holds one of the passages, once, from the first of them that it holds. */
function contoursThrough(
  network: WallNetwork,
  passages: readonly Passage[],
  isWalked: (edge: NetworkEdge) => boolean,
): Contour[] {
  const walked = new Set<string>()
  return passages.reduce<Contour[]>((contours, start) => {
    if (walked.has(passageKey(start))) return contours
    const contour = [start]
    let next = passageAfter(network, start, isWalked)
    while (!isSamePassage(next, start)) {
      contour.push(next)
      next = passageAfter(network, next, isWalked)
    }
    for (const passage of contour) walked.add(passageKey(passage))
    return [...contours, contour]
  }, [])
}

function enclosedArea(contour: Contour): number {
  const corners = contour.map(({ edge, side }) => edge.path[side === 'left' ? 'start' : 'end'])
  return Math.abs(polygonArea(corners))
}

/**
 * The ways around the scope without the walls that stand in it with both sides on one contour,
 * such as a stub. The one around the most ground comes first: the outline of a room comes before a
 * ring inside it, and the outside of a house before its courtyard.
 */
function loopsOfScope(
  network: WallNetwork,
  passages: readonly Passage[],
  contours: readonly Contour[],
): Contour[] {
  const edgesPassedTwice = new Set(
    contours.flatMap((contour) =>
      contour
        .filter(({ edge, side }) =>
          contour.some((other) => other.edge === edge && other.side !== side),
        )
        .map(({ edge }) => edge),
    ),
  )
  const isWalked = (edge: NetworkEdge): boolean => !edgesPassedTwice.has(edge)
  const onLoops = passages.filter(({ edge }) => isWalked(edge))
  const loops = contoursThrough(network, onLoops, isWalked)
  const largest = Math.max(...loops.map(enclosedArea))
  const isOutline = (loop: Contour): boolean => enclosedArea(loop) === largest
  return [...loops.filter(isOutline), ...loops.filter((loop) => !isOutline(loop))]
}

/** The face one step along the contour. None at a free end, where the same edge follows. */
function neighborOf(
  contours: readonly Contour[],
  passage: Passage,
  step: 1 | -1,
): FaceNeighbor | undefined {
  const isHere = (other: Passage): boolean => isSamePassage(other, passage)
  const contour = contours.find((candidate) => candidate.some(isHere)) as Contour
  const { edge, side } = contour.at((contour.findIndex(isHere) + step) % contour.length) as Passage
  if (edge === passage.edge) return undefined
  const meetsAtStart = (side === 'left') === (step === 1)
  return { face: { wallId: edge.wallId, side }, end: meetsAtStart ? 'start' : 'end' }
}

function withNeighbors(
  face: WallFaceId,
  passages: readonly Passage[],
  contours: readonly Contour[],
): ScopeFace {
  const onFace = passages.filter((passage) => isOnFace(passage, face))
  const [first, last] = [onFace.at(0), onFace.at(-1)]
  // A side along an open stretch of a bay has no edge.
  if (first === undefined || last === undefined) return { face }
  const before = neighborOf(contours, first, -1)
  const after = neighborOf(contours, last, 1)
  const [atStart, atEnd] = face.side === 'left' ? [before, after] : [after, before]
  return { face, ...(atStart && { atStart }), ...(atEnd && { atEnd }) }
}

/** Each wall side of the scope once, in order around it. */
export function scopeFaces(input: FinishRegionInput, scope: FinishRegionScope): ScopeFace[] {
  const { geometry } = input
  const { network } = geometry
  if (!isScopeOnStory(geometry, scope)) return []
  const passages = passagesOfScope(geometry, scope)
  const contours = contoursThrough(network, passages, () => true)
  const visible = new Set(passages.map(passageKey))
  const visibleContours = contours.map((contour) =>
    contour.filter((passage) => visible.has(passageKey(passage))),
  )
  const faces = sidesOfScope(input, scope).map(({ wallId, side }) =>
    withNeighbors({ wallId, side }, passages, visibleContours),
  )
  const facesAlong = (walked: readonly Contour[]): ScopeFace[] =>
    walked.flat().flatMap((passage) => faces.filter(({ face }) => isOnFace(passage, face)))
  const joined = facesAlong(contours).filter(({ atStart, atEnd }) => atStart ?? atEnd)
  // A set keeps the first place of each face, so the faces with no neighbor come last.
  return [
    ...new Set([...facesAlong(loopsOfScope(network, passages, contours)), ...joined, ...faces]),
  ]
}
