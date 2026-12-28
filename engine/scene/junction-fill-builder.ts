import * as THREE from 'three'

import { type JunctionFill, type Point, type WallCover, planToWorld } from '../../core'
import type { MaterialProvider } from '../materials/material-provider'

import { omitCutTopEdges } from './cut-top-edges'
import {
  geometryFromSections,
  reverseTriangleWinding,
  type Triangle,
  type GeometrySection,
} from './geometry-utils'
import { cutSolidOver, type CutSolid } from './wall-cut-top'

/** A junction fill with the pieces of roof that cut the tops of the walls that meet there. */
export interface CutJunctionFill extends JunctionFill {
  topCut?: WallCover
}

/** The datum the junction fill rises from: its base sits at world Y = 0. */
const FILL_BASE_Y = 0

/** Pushes a plan polygon point, at the given world height, as a world position. */
function pushWorldPoint(positions: number[], point: Point, height: number): void {
  const world = planToWorld(point, height)
  positions.push(world.x, world.y, world.z)
}

/** Triangulates the fill polygon (no holes) into index triples over `polygon`. */
export function capTriangles(polygon: Point[]): Triangle[] {
  const contour = polygon.map((p) => new THREE.Vector2(p.x, p.y))
  return THREE.ShapeUtils.triangulateShape(contour, []) as Triangle[]
}

/** Positions for one horizontal cap of the prism, placing each triangle at `height`. */
function capPositions(polygon: Point[], triangles: Triangle[], height: number): number[] {
  const positions: number[] = []
  for (const triangle of triangles) {
    for (const index of triangle) {
      pushWorldPoint(positions, polygon[index] as Point, height)
    }
  }
  return positions
}

/** Positions for the vertical sides spanning the base (Y = 0) up to `height`. */
function sidePositions(polygon: Point[], height: number): number[] {
  const positions: number[] = []
  for (let i = 0; i < polygon.length; i += 1) {
    const start = polygon[i] as Point
    const end = polygon[(i + 1) % polygon.length] as Point
    pushWorldPoint(positions, start, FILL_BASE_Y)
    pushWorldPoint(positions, end, FILL_BASE_Y)
    pushWorldPoint(positions, end, height)
    pushWorldPoint(positions, start, FILL_BASE_Y)
    pushWorldPoint(positions, end, height)
    pushWorldPoint(positions, start, height)
  }
  return positions
}

/** The fill's three contiguous sections, in geometry order: top, base, sides. */
function fillSections(polygon: Point[], height: number): GeometrySection[] {
  const triangles = capTriangles(polygon)
  // The axis map is orientation-preserving, so the natural triangulation already
  // winds the caps to face up: the top cap keeps that order to face `+Y` while the
  // downward (base) cap reverses its winding to face `-Y`.
  const baseTriangles = reverseTriangleWinding(triangles)
  return [
    { role: 'top', positions: capPositions(polygon, triangles, height) },
    { role: 'base', positions: capPositions(polygon, baseTriangles, FILL_BASE_Y) },
    { role: 'junction', positions: sidePositions(polygon, height) },
  ]
}

/** The sections of a fill whose top is cut, in the order of {@link fillSections}. */
function cutFillSections({ top, base, sides }: CutSolid): GeometrySection[] {
  return [
    { role: 'top', positions: top },
    { role: 'base', positions: base },
    { role: 'junction', positions: sides.flatMap(({ positions }) => positions) },
  ]
}

/**
 * Builds a wall-junction fill as a solid prism rising from the datum (Y = 0) to
 * `height`: a top cap at `height`, a base cap at Y = 0, and one vertical side
 * face per polygon edge connecting them. Where a roof cuts the walls that meet there,
 * the top and the sides end at the lowest cut instead (ADR-0297). Every vertex passes
 * through `planToWorld`, so the fill shares the walls' axis map. Each section draws its
 * own surface role (`top`, `base`, then `junction` for the sides) through a
 * per-section material group. The mesh carries no `userData.entityId` (a junction is
 * not an entity, ADR-0082), but it carries a stable `userData.junctionKey` derived from
 * the fill's incident edge indexes so the fade pass can locate it and join it to its
 * junction's fade group while keeping it non-pickable.
 */
export function buildJunctionFill(
  fill: CutJunctionFill,
  height: number,
  materials: MaterialProvider,
): THREE.Mesh {
  const cut = cutSolidOver(fill.polygon, height, fill.topCut ?? [])
  const sections = cut === undefined ? fillSections(fill.polygon, height) : cutFillSections(cut)
  const mesh = junctionFillMesh(fill, sections, materials)
  omitCutTopEdges(mesh, sections, height)
  return mesh
}

/** The mesh of a fill from its sections, with one material group each and the key of its junction. */
export function junctionFillMesh(
  fill: JunctionFill,
  sections: GeometrySection[],
  materials: MaterialProvider,
): THREE.Mesh {
  const geometry = geometryFromSections(sections)
  const fillMaterials = sections.map((section) => materials.material(section.role))
  const mesh = new THREE.Mesh(geometry, fillMaterials)
  mesh.userData.junctionKey = fill.edgeIndexes.join(':')
  return mesh
}
