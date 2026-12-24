import * as THREE from 'three'

import {
  canonicalHoleLoop,
  canonicalOuterLoop,
  ceilingHeight,
  leftNormal,
  planToWorld,
  ringEdges,
  roomSlabThickness,
  shift,
  splitEdgesAlong,
  splitEdgesAlongRing,
  type PlanEdge,
  type PlanRegion,
  type Point,
  type RoomSceneNode,
  type SurfaceRef,
} from '../../core'
import type { MaterialProvider, SurfaceRole } from '../materials/material-provider'

import { limitEdgeOverlay } from './edge-overlay'
import {
  SLAB_SIDE_FACE_INSET_MM,
  geometryFromSections,
  reverseTriangleWinding,
  type GeometrySection,
  type Triangle,
} from './geometry-utils'
import { slabLinePositions } from './room-slab-drawn-lines'
import { withPlanUvs } from './surface-uvs'

/** The finished-floor datum: the slab's top sits at local world Y = 0. */
const FLOOR_DATUM_Y = 0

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
 * The plan line that the side face of a boundary edge stands on, `SLAB_SIDE_FACE_INSET_MM`
 * inboard of the edge, so two adjacent rooms' faces along a shared wall centerline never share a
 * plane. Each edge is offset along its own inward normal with no corner miter, since the corner
 * divergence at a sub-millimeter offset is invisible. The top and base caps still reach the
 * boundary, so the footprint is unchanged.
 */
function insetEdge({ from, to }: PlanEdge): PlanEdge {
  const inward = inwardEdgeNormal(from, to)
  return {
    from: shift(from, inward, SLAB_SIDE_FACE_INSET_MM),
    to: shift(to, inward, SLAB_SIDE_FACE_INSET_MM),
  }
}

/** Positions for the vertical side connecting the top and bottom caps along one edge. */
function edgeSidePositions(edge: PlanEdge, thickness: number): number[] {
  const positions: number[] = []
  const bottomY = FLOOR_DATUM_Y - thickness
  const { from: insetStart, to: insetEnd } = insetEdge(edge)
  pushWorldPoint(positions, insetEnd, bottomY)
  pushWorldPoint(positions, insetEnd, FLOOR_DATUM_Y)
  pushWorldPoint(positions, insetStart, FLOOR_DATUM_Y)
  pushWorldPoint(positions, insetStart, bottomY)
  pushWorldPoint(positions, insetEnd, bottomY)
  pushWorldPoint(positions, insetStart, FLOOR_DATUM_Y)
  return positions
}

function slabSidePositions(edges: readonly PlanEdge[], thickness: number): number[] {
  return edges.flatMap((edge) => edgeSidePositions(edge, thickness))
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
 * The loops that side faces can stand on: the outline of the room's own cap, which keeps an
 * uncut interior void without side faces, or the outline and holes of every piece
 * of a cut room. An uncut room must build exactly as it did before elements could cut it,
 * which is why only a cut room's holes are here.
 */
function slabSideLoops(node: RoomSceneNode, caps: RoomCapGeometry[]): Point[][] {
  if (node.cut === undefined) return caps.map((cap) => cap.boundary)
  return caps.flatMap((cap) => [cap.boundary, ...cap.holeLoops])
}

/**
 * The side edges of the slab, outlines and the holes of a cut room alike, split by the mesh that
 * draws them. Over a story below, the sides along the room's outline are the band, and an edge
 * that runs on past a corner of that outline is split there. The sides that a cut adds stay with
 * the floor. No face stands along another room there, neither beside the outline nor around a void:
 * the slabs meet, and the foot of a face would show as a line on the ceiling below.
 */
function slabSideEdges(node: RoomSceneNode, caps: RoomCapGeometry[]) {
  const edges = slabSideLoops(node, caps).flatMap(ringEdges)
  if (node.slabThickness === undefined) return { floor: edges, band: [] }
  const { along, apart } = splitEdgesAlongRing(edges, node.outerPolygon ?? node.clearPolygon)
  const voidSides = (node.holes ?? []).flatMap(ringEdges)
  return {
    floor: splitEdgesAlong(apart, voidSides).apart,
    band: splitEdgesAlong(along, node.sharedSides ?? []).apart,
  }
}

/** What the floor surface mesh of a slab is built from. */
interface SlabShape {
  caps: RoomCapGeometry[]
  sides: readonly PlanEdge[]
  thickness: number
}

/**
 * The slab's contiguous sections, in geometry order: top, base, sides. The base cap alone
 * lies the inset above the foot of the sides, so a pick from below hits the ceiling of the story
 * below, which lies at the foot (ADR-0150).
 */
function slabSections({ caps, sides, thickness }: SlabShape): GeometrySection[] {
  // The axis map is orientation-preserving, so the natural triangulation already
  // winds the caps to face up: the top cap keeps that order to face `+Y` while the
  // downward (base) cap reverses its winding to face `-Y`.
  const sections: GeometrySection[] = [
    {
      role: 'top',
      positions: caps.flatMap((cap) => slabCapPositions(cap.points, cap.triangles, FLOOR_DATUM_Y)),
    },
    {
      role: 'slabBase',
      positions: caps.flatMap((cap) =>
        slabCapPositions(
          cap.points,
          reverseTriangleWinding(cap.triangles),
          FLOOR_DATUM_Y - thickness + SLAB_SIDE_FACE_INSET_MM,
        ),
      ),
    },
    { role: 'exteriorFace', positions: slabSidePositions(sides, thickness) },
  ]
  return sections.filter((section) => section.positions.length > 0)
}

/**
 * The lines of the top cap and of the side faces. The base cap has none: its edge lies just above
 * the ceiling of the story below, and a line there would show through that ceiling.
 */
function floorSurfaceLinePositions({ caps, sides, thickness }: SlabShape): number[] {
  return slabLinePositions({
    capEdges: caps.flatMap((cap) => [cap.boundary, ...cap.holeLoops]).flatMap(ringEdges),
    sideFeet: sides.map(insetEdge),
    top: FLOOR_DATUM_Y,
    bottom: FLOOR_DATUM_Y - thickness,
  })
}

/**
 * The mesh of the slab that carries the floor surface. Each section draws its own surface role
 * through a per-section material group.
 */
function buildFloorSurfaceMesh(
  shape: SlabShape,
  materials: MaterialProvider,
  floorId: string,
): THREE.Mesh {
  const surface: SurfaceRef = { kind: 'floor', floorId }
  const topPlacement = materials.placement?.(SLAB_IMAGED_ROLE, surface)
  const sections = slabSections(shape).map((section) =>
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
  limitEdgeOverlay(mesh, floorSurfaceLinePositions(shape))
  return mesh
}

/** The band carries no surface ref, so a pick on it gives the room and nothing to paint. */
function buildBandMesh(positions: number[], materials: MaterialProvider): THREE.Mesh {
  const geometry = geometryFromSections([{ role: 'exteriorFace', positions }])
  return new THREE.Mesh(geometry, materials.material('exteriorFace'))
}

/**
 * Builds the floor slab as a solid prism: a top cap at the floor datum (Y = 0),
 * a bottom cap at the foot of the slab, and vertical sides down to Y = -thickness along the
 * outline of every piece and, in a cut room, the holes of every piece. Over a story below, no
 * side stands where the slab meets another room (see `slabSideEdges`). Every
 * vertex passes through `planToWorld`, so the slab shares the walls' axis map.
 * The band, if the slab has one, is a mesh of its own.
 * A room that a stack covers whole has no slab.
 */
function buildSlabMeshes(
  node: RoomSceneNode,
  materials: MaterialProvider,
  floorId: string,
): THREE.Mesh[] {
  const caps = slabCaps(node)
  if (caps.length === 0) return []
  const thickness = roomSlabThickness(node)
  const sides = slabSideEdges(node, caps)
  const shape = { caps, sides: sides.floor, thickness }
  const slab = buildFloorSurfaceMesh(shape, materials, floorId)
  if (sides.band.length === 0) return [slab]
  return [slab, buildBandMesh(slabSidePositions(sides.band, thickness), materials)]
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
 * room. The group holds the floor slab meshes and the ceiling above them.
 */
export function buildRoomShell(node: RoomSceneNode, materials: MaterialProvider): THREE.Group {
  const { floorId } = node
  const group = new THREE.Group()
  group.name = node.id
  group.userData.entityId = node.id
  for (const mesh of buildSlabMeshes(node, materials, floorId)) group.add(mesh)
  const ceiling = node.openToSky === true ? undefined : buildCeilingMesh(node, materials, floorId)
  if (ceiling !== undefined) group.add(ceiling)
  return group
}
