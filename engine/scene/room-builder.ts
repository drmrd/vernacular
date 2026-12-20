import * as THREE from 'three'

import {
  canonicalHoleLoop,
  canonicalOuterLoop,
  ceilingHeight,
  floorSlabThickness,
  leftNormal,
  planToWorld,
  shift,
  type PlanRegion,
  type Point,
  type RoomSceneNode,
  type SurfaceRef,
} from '../../core'
import type { MaterialProvider, SurfaceRole } from '../materials/material-provider'

import {
  geometryFromSections,
  reverseTriangleWinding,
  type GeometrySection,
  type Triangle,
} from './geometry-utils'
import { withPlanUvs } from './surface-uvs'

/** The finished-floor datum: the slab's top sits at local world Y = 0. */
const FLOOR_DATUM_Y = 0

/**
 * How far each slab side face is pulled inboard of its footprint boundary, in
 * plan millimeters. Two adjacent rooms both reach a shared wall centerline after
 * ADR-0129, so their side faces there are back to back with opposite normals and
 * coplanar; the depth-bias ladder cannot break that tie, because both faces draw
 * the same `exteriorFace` role and so carry the same offset. Pulling every side
 * face this far toward its own interior separates the two so neither wins by a
 * coin flip. The distance is far above the float32 geometric resolution at the
 * maximum plan extent and far below both the wall junction tolerance and any
 * visible threshold, so it removes the coincidence without reading as a gap
 * (ADR-0150).
 */
const SLAB_SIDE_FACE_INSET_MM = 0.1

/**
 * The inward unit normal of a canonical (plan counterclockwise) boundary edge:
 * the interior lies to the left, so `leftNormal` points into the slab. A
 * degenerate zero-length edge has no direction, so it stays put rather than
 * feeding `leftNormal` a divide by zero.
 */
function inwardEdgeNormal(start: Point, end: Point): Point {
  if (start.x === end.x && start.y === end.y) return { x: 0, y: 0 }
  return leftNormal(start, end)
}

/** The slab section that carries the floor surface: the only one that can draw an image. */
const SLAB_IMAGED_ROLE: SurfaceRole = 'top'

/** Pushes a plan boundary point, at the given height, as a world position. */
function pushWorldPoint(positions: number[], point: Point, height: number): void {
  const world = planToWorld(point, height)
  positions.push(world.x, world.y, world.z)
}

/** Positions for one horizontal cap (top or bottom) of the slab prism. */
function slabCapPositions(points: Point[], triangles: Triangle[], height: number): number[] {
  const positions: number[] = []
  for (const triangle of triangles) {
    for (const index of triangle) {
      pushWorldPoint(positions, points[index] as Point, height)
    }
  }
  return positions
}

/**
 * Positions for the vertical sides connecting the top and bottom caps. Each side
 * face is pulled `SLAB_SIDE_FACE_INSET_MM` inboard of its boundary edge, so two
 * adjacent rooms' faces along a shared wall centerline never share a plane. Each
 * edge is offset along its own inward normal with no corner miter, since the
 * corner divergence at a sub-millimeter offset is invisible. The top and base
 * caps still reach the boundary, so the footprint is unchanged.
 */
function loopSidePositions(boundary: Point[], thickness: number): number[] {
  const positions: number[] = []
  const bottomY = FLOOR_DATUM_Y - thickness
  for (let i = 0; i < boundary.length; i += 1) {
    const start = boundary[i] as Point
    const end = boundary[(i + 1) % boundary.length] as Point
    const inward = inwardEdgeNormal(start, end)
    const insetStart = shift(start, inward, SLAB_SIDE_FACE_INSET_MM)
    const insetEnd = shift(end, inward, SLAB_SIDE_FACE_INSET_MM)
    pushWorldPoint(positions, insetEnd, bottomY)
    pushWorldPoint(positions, insetEnd, FLOOR_DATUM_Y)
    pushWorldPoint(positions, insetStart, FLOOR_DATUM_Y)
    pushWorldPoint(positions, insetStart, bottomY)
    pushWorldPoint(positions, insetEnd, bottomY)
    pushWorldPoint(positions, insetStart, FLOOR_DATUM_Y)
  }
  return positions
}

/** The vertical sides of every loop, outlines and the holes of a cut room alike. */
function slabSidePositions(loops: Point[][], thickness: number): number[] {
  return loops.flatMap((loop) => loopSidePositions(loop, thickness))
}

/**
 * Triangulates the slab cap, cutting `holeLoops` out of `boundary`. The index
 * triples reference the concatenated point array `[...boundary, ...holeLoops.flat()]`.
 */
function slabCapTriangles(boundary: Point[], holeLoops: Point[][]): Triangle[] {
  const contour = boundary.map((p) => new THREE.Vector2(p.x, p.y))
  const holes = holeLoops.map((loop) => loop.map((p) => new THREE.Vector2(p.x, p.y)))
  return THREE.ShapeUtils.triangulateShape(contour, holes) as Triangle[]
}

/**
 * The room's horizontal cap triangulation, shared by the floor slab and the
 * ceiling. `triangles` index into `points` (the outer boundary followed by each
 * hole loop), so any interior void is already cut out.
 */
interface RoomCapGeometry {
  boundary: Point[]
  holeLoops: Point[][]
  points: Point[]
  triangles: Triangle[]
}

function roomCapGeometry(
  boundary: readonly Point[],
  holes?: readonly (readonly Point[])[],
): RoomCapGeometry {
  const canonicalBoundary = canonicalOuterLoop([...boundary])
  const holeLoops = (holes ?? []).map((hole) => canonicalHoleLoop([...hole]))
  return {
    boundary: canonicalBoundary,
    holeLoops,
    points: [...canonicalBoundary, ...holeLoops.flat()],
    triangles: slabCapTriangles(canonicalBoundary, holeLoops),
  }
}

function regionCaps(regions: readonly PlanRegion[]): RoomCapGeometry[] {
  return regions.map((region) => roomCapGeometry(region.outline, region.holes))
}

/**
 * The caps of the floor slab: one per piece of the cut room's outer footprint, so no cap
 * lies under a stack, or the room's own cap when no element cuts it.
 */
function slabCaps(node: RoomSceneNode): RoomCapGeometry[] {
  if (node.cut === undefined) {
    return [roomCapGeometry(node.outerPolygon ?? node.clearPolygon, node.holes)]
  }
  return regionCaps(node.cut.outer)
}

/** The caps of the ceiling: one per ceiling piece of a cut room, or the room's own clear cap. */
function ceilingCaps(node: RoomSceneNode): RoomCapGeometry[] {
  if (node.cut === undefined) return [roomCapGeometry(node.clearPolygon, node.holes)]
  return regionCaps(node.cut.ceiling)
}

/**
 * The loops that get side faces: the outline of the room's own cap, which keeps an
 * uncut interior void without side faces, or the outline and holes of every piece
 * of a cut room.
 */
function slabSideLoops(node: RoomSceneNode, caps: RoomCapGeometry[]): Point[][] {
  if (node.cut === undefined) return caps.map((cap) => cap.boundary)
  return caps.flatMap((cap) => [cap.boundary, ...cap.holeLoops])
}

/** The slab's three contiguous sections, in geometry order: top, base, sides. */
function slabSections(
  caps: RoomCapGeometry[],
  sideLoops: Point[][],
  thickness: number,
): GeometrySection[] {
  // The axis map is orientation-preserving, so the natural triangulation already
  // winds the caps to face up: the top cap keeps that order to face `+Y` while the
  // downward (base) cap reverses its winding to face `-Y`.
  return [
    {
      role: 'top',
      positions: caps.flatMap((cap) => slabCapPositions(cap.points, cap.triangles, FLOOR_DATUM_Y)),
    },
    {
      role: 'base',
      positions: caps.flatMap((cap) =>
        slabCapPositions(
          cap.points,
          reverseTriangleWinding(cap.triangles),
          FLOOR_DATUM_Y - thickness,
        ),
      ),
    },
    { role: 'exteriorFace', positions: slabSidePositions(sideLoops, thickness) },
  ]
}

/**
 * Builds the floor slab as a solid prism: a top cap at the floor datum (Y = 0),
 * a bottom cap at Y = -thickness, and vertical sides connecting them along the
 * outline of every piece and, in a cut room, the holes of every piece. Every
 * vertex passes through `planToWorld`, so the slab shares the walls' axis map.
 * Each section draws its own surface role through a per-section material group.
 * A room that a stack covers whole has no slab.
 */
function buildSlabMesh(
  node: RoomSceneNode,
  materials: MaterialProvider,
  floorId: string,
): THREE.Mesh | undefined {
  const caps = slabCaps(node)
  if (caps.length === 0) return undefined
  const surface: SurfaceRef = { kind: 'floor', floorId }
  const topPlacement = materials.placement?.(SLAB_IMAGED_ROLE, surface)
  const sections = slabSections(caps, slabSideLoops(node, caps), floorSlabThickness()).map(
    (section) =>
      section.role === SLAB_IMAGED_ROLE ? withPlanUvs(section, 'up', topPlacement) : section,
  )
  const geometry = geometryFromSections(sections)
  const slabMaterials = sections.map((section) =>
    materials.material(section.role, section.role === SLAB_IMAGED_ROLE ? surface : undefined),
  )
  const mesh = new THREE.Mesh(geometry, slabMaterials)
  // The slab carries its floor surface ref, so a 3D pick walks up to the same
  // SurfaceRef the 2D plan paints (ADR-0056); the active paint target stays
  // consistent across both views.
  mesh.userData.surface = surface
  return mesh
}

/**
 * Builds the ceiling as downward-facing caps at the room's ceiling height, one
 * per ceiling piece of a cut room. The axis map is orientation-preserving, so the slab's cap triangulation
 * faces world `+Y` in its natural order; the ceiling reverses that winding to face
 * world `-Y` (down into the room) and draws the `base` role.
 */
function buildCeilingMesh(
  node: RoomSceneNode,
  materials: MaterialProvider,
  floorId: string,
): THREE.Mesh | undefined {
  // The ceiling bounds the clear interior, not the full slab footprint that reaches the wall outer faces.
  const caps = ceilingCaps(node)
  if (caps.length === 0) return undefined
  const positions = caps.flatMap((cap) =>
    slabCapPositions(cap.points, reverseTriangleWinding(cap.triangles), ceilingHeight(node)),
  )
  const surface: SurfaceRef = { kind: 'ceiling', floorId }
  const placement = materials.placement?.('base', surface)
  const ceiling = withPlanUvs({ role: 'base', positions }, 'down', placement)
  const geometry = geometryFromSections([ceiling])
  const mesh = new THREE.Mesh(geometry, materials.material('base', surface))
  // The ceiling carries its own surface ref, so a 3D pick from inside the room paints it.
  mesh.userData.surface = surface
  return mesh
}

/**
 * Builds the shell for one derived room, returning a group named with the
 * room's id and carrying `userData.entityId`, so a raycaster walks up to the
 * room. The group holds the floor slab mesh and the ceiling above it.
 */
export function buildRoomShell(node: RoomSceneNode, materials: MaterialProvider): THREE.Group {
  const { floorId } = node
  const group = new THREE.Group()
  group.name = node.id
  group.userData.entityId = node.id
  const slab = buildSlabMesh(node, materials, floorId)
  if (slab !== undefined) group.add(slab)
  const ceiling = node.openToSky === true ? undefined : buildCeilingMesh(node, materials, floorId)
  if (ceiling !== undefined) group.add(ceiling)
  return group
}
