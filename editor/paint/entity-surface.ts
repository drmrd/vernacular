import {
  BAY_KIND_ID,
  CHIMNEY_NODE_PREFIX,
  ROOF_NODE_PREFIX,
  ROOM_ID_PREFIX,
  WALL_NODE_PREFIX,
  facetWallId,
  facetWallIdPrefix,
  isRoomSurface,
  roomSurfaceRef,
  surfaceKey,
  type RoomSceneNode,
  type RoomSurfaceKind,
  type SceneGraph,
  type SurfaceRef,
  type WallSceneNode,
} from '../../core'
import {
  isStoryExteriorOfWalls,
  outdoorPaintTarget,
  type PaintTargetScene,
} from './outdoor-paint-target'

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
 * its story while that story has no cladding, or else an outdoor face of its own, and any other wall
 * targets its left face. One selected bay follows the same rule with the faces of its facets. One
 * selected room targets its own floor, or its own ceiling when a ceiling of its story is already the
 * target, one selected roof targets the whole roof unless a plane, the deck, or the gutter lining of
 * it is already the target, one selected chimney stack targets its one surface, and any other single
 * entity has no paintable face, so the target is cleared. An empty or multiple selection clears the
 * target too, because no inspector then shows it. A room that the scene graph does not hold leaves the
 * active surface as it is. A surface that already belongs to the selected entity is kept. While a wall,
 * a bay, or a room stays selected, a surface of its whole story is kept too.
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
    return roomPaintTarget(entityId, active, scene.graph.rooms)
  }
  if (entityId.startsWith(ROOF_NODE_PREFIX)) {
    return roofPaintTarget(entityId.slice(ROOF_NODE_PREFIX.length), active)
  }
  if (entityId.startsWith(CHIMNEY_NODE_PREFIX)) {
    return chimneyPaintTarget(entityId.slice(CHIMNEY_NODE_PREFIX.length), active)
  }
  if (entityId.startsWith(BAY_NODE_PREFIX)) {
    return bayPaintTarget(entityId.slice(BAY_NODE_PREFIX.length), active, scene)
  }
  return { kind: 'clear' }
}

function isActiveOfSelection(
  active: SurfaceRef | null,
  selectedIds: ReadonlySet<string>,
  { graph }: PaintTargetScene,
): boolean {
  return active !== null && isSurfaceOfSelection(active, selectedIds, graph)
}

/** Keeps a target that is already a surface of the entity, or else selects the entity's default one. */
function keepOwnOrSelect(activeIsOwn: boolean, surface: SurfaceRef): PaintTargetChange {
  return activeIsOwn ? { kind: 'keep' } : { kind: 'select', surface }
}

function roofPaintTarget(roofId: string, active: SurfaceRef | null): PaintTargetChange {
  const isPartOfRoof =
    active?.kind === 'roof-plane' || active?.kind === 'roof-deck' || active?.kind === 'roof-gutter'
  const activeIsOwn = isPartOfRoof && active.roofId === roofId
  return keepOwnOrSelect(activeIsOwn, { kind: 'roof-plane', roofId })
}

function chimneyPaintTarget(chimneyId: string, active: SurfaceRef | null): PaintTargetChange {
  const activeIsOwn = active?.kind === 'chimney' && active.chimneyId === chimneyId
  return keepOwnOrSelect(activeIsOwn, { kind: 'chimney', chimneyId })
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

/** A selected wall keeps either of its faces, or else has its target outdoors, or its left face when
 *  it has none outdoors. */
function wallPaintTarget(
  wallId: string,
  active: SurfaceRef | null,
  scene: PaintTargetScene,
): PaintTargetChange {
  const wallNodeId = `${WALL_NODE_PREFIX}${wallId}`
  const walls = scene.graph.walls.filter((wall) => wall.id === wallNodeId)
  const target = outdoorPaintTarget(walls, scene) ?? leftFaceOf(wallId)
  return keepOwnOrSelect(
    active !== null && (isSurfaceOfEntity(active, wallNodeId) || isSameSurface(active, target)),
    target,
  )
}

function leftFaceOf(wallId: string): SurfaceRef {
  return { kind: 'wall-face', wallId, side: 'left' }
}

function roomPaintTarget(
  roomId: string,
  active: SurfaceRef | null,
  rooms: readonly RoomSceneNode[],
): PaintTargetChange {
  const room = rooms.find((candidate) => candidate.id === roomId)
  if (room === undefined) {
    return { kind: 'keep' }
  }
  return keepOwnOrSelect(
    active !== null && isOwnSurfaceOfRoom(active, room),
    roomSurfaceRef(targetKindForRoom(active, room), room),
  )
}

/** The ceiling when a ceiling on the story of the room is the target, so the ceilings of a story can
 *  be finished one room after the other, or else the floor. */
export function targetKindForRoom(
  active: SurfaceRef | null,
  room: Pick<RoomSceneNode, 'floorId'>,
): RoomSurfaceKind {
  const isCeilingOfStory =
    (active?.kind === 'ceiling' || active?.kind === 'room-ceiling') &&
    active.floorId === room.floorId
  return isCeilingOfStory ? 'room-ceiling' : 'room-floor'
}

function isOwnSurfaceOfRoom(surface: SurfaceRef, room: RoomSceneNode): boolean {
  return isRoomSurface(surface) && surface.roomId === room.id
}

/** Whether a surface is the floor or the ceiling of the whole story `floorId`. */
export function isSurfaceOfStory(surface: SurfaceRef, floorId: string): boolean {
  return (surface.kind === 'floor' || surface.kind === 'ceiling') && surface.floorId === floorId
}

/** Whether a surface is one of the room itself or the floor or ceiling of its whole story. */
function isSurfaceOfRoomOrItsStory(surface: SurfaceRef, room: RoomSceneNode): boolean {
  return isSurfaceOfStory(surface, room.floorId) || isOwnSurfaceOfRoom(surface, room)
}

/**
 * Whether a surface belongs to the one selected wall, room, or bay (a room also has the floor and
 * the ceiling of its story, a bay owns both faces of each of its facets, and a wall or bay that
 * stands outdoors also has the outside of its story). An empty or multiple selection, any other
 * entity, a wall or room that the scene graph no longer holds, and a facet that the scene graph does
 * not hold (as for a bay that does not fit) own no surface.
 */
export function isSurfaceOfSelection(
  surface: SurfaceRef,
  selectedIds: ReadonlySet<string>,
  graph: Pick<SceneGraph, 'walls' | 'rooms' | 'planGeometry'>,
): boolean {
  const [entityId] = selectedIds
  if (selectedIds.size !== 1 || entityId === undefined) {
    return false
  }
  if (entityId.startsWith(ROOM_ID_PREFIX)) {
    const room = graph.rooms.find((candidate) => candidate.id === entityId)
    return room !== undefined && isSurfaceOfRoomOrItsStory(surface, room)
  }
  if (entityId.startsWith(BAY_NODE_PREFIX)) {
    return isSurfaceOfBay(surface, entityId.slice(BAY_NODE_PREFIX.length), graph)
  }
  const walls = graph.walls.filter((wall) => wall.id === entityId)
  return (
    (walls.length > 0 && isSurfaceOfEntity(surface, entityId)) ||
    isStoryExteriorOfWalls(surface, walls, graph)
  )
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
 * it. This check covers walls only, which own both of their faces; a room's surfaces are
 * matched in `isSurfaceOfRoomOrItsStory`.
 */
export function isSurfaceOfEntity(surface: SurfaceRef, entityId: string): boolean {
  return surface.kind === 'wall-face' && surface.wallId === wallIdOf(entityId)
}
