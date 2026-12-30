import { midpoint } from '../geometry/point'
import { polygonArea } from '../geometry/polygon'
import { projectOntoPath, type WallPath } from '../geometry/wall-path'
import type { FinishRegionScope, WallFaceId } from '../model/finish-regions'
import type {
  FloorPlanGeometry,
  NetworkEdge,
  NetworkWall,
  PlanRoom,
  WallNetwork,
} from '../topology/floor-plan-geometry'
import { getOrCreate } from '../topology/get-or-create'
import { edgesByWallId } from '../topology/wall-face-records'
import {
  isScopeOnStory,
  roomOfScope,
  sidesOfScope,
  type FinishRegionInput,
} from './finish-region-covers'
import { visibleStretches, type WallSideStretch } from './visible-wall-stretches'
import { roofedRoomBeside, roofedRoomFinder, wallPieces } from './wall-pieces'

/** The wall side that a person comes to next. */
interface FaceNeighbor {
  face: WallFaceId
  /**
   * The end of the neighbor that meets this side. Absent when the neighbor is met between its own
   * ends, as where a stub or a garden wall joins it, or a bay opens from it.
   */
  end?: 'start' | 'end'
}

/** One wall side of a scope, with the side that a person comes to next at each of its ends. */
export interface ScopeFace {
  face: WallFaceId
  /** At the start of the wall. Absent at a free end, and where no face of the scope meets it. */
  atStart?: FaceNeighbor
  /** At the end of the wall. */
  atEnd?: FaceNeighbor
}

/** One side of a wall edge, as a person passes it who goes around with the walls on the right. */
interface Passage {
  edge: NetworkEdge
  side: WallFaceId['side']
}

/** A passage that a person sees, with its ends along the wall. */
interface VisiblePassage extends Passage, WallSideStretch {}

/** The visible passages by the roofed room they face, in wall order. Those outdoors have none. */
type StoryPassages = ReadonlyMap<PlanRoom | undefined, readonly VisiblePassage[]>

/** A visible stretch of a wall side, with those that a person passes before and after it. */
export interface StretchInWalk {
  stretch: WallSideStretch
  /** Undefined at a free end of the wall. */
  before: WallSideStretch | undefined
  after: WallSideStretch | undefined
}

/** The passages of one way around, the last one followed by the first. */
type Contour = readonly Passage[]

/** What a person passes in a scope: only the passages that are visible and face it. */
interface ScopeWalk {
  contours: readonly Contour[]
  passagesAlong: (face: WallFaceId) => readonly Passage[]
}

const SIDES = ['left', 'right'] as const

const passagesByGeometry = new WeakMap<FloorPlanGeometry, StoryPassages>()

function isSamePassage(one: Passage, other: Passage): boolean {
  return one.edge === other.edge && one.side === other.side
}

function passageKey({ edge, side }: Passage): string {
  return `${edge.index} ${side}`
}

function isOnFace({ edge, side }: Passage, face: WallFaceId): boolean {
  return edge.wallId === face.wallId && side === face.side
}

/** The visible passages of each roofed room of the story, and those outdoors under no room. */
function passagesOfStory(geometry: FloorPlanGeometry): StoryPassages {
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
      const onSide = pieces.map((piece) => ({
        ...piece,
        side,
        room: roofedRoomBeside(piece, side, roofedRoomAt),
      }))
      return side === 'left' ? onSide : onSide.reverse()
    })
  })
  const byRoom = new Map<PlanRoom | undefined, VisiblePassage[]>()
  for (const passage of visibleStretches(geometry, stretches)) {
    const ofRoom = byRoom.get(passage.room) ?? []
    ofRoom.push(passage)
    byRoom.set(passage.room, ofRoom)
  }
  return byRoom
}

/**
 * The visible passages of the scope in wall order, those of one face in the order of the walk.
 * The walk over the walls is kept for each plan geometry, because each ceiling region reads it.
 */
function passagesOfScope(
  geometry: FloorPlanGeometry,
  scope: FinishRegionScope,
): readonly VisiblePassage[] {
  const ofStory = getOrCreate(passagesByGeometry, geometry, () => passagesOfStory(geometry))
  // No room outdoors, and a room open to the sky has no passages under its own name.
  return ofStory.get(roomOfScope(geometry, scope)) ?? []
}

/**
 * The passages along a face in the order of the walk. Those of the facets of a bay stand in for the
 * stretch that the bay opens, so a face reaches its ends also where the bay does.
 */
function passagesAlongFace(
  { walls }: WallNetwork,
  passages: readonly Passage[],
  { wallId, side }: WallFaceId,
): Passage[] {
  const { path: wallPath } = walls.find(({ id }) => id === wallId) as NetworkWall
  const placed = ({ start, end }: WallPath, passage: Passage) => ({
    passage,
    alongMm: projectOntoPath(wallPath, midpoint(start, end)).along,
  })
  const own = passages
    .filter((passage) => isOnFace(passage, { wallId, side }))
    .map((passage) => placed(passage.edge.path, passage))
  // The edges of one facet share its place, because a facet square to the wall has no length along it.
  const ofFacets = walls
    .filter(({ hostWallId }) => hostWallId === wallId)
    .flatMap(({ id, path }) =>
      passages
        .filter((passage) => isOnFace(passage, { wallId: id, side }))
        .map((passage) => placed(path, passage)),
    )
  const direction = side === 'left' ? 1 : -1
  return [...own, ...ofFacets]
    .sort((one, other) => direction * (one.alongMm - other.alongMm))
    .map(({ passage }) => passage)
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

/** The ways around, less the passages that are not among the visible ones. */
function visibleContours<Visible extends Passage>(
  contours: readonly Contour[],
  passages: readonly Visible[],
): Visible[][] {
  const visible = new Map(passages.map((passage) => [passageKey(passage), passage]))
  return contours.map((contour) =>
    contour.flatMap((passage) => visible.get(passageKey(passage)) ?? []),
  )
}

/** The passage one step along the contour. None at a free end, where the same edge follows. */
function passageBeside<Walked extends Passage>(
  contour: readonly Walked[],
  index: number,
  step: 1 | -1,
): Walked | undefined {
  const next = contour.at((index + step) % contour.length) as Walked
  return next.edge === contour[index]?.edge ? undefined : next
}

/** The visible stretches of the scope, less those over the mouth of a bay, which have no wall. */
export function stretchesInWalk(
  geometry: FloorPlanGeometry,
  scope: FinishRegionScope,
): StretchInWalk[] {
  const passages = passagesOfScope(geometry, scope)
  const contours = contoursThrough(geometry.network, passages, () => true)
  return visibleContours(contours, passages).flatMap((contour) =>
    contour.map((stretch, index) => ({
      stretch,
      before: passageBeside(contour, index, -1),
      after: passageBeside(contour, index, 1),
    })),
  )
}

/** The face one step along the contour. */
function neighborOf(
  { contours, passagesAlong }: ScopeWalk,
  passage: Passage,
  step: 1 | -1,
): FaceNeighbor | undefined {
  const isHere = (other: Passage): boolean => isSamePassage(other, passage)
  const contour = contours.find((candidate) => candidate.some(isHere)) as Contour
  const next = passageBeside(contour, contour.findIndex(isHere), step)
  if (next === undefined) return undefined
  const face = { wallId: next.edge.wallId, side: next.side }
  const outermost = passagesAlong(face).at(step === 1 ? 0 : -1) as Passage
  if (!isSamePassage(next, outermost)) return { face }
  const meetsAtStart = (next.side === 'left') === (step === 1)
  return { face, end: meetsAtStart ? 'start' : 'end' }
}

function withNeighbors(walk: ScopeWalk, face: WallFaceId): ScopeFace {
  const along = walk.passagesAlong(face)
  const [first, last] = [along.at(0), along.at(-1)]
  // The side of a wall toward its own bay has no edge.
  if (first === undefined || last === undefined) return { face }
  const before = neighborOf(walk, first, -1)
  const after = neighborOf(walk, last, 1)
  const [atStart, atEnd] = face.side === 'left' ? [before, after] : [after, before]
  return { face, ...(atStart && { atStart }), ...(atEnd && { atEnd }) }
}

/** Each wall side of the scope once, in order around it. */
export function scopeFaces(input: FinishRegionInput, scope: FinishRegionScope): ScopeFace[] {
  const { geometry } = input
  const { network } = geometry
  if (!isScopeOnStory(geometry, scope)) return []
  const sides = sidesOfScope(input, scope)
  const inWallOrder = passagesOfScope(geometry, scope)
  // In the order of the faces, because the first of them can have only the edges of its bay.
  const passages = [
    ...new Set(sides.flatMap((side) => passagesAlongFace(network, inWallOrder, side))),
  ]
  const contours = contoursThrough(network, passages, () => true)
  const walk: ScopeWalk = {
    contours: visibleContours(contours, passages),
    passagesAlong: (face) => passagesAlongFace(network, passages, face),
  }
  const faces = sides.map(({ wallId, side }) => withNeighbors(walk, { wallId, side }))
  const placedFaces = faces.map((face) => ({
    face,
    keysAlong: new Set(walk.passagesAlong(face.face).map(passageKey)),
  }))
  const facesAlong = (walked: readonly Contour[]): ScopeFace[] =>
    walked.flat().flatMap((passage) => {
      const key = passageKey(passage)
      return placedFaces.filter(({ keysAlong }) => keysAlong.has(key)).map(({ face }) => face)
    })
  const joined = facesAlong(contours).filter(({ atStart, atEnd }) => atStart ?? atEnd)
  // A set keeps the first place of each face, so the faces with no neighbor come last.
  return [
    ...new Set([...facesAlong(loopsOfScope(network, passages, contours)), ...joined, ...faces]),
  ]
}
