import { distance } from '../geometry/point'
import { pointInRegion } from '../geometry/region-difference'
import { createFloor } from '../model/factories'
import type { Point, Wall } from '../model/types'
import { deriveFloorPlanGeometry, type FloorPlanGeometry } from '../topology/floor-plan-geometry'
import type { PlanRoom } from '../topology/wall-face-records'
import { indoorFaces } from './indoor-faces'
import { outdoorFaces } from './outdoor-faces'

/** A point inside each room of a case, under the name the lines give that room. */
export type RoomPlaces = Readonly<Record<string, Point>>

export function geometryOfWalls(walls: readonly Wall[]): FloorPlanGeometry {
  return deriveFloorPlanGeometry(createFloor('Ground', { id: 'ground', walls: [...walls] }))
}

export function roomAt({ rooms }: FloorPlanGeometry, place: Point): PlanRoom {
  const room = rooms.find(({ polygon, holes }) =>
    pointInRegion(place, { outline: polygon, holes: holes ?? [] }),
  )
  if (room === undefined) throw new Error(`no room at ${place.x}, ${place.y}`)
  return room
}

/**
 * One line for each indoor face, in the order they come in, with distances to the nearest
 * millimeter and the room by its name in `places`.
 */
export function indoorLines(geometry: FloorPlanGeometry, places: RoomPlaces): string[] {
  const names = new Map(
    Object.entries(places).map(([name, place]) => [roomAt(geometry, place).id, name]),
  )
  return indoorFaces(geometry).map(
    ({ wallId, side, fromMm, toMm, room }) =>
      `${wallId} ${side} ${Math.round(fromMm)} to ${Math.round(toMm)} in ${names.get(room.id) ?? room.id}`,
  )
}

interface Span {
  readonly fromMm: number
  readonly toMm: number
}

const SLACK_MM = 0.5

/** True when the spans, clipped to the stretch, follow each other from its start to its end. */
function coversOnce({ fromMm, toMm }: Span, spans: readonly Span[]): boolean {
  const parts = spans
    .map((span) => ({ fromMm: Math.max(span.fromMm, fromMm), toMm: Math.min(span.toMm, toMm) }))
    .filter((part) => part.toMm - part.fromMm > SLACK_MM)
    .sort((first, second) => first.fromMm - second.fromMm)
  const reached = [fromMm, ...parts.map((part) => part.toMm)]
  const next = [...parts.map((part) => part.fromMm), toMm]
  return reached.every((end, index) => Math.abs(end - (next[index] ?? toMm)) <= SLACK_MM)
}

/** The sides of the edges that the outdoor and indoor faces do not cover exactly once. */
export function sidesNotCoveredOnce(geometry: FloorPlanGeometry): string[] {
  const faces = [...outdoorFaces(geometry), ...indoorFaces(geometry)]
  const { edges, walls } = geometry.network
  return edges.flatMap(({ wallId, path }) => {
    const start = walls.find((wall) => wall.id === wallId)?.path.start ?? path.start
    const stretch = { fromMm: distance(start, path.start), toMm: distance(start, path.end) }
    return (['left', 'right'] as const)
      .filter((side) => {
        const onSide = faces.filter((face) => face.wallId === wallId && face.side === side)
        return !coversOnce(stretch, onSide)
      })
      .map((side) => `${wallId} ${side} ${stretch.fromMm} to ${stretch.toMm}`)
  })
}
