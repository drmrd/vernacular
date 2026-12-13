import {
  pathEnd,
  pathStart,
  polygonCrossesBounds,
  segmentCrossesBounds,
  type DimensionSceneNode,
  type OpeningSceneNode,
  type Point,
  type RoomSceneNode,
  type SceneGraph,
  type WallSceneNode,
} from '../../core'
import type { Bounds } from './fit'
import { openingCorners } from './opening-geometry'

/** A point lies in the rectangle; points on the edges count as contained. */
function pointInRect(point: Point, rect: Bounds): boolean {
  return (
    point.x >= rect.min.x && point.x <= rect.max.x && point.y >= rect.min.y && point.y <= rect.max.y
  )
}

interface EntityHits {
  wall: (wall: WallSceneNode) => boolean
  room: (room: RoomSceneNode) => boolean
  opening: (opening: OpeningSceneNode) => boolean
  dimension: (dimension: DimensionSceneNode) => boolean
}

/** Collect the ids of every entity whose per-kind predicate accepts it, in wall-room-opening-dimension order. */
function selectEntities(scene: SceneGraph, hits: EntityHits): string[] {
  return [
    ...scene.walls.filter((wall) => hits.wall(wall)).map((wall) => wall.id),
    ...scene.rooms.filter((room) => hits.room(room)).map((room) => room.id),
    ...scene.openings.filter((opening) => hits.opening(opening)).map((opening) => opening.id),
    ...scene.dimensions
      .filter((dimension) => hits.dimension(dimension))
      .map((dimension) => dimension.id),
  ]
}

function wallContained(wall: WallSceneNode, rect: Bounds): boolean {
  const path = wall.path
  return pointInRect(pathStart(path), rect) && pointInRect(pathEnd(path), rect)
}

function wallCrosses(wall: WallSceneNode, rect: Bounds): boolean {
  const path = wall.path
  return segmentCrossesBounds(pathStart(path), pathEnd(path), rect)
}

function roomContained(room: RoomSceneNode, rect: Bounds): boolean {
  return room.polygon.every((vertex) => pointInRect(vertex, rect))
}

function openingContained(opening: OpeningSceneNode, rect: Bounds): boolean {
  return openingCorners(opening).every((corner) => pointInRect(corner, rect))
}

function dimensionContained(dimension: DimensionSceneNode, rect: Bounds): boolean {
  return pointInRect(dimension.start, rect) && pointInRect(dimension.end, rect)
}

/**
 * Window (contained) selection: the ids of walls whose both endpoints and rooms
 * whose every vertex lie inside `rect`. Partially overlapping entities are
 * excluded; crossing selection is deferred to a later editing slice. When
 * `options.dimensionsVisible` is `false`, every dimension is excluded from the
 * result regardless of containment.
 */
export function entitiesInRect(
  scene: SceneGraph,
  rect: Bounds,
  options?: { dimensionsVisible?: boolean },
): string[] {
  const dimensionsVisible = options?.dimensionsVisible ?? true
  return selectEntities(scene, {
    wall: (wall) => wallContained(wall, rect),
    room: (room) => roomContained(room, rect),
    opening: (opening) => openingContained(opening, rect),
    dimension: (dimension) => dimensionsVisible && dimensionContained(dimension, rect),
  })
}

/**
 * Crossing (intersect) selection: the ids of every wall, room, opening, and
 * dimension that shares any area with `rect`, including the ones only partially
 * inside. This is the right-to-left counterpart to the window selection of
 * `entitiesInRect`. When `options.dimensionsVisible` is `false`, every
 * dimension is excluded from the result regardless of crossing.
 */
export function entitiesCrossingRect(
  scene: SceneGraph,
  rect: Bounds,
  options?: { dimensionsVisible?: boolean },
): string[] {
  const dimensionsVisible = options?.dimensionsVisible ?? true
  return selectEntities(scene, {
    wall: (wall) => wallCrosses(wall, rect),
    room: (room) => polygonCrossesBounds(room.polygon, rect),
    opening: (opening) => polygonCrossesBounds(openingCorners(opening), rect),
    dimension: (dimension) =>
      dimensionsVisible && segmentCrossesBounds(dimension.start, dimension.end, rect),
  })
}
