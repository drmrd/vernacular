import { expandBays } from '../bay/bay-expansion'
import { pathLength, pointAlong } from '../geometry/wall-path'
import type { Floor, Opening, RoomRecord, WallSide } from '../model/types'
import { isOpenToSkyPurpose } from '../registries/room-purposes'
import { getOrCreate } from './get-or-create'
import { distanceAlongEdge, edgeCarriesWall } from './opening-edge'
import { clampedOpeningPlacement } from './openings'
import { roomIdFromRecord } from './room-ids'
import { bindRoomRecords, facetHostsOf, type RoomBinding } from './room-records'
import { mergeOverride } from './rooms'
import {
  isLoopEdge,
  type PlanRoom,
  type WallFaceRecord,
  type WallFaceStretch,
} from './wall-face-records'
import {
  deriveWallNetwork,
  derivePlanRooms,
  type NetworkEdge,
  type NetworkWall,
  type PlanGeometryRegistries,
  type WallNetwork,
} from './wall-network'
import { floorNetworkFor } from './wall-network-memo'

export { derivePlanRooms, deriveWallNetwork }
export type {
  NetworkEdge,
  NetworkWall,
  PlanGeometryRegistries,
  PlanRoom,
  WallFaceRecord,
  WallFaceStretch,
  WallNetwork,
  WallSide,
}

/** What the plan geometry leaves out of the rooms, by wall or record id. */
export interface SetAside {
  /**
   * Walls with no edge that reaches another junction, because their two ends are within the join
   * distance or merged into one junction.
   */
  readonly zeroLengthWallIds: readonly string[]
  /** Walls whose stretches are all owned by earlier walls, in floor order. */
  readonly coveredWallIds: readonly string[]
  readonly unboundRecordIds: readonly string[]
  /** Bays with no place on a wall of the floor, in floor order. Absent when every bay fits. */
  readonly bayIds?: readonly string[]
}

/**
 * Where an opening sits along the edge that holds its center, measured from the edge's first
 * junction.
 */
export interface OpeningSpan {
  readonly openingId: string
  readonly edgeIndex: number
  readonly fromMm: number
  readonly toMm: number
}

export interface FloorPlanGeometry {
  readonly floorId: string
  readonly network: WallNetwork
  readonly rooms: readonly PlanRoom[]
  readonly setAside: SetAside
  readonly openingSpans: readonly OpeningSpan[]
}

function collectSetAside(network: WallNetwork): SetAside {
  const ownerIds = new Set(
    network.edges.filter((edge) => !isLoopEdge(edge)).map((edge) => edge.wallId),
  )
  const coveredIds = new Set(network.edges.flatMap((edge) => edge.covers))
  const wallIdsWithoutOwnedStretch = network.walls
    .map((wall) => wall.id)
    .filter((wallId) => !ownerIds.has(wallId))
  return {
    zeroLengthWallIds: wallIdsWithoutOwnedStretch.filter((wallId) => !coveredIds.has(wallId)),
    coveredWallIds: [
      ...new Set(wallIdsWithoutOwnedStretch.filter((wallId) => coveredIds.has(wallId))),
    ],
    unboundRecordIds: [],
  }
}

const setAsideByNetwork = new WeakMap<WallNetwork, SetAside>()

/** Kept per network, like its rooms, so an edit that keeps the network keeps the set-aside too. */
function setAsideOf(network: WallNetwork): SetAside {
  return getOrCreate(setAsideByNetwork, network, () => collectSetAside(network))
}

interface CenterOnEdge {
  readonly edge: NetworkEdge
  readonly alongMm: number
  readonly width: number
}

function edgeHoldingCenter(network: WallNetwork, opening: Opening): CenterOnEdge | undefined {
  const wall = network.walls.find((candidate) => candidate.id === opening.hostWallId)
  if (wall === undefined) return undefined
  const { position, width } = clampedOpeningPlacement(
    opening.position,
    opening.width,
    pathLength(wall.path),
  )
  const center = pointAlong(wall.path, position)
  for (const edge of network.edges) {
    if (!edgeCarriesWall(edge, opening.hostWallId)) continue
    const from = network.junctions[edge.from]
    const to = network.junctions[edge.to]
    if (from === undefined || to === undefined) continue
    const alongMm = distanceAlongEdge(center, from, to)
    if (alongMm !== undefined) return { edge, alongMm, width }
  }
  return undefined
}

/**
 * The span of each opening along the first edge of its host wall that holds its wall-clamped
 * center. The span is not clipped to the edge.
 */
export function deriveOpeningSpans(
  network: WallNetwork,
  openings: readonly Opening[],
): OpeningSpan[] {
  return openings.flatMap((opening) => {
    const held = edgeHoldingCenter(network, opening)
    return held === undefined
      ? []
      : [
          {
            openingId: opening.id,
            edgeIndex: held.edge.index,
            fromMm: held.alongMm - held.width / 2,
            toMm: held.alongMm + held.width / 2,
          },
        ]
  })
}

const spansByNetwork = new WeakMap<
  WallNetwork,
  WeakMap<readonly Opening[], readonly OpeningSpan[]>
>()

/**
 * The spans of the openings on the network, kept for each network and openings list, so an edit
 * that keeps both keeps the spans.
 */
export function keptOpeningSpans(
  network: WallNetwork,
  openings: readonly Opening[],
): readonly OpeningSpan[] {
  const spansByOpenings = getOrCreate(spansByNetwork, network, () => new WeakMap())
  return getOrCreate(spansByOpenings, openings, () => deriveOpeningSpans(network, openings))
}

/**
 * The rooms with the id and the fields of the record bound to each. A room that no record matches
 * stays the same object.
 */
function roomsWithRecords(
  rooms: readonly PlanRoom[],
  binding: RoomBinding,
  records: readonly RoomRecord[],
): readonly PlanRoom[] {
  return rooms.map((room, index) => {
    const recordId = binding.recordByRoom.get(index)
    if (recordId === undefined) return room
    const record = records.find((candidate) => candidate.id === recordId)
    const bound = mergeOverride({ ...room, id: roomIdFromRecord(recordId), recordId }, record)
    return isOpenToSkyPurpose(record?.purpose) ? { ...bound, openToSky: true } : bound
  })
}

function geometryOf(
  floor: Floor,
  network: WallNetwork,
  openingSpans: readonly OpeningSpan[],
): FloorPlanGeometry {
  return {
    floorId: floor.id,
    network,
    rooms: derivePlanRooms(network),
    setAside: setAsideOf(network),
    openingSpans,
  }
}

function withRecords(
  geometry: FloorPlanGeometry,
  records: readonly RoomRecord[],
): FloorPlanGeometry {
  const ofFloor = records.filter((record) => record.floorId === geometry.floorId)
  const binding = bindRoomRecords(geometry.rooms, ofFloor, facetHostsOf(geometry.network))
  const anyBound = binding.recordByRoom.size > 0
  if (!anyBound && binding.unbound.length === 0) return geometry
  return {
    ...geometry,
    rooms: anyBound ? roomsWithRecords(geometry.rooms, binding, ofFloor) : geometry.rooms,
    setAside:
      binding.unbound.length === 0
        ? geometry.setAside
        : { ...geometry.setAside, unboundRecordIds: binding.unbound },
  }
}

/**
 * The geometry with the bays of the floor that are set aside. They are added after the records are
 * bound, because an opening can set a bay aside and leave the network and its rooms as they are.
 */
function withSetAsideBays(geometry: FloorPlanGeometry, floor: Floor): FloorPlanGeometry {
  const bayIds = expandBays(floor).setAsideBayIds
  return bayIds.length === 0
    ? geometry
    : { ...geometry, setAside: { ...geometry.setAside, bayIds } }
}

export interface FloorPlanGeometryInputs {
  readonly registries?: PlanGeometryRegistries
  /** The room records of the document. Only the records of the floor count. */
  readonly records?: readonly RoomRecord[] | undefined
}

export function deriveFloorPlanGeometry(
  floor: Floor,
  inputs: FloorPlanGeometryInputs = {},
): FloorPlanGeometry {
  const network = floorNetworkFor(floor, inputs.registries)
  const plain = geometryOf(floor, network, deriveOpeningSpans(network, floor.openings))
  const geometry = inputs.records === undefined ? plain : withRecords(plain, inputs.records)
  return withSetAsideBays(geometry, floor)
}

/** A floor's plan geometry and the records list it was bound against. */
interface GeometryOfFloor {
  readonly records: readonly RoomRecord[]
  readonly geometry: FloorPlanGeometry
}

/** The rooms and set-aside of a network bound to one records list, on the floor that bound them. */
interface BoundRooms {
  readonly floorId: string
  readonly rooms: readonly PlanRoom[]
  readonly setAside: SetAside
}

const NO_RECORDS: readonly RoomRecord[] = []

export type PlanGeometryDeriver = (
  floor: Floor,
  records?: readonly RoomRecord[],
) => FloorPlanGeometry

/**
 * Binds records to a plan geometry, keeping the bound rooms per network and records list, so an
 * edit that keeps both (an opening edit) keeps the rooms array.
 */
function createRecordBinder(): (
  geometry: FloorPlanGeometry,
  records: readonly RoomRecord[],
) => FloorPlanGeometry {
  const boundByNetwork = new WeakMap<WallNetwork, WeakMap<readonly RoomRecord[], BoundRooms>>()
  return (geometry, records) => {
    const boundByRecords = getOrCreate(boundByNetwork, geometry.network, () => new WeakMap())
    const kept = boundByRecords.get(records)
    if (kept?.floorId === geometry.floorId) {
      return { ...geometry, rooms: kept.rooms, setAside: kept.setAside }
    }
    const bound = withRecords(geometry, records)
    const { floorId, rooms, setAside } = bound
    boundByRecords.set(records, { floorId, rooms, setAside })
    return bound
  }
}

/**
 * A deriver that keeps the plan geometry of each floor object and records list, the opening spans
 * of each network and openings list, and the bound rooms of each network and records list, so an
 * edit rebuilds only what it changed. It resolves wall thickness with the built-in registry, as
 * `deriveRooms` does, so the scene graph reuses the networks it builds.
 */
export function createPlanGeometryDeriver(): PlanGeometryDeriver {
  const geometryByFloor = new WeakMap<Floor, GeometryOfFloor>()
  const bindRecords = createRecordBinder()
  return (floor, records = NO_RECORDS) => {
    const kept = geometryByFloor.get(floor)
    if (kept?.records === records) return kept.geometry
    const network = floorNetworkFor(floor)
    const plain = geometryOf(floor, network, keptOpeningSpans(network, floor.openings))
    const geometry = withSetAsideBays(bindRecords(plain, records), floor)
    geometryByFloor.set(floor, { records, geometry })
    return geometry
  }
}
