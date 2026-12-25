import {
  drawnBays,
  entranceOf,
  entranceRoleOf,
  OPENING_NODE_PREFIX,
  openingsAsDrawn,
  type Bay,
  type EntranceRole,
  type Opening,
  type Project,
  type SceneGraph,
  type Wall,
} from '../../core'

/**
 * Whether the wall under the opening with this raw id has a room along only one side at the
 * opening, the case where that room side sets a hung window's sashes.
 */
export function openingWallHasOneRoomSide(graph: SceneGraph, openingId: string): boolean {
  const node = graph.openings.find(
    (candidate) => candidate.id === `${OPENING_NODE_PREFIX}${openingId}`,
  )
  return node?.roomSide !== undefined
}

/**
 * The openings of the given floor where it draws them, or an empty list when the floor is gone. A new
 * or a changed opening has to stay clear of them.
 */
export function floorOpenings(project: Readonly<Project>, floorId: string): readonly Opening[] {
  const openings = project.floors.find((floor) => floor.id === floorId)?.openings ?? []
  return openingsAsDrawn(openings, floorWalls(project, floorId))
}

/** The walls on the given floor, which its openings have to stay on. */
export function floorWalls(project: Readonly<Project>, floorId: string): readonly Wall[] {
  return project.floors.find((floor) => floor.id === floorId)?.walls ?? []
}

/** The height of the walls on the given floor, above which the head of an opening is cut off. */
export function floorWallHeight(project: Readonly<Project>, floorId: string): number | undefined {
  return project.floors.find((floor) => floor.id === floorId)?.defaultCeilingHeight
}

/** The bays drawn on the given floor, which a widened opening slides clear of too. */
export function floorBays(project: Readonly<Project>, floorId: string): readonly Bay[] {
  const floor = project.floors.find((candidate) => candidate.id === floorId)
  return floor === undefined ? [] : drawnBays(floor)
}

export interface SelectedOpening {
  floorId: string
  opening: Opening
}

export interface SelectedOpeningContext extends SelectedOpening {
  entranceRole: EntranceRole
  wallHasOneRoomSide: boolean
}

/** The selected opening with its main entrance role and whether its wall has one room side. */
export function selectedOpeningContext(
  selectedOpening: SelectedOpening,
  graph: SceneGraph,
): SelectedOpeningContext {
  const { floorId, opening } = selectedOpening
  return {
    ...selectedOpening,
    entranceRole: entranceRoleOf(entranceOf(graph), floorId, opening.id),
    wallHasOneRoomSide: openingWallHasOneRoomSide(graph, opening.id),
  }
}

/**
 * The single selected raw `Opening` and its floor, or null. The selection holds
 * the namespaced scene-node id; this strips `OPENING_NODE_PREFIX` and finds the
 * raw model opening so the inspector edits the persisted record. Opening ids repeat
 * across floors, so the active floor is searched first, then the others in order.
 */
export function singleSelectedModelOpening(
  selectedIds: ReadonlySet<string>,
  project: Readonly<Project>,
  activeFloorId: string | null,
): SelectedOpening | null {
  if (selectedIds.size !== 1) {
    return null
  }
  const [onlyId] = selectedIds
  if (onlyId === undefined || !onlyId.startsWith(OPENING_NODE_PREFIX)) {
    return null
  }
  return modelOpeningById(onlyId.slice(OPENING_NODE_PREFIX.length), project, activeFloorId)
}

/**
 * The raw `Opening` with this bare id and its floor, or null. Opening ids repeat across
 * floors, so the active floor is searched first, then the others in order.
 */
export function modelOpeningById(
  rawId: string,
  project: Readonly<Project>,
  activeFloorId: string | null,
): SelectedOpening | null {
  const activeFirst = [...project.floors].sort(
    (a, b) => Number(b.id === activeFloorId) - Number(a.id === activeFloorId),
  )
  for (const floor of activeFirst) {
    const opening = floor.openings.find((candidate) => candidate.id === rawId)
    if (opening !== undefined) {
      return { floorId: floor.id, opening }
    }
  }
  return null
}
