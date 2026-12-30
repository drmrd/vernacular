import * as THREE from 'three'

import {
  canonicalHoleLoop,
  canonicalOuterLoop,
  ceilingHeight,
  clearHolesOf,
  regionsOutsideRings,
  ringEdges,
  roomSlabThickness,
  roomSurfaceRef,
  splitEdgesAlong,
  splitEdgesAlongRing,
  type CeilingCovers,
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
import { withCeilingRegions } from './region-ceiling-sections'
import { buildBandMeshes, type StoryFinishes } from './room-slab-band'
import { FLOOR_DATUM_Y, pushWorldPoint, slabSidePositions } from './room-slab-sides'
import { withPlanUvs } from './surface-uvs'
import { buildSectionMesh } from './wall-surface-table'

/** The slab section that carries the floor surface: the only one that can draw an image. */
const SLAB_IMAGED_ROLE: SurfaceRole = 'top'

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
  holes: readonly (readonly Point[])[],
): RoomCapGeometry {
  const canonicalBoundary = canonicalOuterLoop([...boundary])
  const holeLoops = holes.map((hole) => canonicalHoleLoop([...hole]))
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
 * The caps of the floor slab: one per piece of the room's outer footprint outside the walls of the
 * rooms in it, less what cuts the room, so no cap lies under an inner room or a stack.
 */
function slabCaps(node: RoomSceneNode): RoomCapGeometry[] {
  return regionCaps(
    node.cut?.outer ??
      regionsOutsideRings(node.outerPolygon ?? node.clearPolygon, clearHolesOf(node)),
  )
}

/** The caps of the ceiling: one per ceiling piece of a cut room, or per piece of its clear floor. */
function ceilingCaps(node: RoomSceneNode): RoomCapGeometry[] {
  return regionCaps(node.cut?.ceiling ?? regionsOutsideRings(node.clearPolygon, clearHolesOf(node)))
}

/**
 * The loops that side faces can stand on: the outlines of the room's own caps, which keep an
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
  const voidSides = clearHolesOf(node).flatMap(ringEdges)
  return {
    floor: splitEdgesAlong(apart, voidSides).apart,
    band: splitEdgesAlong(along, node.sharedSides ?? []).apart,
  }
}

/** The floor surface of a slab: the top cap, and the sides that belong to it. */
function floorSurfaceSections(caps: RoomCapGeometry[], sidePositions: number[]): GeometrySection[] {
  const sections: GeometrySection[] = [
    {
      role: 'top',
      positions: caps.flatMap((cap) => slabCapPositions(cap.points, cap.triangles, FLOOR_DATUM_Y)),
    },
    { role: 'exteriorFace', positions: sidePositions },
  ]
  return sections.filter((section) => section.positions.length > 0)
}

/**
 * The mesh of the finished floor and the sides that belong to it. Each section draws its own
 * surface role through a per-section material group.
 */
function buildFloorSurfaceMesh(
  sections: GeometrySection[],
  materials: MaterialProvider,
  surface: SurfaceRef,
): THREE.Mesh {
  const topPlacement = materials.placement?.(SLAB_IMAGED_ROLE, surface)
  const drawn = sections.map((section) =>
    section.role === SLAB_IMAGED_ROLE ? withPlanUvs(section, 'up', topPlacement) : section,
  )
  const geometry = geometryFromSections(drawn)
  const slabMaterials = drawn.map((section) =>
    materials.material(section.role, section.role === SLAB_IMAGED_ROLE ? surface : undefined),
  )
  const mesh = new THREE.Mesh(geometry, slabMaterials)
  // The slab carries the floor surface of its own room, so a 3D pick returns that room's
  // surface and not the floor of the whole story.
  mesh.userData.surface = surface
  return mesh
}

/**
 * The base cap, a mesh of its own so that the edge overlay draws no line for it: over a story
 * below, its edge lies just above that story's ceiling, and a line there would show through.
 * The cap lies the inset above the foot of the sides, so a pick from below hits that ceiling,
 * which lies at the foot (ADR-0150).
 */
function buildBaseMesh(
  caps: RoomCapGeometry[],
  thickness: number,
  materials: MaterialProvider,
): THREE.Mesh {
  // The downward cap reverses the winding of the triangulation, which faces up.
  const height = FLOOR_DATUM_Y - thickness + SLAB_SIDE_FACE_INSET_MM
  const positions = caps.flatMap((cap) =>
    slabCapPositions(cap.points, reverseTriangleWinding(cap.triangles), height),
  )
  const mesh = new THREE.Mesh(
    geometryFromSections([{ role: 'slabBase', positions }]),
    materials.material('slabBase'),
  )
  limitEdgeOverlay(mesh, [])
  return mesh
}

/**
 * Builds the floor slab as a solid prism: a top cap at the floor datum (Y = 0),
 * a bottom cap at the foot of the slab, and vertical sides down to Y = -thickness along the
 * outline of every piece and, in a cut room, the holes of every piece. Over a story below, no
 * side stands where the slab meets another room (see `slabSideEdges`). Every
 * vertex passes through `planToWorld`, so the slab shares the walls' axis map.
 * The base cap is a mesh of its own, and the band has meshes of its own, if the slab has one.
 * A room that a stack or an inner room covers whole has no slab.
 */
function buildSlabMeshes(
  node: RoomSceneNode,
  materials: MaterialProvider,
  finishes: StoryFinishes,
): THREE.Mesh[] {
  const caps = slabCaps(node)
  if (caps.length === 0) return []
  const thickness = roomSlabThickness(node)
  const sides = slabSideEdges(node, caps)
  const surface = roomSurfaceRef('room-floor', node)
  const floorSections = floorSurfaceSections(caps, slabSidePositions(sides.floor, thickness))
  const base = buildBaseMesh(caps, thickness, materials)
  base.userData.surface = surface
  return [
    buildFloorSurfaceMesh(floorSections, materials, surface),
    base,
    ...buildBandMeshes(sides.band, node, { ...finishes, materials }),
  ]
}

/** What the surfaces of one room draw. */
export interface RoomFinishes extends StoryFinishes {
  /** What the finish regions cover of the ceiling, topmost first. Without it, none is drawn. */
  readonly ceilingCovers?: CeilingCovers['covers'] | undefined
}

/** The sections of the ceiling with their texture coordinates: one, and one more for each region. */
function ceilingSections(
  node: RoomSceneNode,
  materials: MaterialProvider,
  { ceilingCovers = [] }: RoomFinishes,
): GeometrySection[] {
  // The ceiling bounds the clear interior, not the full slab footprint that reaches the wall outer faces.
  const positions = ceilingCaps(node).flatMap((cap) =>
    slabCapPositions(cap.points, reverseTriangleWinding(cap.triangles), ceilingHeight(node)),
  )
  if (positions.length === 0) return []
  const whole: GeometrySection = {
    role: 'base',
    positions,
    ref: roomSurfaceRef('room-ceiling', node),
  }
  return withCeilingRegions(whole, ceilingCovers).map((section) =>
    withPlanUvs(section, 'down', materials.placement?.(section.role, section.ref)),
  )
}

/**
 * Builds the ceiling as downward-facing caps at the room's ceiling height, one
 * per ceiling piece of a cut room. The axis map is orientation-preserving, so the slab's cap triangulation
 * faces world `+Y` in its natural order; the ceiling reverses that winding to face
 * world `-Y` (down into the room) and draws the `base` role. A 3D pick from inside the room paints
 * what the ceiling draws there: the one surface of the mesh, or the surface of the section hit
 * where finish regions divide the ceiling.
 */
function buildCeilingMesh(
  node: RoomSceneNode,
  materials: MaterialProvider,
  finishes: RoomFinishes,
): THREE.Mesh | undefined {
  const sections = ceilingSections(node, materials, finishes)
  const [first, ...others] = sections
  if (first === undefined) return undefined
  if (others.length > 0) return buildSectionMesh(sections, materials)
  const geometry = geometryFromSections([first])
  const mesh = new THREE.Mesh(geometry, materials.material(first.role, first.ref))
  mesh.userData.surface = first.ref
  return mesh
}

/**
 * Builds the shell for one derived room, returning a group named with the
 * room's id and carrying `userData.entityId`, so a raycaster walks up to the
 * room. The group holds the floor slab meshes and the ceiling above them. A
 * mesh of the band that stands under a wall names that wall or bay itself, so
 * a click there stops at the mesh. The `finishes` say what the band and the ceiling draw.
 */
export function buildRoomShell(
  node: RoomSceneNode,
  materials: MaterialProvider,
  finishes: RoomFinishes = {},
): THREE.Group {
  const group = new THREE.Group()
  group.name = node.id
  group.userData.entityId = node.id
  for (const mesh of buildSlabMeshes(node, materials, finishes)) group.add(mesh)
  const ceiling = node.openToSky === true ? undefined : buildCeilingMesh(node, materials, finishes)
  if (ceiling !== undefined) group.add(ceiling)
  return group
}
