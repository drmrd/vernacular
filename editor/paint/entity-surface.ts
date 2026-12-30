import {
  BAY_KIND_ID,
  CHIMNEY_NODE_PREFIX,
  PORCH_NODE_PREFIX,
  ROOF_NODE_PREFIX,
  ROOM_ID_PREFIX,
  WALL_NODE_PREFIX,
  facetWallId,
  facetWallIdPrefix,
  isRoomSurface,
  roomSurfaceRef,
  surfaceKey,
  type PorchSurfaceRef,
  type RoomSceneNode,
  type RoomSurfaceKind,
  type SceneGraph,
  type SurfaceRef,
  type WallSceneNode,
} from '../../core'
import { isAreaOfRoom, isAreaOfWalls, roomWallsOfArea } from './area-paint-target'
import {
  indoorPaintTarget,
  isRoomWallsOfWalls,
  startSurfaceTowardRoom,
} from './indoor-paint-target'
import {
  isStoryExteriorOfWalls,
  outdoorPaintTarget,
  type PaintTargetScene,
} from './outdoor-paint-target'
import { drawnGableWallOf, type GableWallRef } from './shown-gable-treatment'

export type { PaintTargetScene }

/** The start of the node id of a bay, `bay:<bayId>`. */
const BAY_NODE_PREFIX = `${BAY_KIND_ID}:`

/** What a selection change does to the active paint surface. */
export type PaintTargetChange =
  | { kind: 'keep' }
  | { kind: 'select'; surface: SurfaceRef }
  | { kind: 'clear' }

/**
 * The paint target a selection implies. One selected wall that stands outdoors targets the outside of
 * its story while that story has no cladding, or else an outdoor face of its own. Any other wall
 * targets the walls of the room on its left, or its left face when that has a finish of its own or
 * faces no room. One selected bay follows the same rule with the faces of its facets. One
 * selected room targets as `roomPaintTarget` says, one selected roof targets the whole roof unless a
 * surface of it is already the target, one selected chimney stack targets its one surface, one
 * selected porch targets its deck unless a surface of it is already the target, and any other single
 * entity has no paintable face, so the target is cleared. An empty or multiple selection clears the
 * target too, because no inspector then shows it. A surface that already belongs to the selected
 * entity is kept, but a wall that is newly selected keeps the walls of a room that it faces only
 * when a side of it toward that room has no finish of its own. When each such side has one, the wall
 * targets the first of them. For a newly selected wall, an area that is only on the ceiling of a
 * room counts as the walls of that room. While a wall, a bay, or a room stays selected, a surface of
 * its whole story is kept too.
 */
export function paintTargetForSelection(
  selectedIds: ReadonlySet<string>,
  active: SurfaceRef | null,
  scene: PaintTargetScene,
): PaintTargetChange {
  const [entityId] = selectedIds
  if (selectedIds.size !== 1 || entityId === undefined) {
    return { kind: 'clear' }
  }
  if (scene.selectedBefore === entityId && isActiveOfSelection(active, selectedIds, scene)) {
    return { kind: 'keep' }
  }
  const wallId = wallIdOf(entityId)
  if (wallId !== null) {
    return wallPaintTarget(wallId, active, scene)
  }
  if (entityId.startsWith(ROOM_ID_PREFIX)) {
    return roomPaintTarget(entityId, active, scene)
  }
  if (entityId.startsWith(BAY_NODE_PREFIX)) {
    return bayPaintTarget(entityId.slice(BAY_NODE_PREFIX.length), active, scene)
  }
  return paintTargetOfOneBody(entityId, active)
}

/** The target of a roof, a chimney stack, or a porch, which depends on nothing around it. */
function paintTargetOfOneBody(entityId: string, active: SurfaceRef | null): PaintTargetChange {
  if (entityId.startsWith(ROOF_NODE_PREFIX)) {
    return roofPaintTarget(entityId.slice(ROOF_NODE_PREFIX.length), active)
  }
  if (entityId.startsWith(CHIMNEY_NODE_PREFIX)) {
    return chimneyPaintTarget(entityId.slice(CHIMNEY_NODE_PREFIX.length), active)
  }
  if (entityId.startsWith(PORCH_NODE_PREFIX)) {
    return porchPaintTarget(entityId.slice(PORCH_NODE_PREFIX.length), active)
  }
  return { kind: 'clear' }
}

function isActiveOfSelection(
  active: SurfaceRef | null,
  selectedIds: ReadonlySet<string>,
  { graph, finishRegions }: PaintTargetScene,
): boolean {
  return active !== null && isSurfaceOfSelection(active, selectedIds, { ...graph, finishRegions })
}

/** Keeps a target that is already a surface of the entity, or else selects the entity's default one. */
function keepOwnOrSelect(activeIsOwn: boolean, surface: SurfaceRef): PaintTargetChange {
  return activeIsOwn ? { kind: 'keep' } : { kind: 'select', surface }
}

function roofPaintTarget(roofId: string, active: SurfaceRef | null): PaintTargetChange {
  const activeIsOwn = active !== null && 'roofId' in active && active.roofId === roofId
  return keepOwnOrSelect(activeIsOwn, { kind: 'roof-plane', roofId })
}

function chimneyPaintTarget(chimneyId: string, active: SurfaceRef | null): PaintTargetChange {
  const activeIsOwn = active?.kind === 'chimney' && active.chimneyId === chimneyId
  return keepOwnOrSelect(activeIsOwn, { kind: 'chimney', chimneyId })
}

function porchPaintTarget(porchId: string, active: SurfaceRef | null): PaintTargetChange {
  return keepOwnOrSelect(isSurfaceOfPorch(active, porchId), { kind: 'porch-floor', porchId })
}

/** A selected bay keeps a face of any of its facets, as picked in 3D, or else has the target of its
 *  facets outdoors, or the left face of its first facet when it has none outdoors. */
function bayPaintTarget(
  bayId: string,
  active: SurfaceRef | null,
  scene: PaintTargetScene,
): PaintTargetChange {
  const facets = facetsOfBay(bayId, scene.graph.walls)
  const target = outdoorPaintTarget(facets, scene) ?? leftFaceOf(facetWallId(bayId, 0))
  return keepOwnOrSelect(
    active !== null && (isFacetFaceOfBay(active, bayId) || isSameSurface(active, target)),
    target,
  )
}

function facetsOfBay(bayId: string, walls: readonly WallSceneNode[]): readonly WallSceneNode[] {
  const facetNodeIdPrefix = `${WALL_NODE_PREFIX}${facetWallIdPrefix(bayId)}`
  return walls.filter((wall) => wall.id.startsWith(facetNodeIdPrefix))
}

function isSameSurface(one: SurfaceRef, other: SurfaceRef): boolean {
  return surfaceKey(one) === surfaceKey(other)
}

/** Whether a surface is a face of a facet of the bay `bayId`. */
export function isFacetFaceOfBay(surface: SurfaceRef, bayId: string): boolean {
  return surface.kind === 'wall-face' && surface.wallId.startsWith(facetWallIdPrefix(bayId))
}

/** A newly selected wall keeps either of its faces, and an area with a part on the walls of a room
 *  that it faces or on its outside. When the walls of a room that it faces are the target, or an area
 *  that is only on the ceiling of that room, its target stays toward that room. Otherwise its target
 *  is outdoors, or indoors when it has no outdoor face, or its left face when it has neither. */
function wallPaintTarget(
  wallId: string,
  active: SurfaceRef | null,
  scene: PaintTargetScene,
): PaintTargetChange {
  const wallNodeId = `${WALL_NODE_PREFIX}${wallId}`
  const walls = scene.graph.walls.filter((wall) => wall.id === wallNodeId)
  const [firstWall] = walls
  const target =
    (active &&
      firstWall &&
      startSurfaceTowardRoom(roomWallsOfArea(active, scene), firstWall, scene)) ??
    outdoorPaintTarget(walls, scene) ??
    (firstWall && indoorPaintTarget(firstWall, scene)) ??
    leftFaceOf(wallId)
  return keepOwnOrSelect(
    active !== null &&
      (isSurfaceOfEntity(active, wallNodeId) ||
        isSameSurface(active, target) ||
        isAreaOfWalls(active, walls, { ...scene.graph, finishRegions: scene.finishRegions })),
    target,
  )
}

function leftFaceOf(wallId: string): SurfaceRef {
  return { kind: 'wall-face', wallId, side: 'left' }
}

/** A selected room keeps a surface or an area of its own, and else targets the surface of its own
 *  that `targetKindForRoom` names. A room that the scene graph does not hold leaves the active
 *  surface as it is. */
function roomPaintTarget(
  roomId: string,
  active: SurfaceRef | null,
  scene: PaintTargetScene,
): PaintTargetChange {
  const room = scene.graph.rooms.find((candidate) => candidate.id === roomId)
  if (room === undefined) {
    return { kind: 'keep' }
  }
  return keepOwnOrSelect(
    active !== null && (isOwnSurfaceOfRoom(active, room) || isAreaOfRoom(active, room, scene)),
    roomSurfaceRef(targetKindForRoom(active, room), room),
  )
}

/** The kind of room surface that an active surface leads to in the next room; the floor for the rest. */
const NEXT_ROOM_KINDS = new Map<SurfaceRef['kind'], RoomSurfaceKind>([
  ['ceiling', 'room-ceiling'],
  ['room-ceiling', 'room-ceiling'],
  ['story-walls', 'room-walls'],
  ['room-walls', 'room-walls'],
])

/** The ceiling or the walls when those on the story of the room are the target, so the rooms of a
 *  story can be finished one after the other, the walls when an area of a room is, or else the
 *  floor. */
export function targetKindForRoom(
  active: SurfaceRef | null,
  room: Pick<RoomSceneNode, 'floorId' | 'openToSky'>,
): RoomSurfaceKind {
  if (active?.kind === 'finish-region') {
    return active.scope === 'room' && room.openToSky !== true ? 'room-walls' : 'room-floor'
  }
  if (active === null || !('floorId' in active) || active.floorId !== room.floorId) {
    return 'room-floor'
  }
  if (isWallsUnderSky(active, room)) return 'room-floor'
  return NEXT_ROOM_KINDS.get(active.kind) ?? 'room-floor'
}

function isOwnSurfaceOfRoom(surface: SurfaceRef, room: RoomSceneNode): boolean {
  return isRoomSurface(surface) && surface.roomId === room.id && !isWallsUnderSky(surface, room)
}

/** Whether a surface is room walls, which a room that is open to the sky does not have: its walls
 *  are clad. */
function isWallsUnderSky(surface: SurfaceRef, room: Pick<RoomSceneNode, 'openToSky'>): boolean {
  const isRoomWalls = surface.kind === 'room-walls' || surface.kind === 'story-walls'
  return isRoomWalls && room.openToSky === true
}

/** Whether a surface is the floor, the ceiling, or the room walls of the whole story `floorId`. */
export function isSurfaceOfStory(surface: SurfaceRef, floorId: string): boolean {
  return (
    (surface.kind === 'floor' || surface.kind === 'ceiling' || surface.kind === 'story-walls') &&
    surface.floorId === floorId
  )
}

/** Whether a surface is one of the room itself or the floor, ceiling, or walls of its whole story. */
function isSurfaceOfRoomOrItsStory(surface: SurfaceRef, room: RoomSceneNode): boolean {
  return (
    (isSurfaceOfStory(surface, room.floorId) && !isWallsUnderSky(surface, room)) ||
    isOwnSurfaceOfRoom(surface, room)
  )
}

/**
 * What the surfaces of a selection are looked up in: the graph, with the finish regions of the
 * project. Without `elements` no roof owns a surface, and without `finishRegions` no room or wall
 * an area.
 */
type SurfaceOwnerGraph = Pick<SceneGraph, 'walls' | 'rooms' | 'planGeometry'> &
  Partial<Pick<SceneGraph, 'elements'>> &
  Pick<PaintTargetScene, 'finishRegions'>

/**
 * Whether a surface belongs to the one selected wall, room, bay, or roof. A room has the surfaces
 * that `isSurfaceOfRoom` says. A bay owns both faces of each of its facets. A wall also has the walls
 * of each room that it faces, and a wall or bay that stands outdoors also has the outside of its
 * story. A wall also has the areas of those rooms and of that outside that have a part on the walls.
 * A roof owns the sides of the gable walls that it draws, but not its planes or its trim. An empty or
 * multiple selection, any other entity, a wall or room that the scene graph no longer holds, and a
 * facet that the scene graph does not hold (as for a bay that does not fit) own no surface.
 */
export function isSurfaceOfSelection(
  surface: SurfaceRef,
  selectedIds: ReadonlySet<string>,
  graph: SurfaceOwnerGraph,
): boolean {
  const [entityId] = selectedIds
  if (selectedIds.size !== 1 || entityId === undefined) {
    return false
  }
  if (entityId.startsWith(ROOM_ID_PREFIX)) {
    return isSurfaceOfRoom(surface, entityId, graph)
  }
  if (entityId.startsWith(BAY_NODE_PREFIX)) {
    return isSurfaceOfBay(surface, entityId.slice(BAY_NODE_PREFIX.length), graph)
  }
  if (surface.kind === 'gable-wall') {
    return isGableSideOfRoof(surface, entityId, graph)
  }
  const walls = graph.walls.filter((wall) => wall.id === entityId)
  return (
    (walls.length > 0 && isSurfaceOfEntity(surface, entityId)) ||
    isRoomWallsOfWalls(surface, walls, graph) ||
    isAreaOfWalls(surface, walls, graph) ||
    isStoryExteriorOfWalls(surface, walls, graph)
  )
}

/** A room has its own surfaces and areas, and the floor, the ceiling, and the room walls of its
 *  story. A room that is open to the sky has no room walls. */
function isSurfaceOfRoom(surface: SurfaceRef, roomId: string, graph: SurfaceOwnerGraph): boolean {
  const room = graph.rooms.find((candidate) => candidate.id === roomId)
  if (room === undefined) return false
  return isSurfaceOfRoomOrItsStory(surface, room) || isAreaOfRoom(surface, room, graph)
}

/** Whether the roof node `roofNodeId` draws the gable wall that `surface` is a side of. */
function isGableSideOfRoof(
  surface: GableWallRef,
  roofNodeId: string,
  { elements }: SurfaceOwnerGraph,
): boolean {
  const isOfRoof = roofNodeId === `${ROOF_NODE_PREFIX}${surface.roofId}`
  return isOfRoof && elements !== undefined && !!drawnGableWallOf(surface, { elements })
}

function isSurfaceOfBay(
  surface: SurfaceRef,
  bayId: string,
  graph: Pick<SceneGraph, 'walls' | 'planGeometry'>,
): boolean {
  return (
    (isFacetFaceOfBay(surface, bayId) && holdsWallOf(graph.walls, surface)) ||
    isStoryExteriorOfWalls(surface, facetsOfBay(bayId, graph.walls), graph)
  )
}

/** Whether `walls` holds the wall whose face `surface` is. */
function holdsWallOf(walls: readonly WallSceneNode[], surface: SurfaceRef): boolean {
  return (
    surface.kind === 'wall-face' &&
    walls.some((wall) => wall.id === `${WALL_NODE_PREFIX}${surface.wallId}`)
  )
}

/** The wall id inside a `wall:` entity id, or null when the entity is not a wall. */
function wallIdOf(entityId: string): string | null {
  return entityId.startsWith(WALL_NODE_PREFIX) ? entityId.slice(WALL_NODE_PREFIX.length) : null
}

/**
 * Whether a paint surface is one of the surfaces of an entity, so a surface that a
 * 3D click already picked on the entity survives the selection change that follows
 * it. This check covers walls only, which own both of their faces; the walls of the rooms along
 * a wall are matched in `isRoomWallsOfWalls`, and a room's surfaces in `isSurfaceOfRoomOrItsStory`.
 */
export function isSurfaceOfEntity(surface: SurfaceRef, entityId: string): boolean {
  return surface.kind === 'wall-face' && surface.wallId === wallIdOf(entityId)
}

/** Whether a paint surface is one of the surfaces of the porch `porchId`. */
export function isSurfaceOfPorch(
  surface: SurfaceRef | null,
  porchId: string,
): surface is PorchSurfaceRef {
  return surface !== null && 'porchId' in surface && surface.porchId === porchId
}
