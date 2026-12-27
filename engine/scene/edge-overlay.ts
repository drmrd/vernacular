import * as THREE from 'three'

import { edgeLines } from './edge-lines'
import { COMPONENTS_PER_VERTEX } from './geometry-utils'

/** The dark hidden-line color the surface edges draw in. */
export const EDGE_COLOR = 0x2b2b2b

/**
 * View-level display options for the surface edge overlay. The overlay is an opt-in
 * view toggle, off by default in Orbit, that amends the always-on stance of ADR-0078
 * (see ADR-0132). It styles the view only and is not model data, so it is never saved
 * to the project.
 */
export interface EdgeOverlayOptions {
  /** Draw the dark hidden-line edge overlay over every surface. Defaults to off. */
  edgeOverlay?: boolean
}

/** The `userData` key of the lines that the overlay draws on a mesh in place of all its edges. */
const OVERLAY_LINE_POSITIONS = 'edgeOverlayLinePositions'

/** The `userData` key of the lines that the overlay leaves out of all the edges of a mesh. */
const OVERLAY_OMITTED_LINE_POSITIONS = 'edgeOverlayOmittedLinePositions'

const COMPONENTS_PER_LINE = 2 * COMPONENTS_PER_VERTEX

const LIMITED_LINES_RENDER_ORDER = 1

/**
 * Makes the overlay draw only these lines on the mesh, two points for each line in the space of
 * the mesh. A mesh without a limit gets a line on every edge. A builder leaves out an edge that
 * lies just behind another surface: a line covers whole pixels, but takes its depth from the edge,
 * so on a surface seen at an angle it can win over one that hides it by a millimeter.
 */
export function limitEdgeOverlay(mesh: THREE.Mesh, linePositions: readonly number[]): void {
  mesh.userData[OVERLAY_LINE_POSITIONS] = linePositions
}

/**
 * Makes the overlay leave these lines out of the edges of the mesh, two points for each line in the
 * space of the mesh. A line must be a whole edge of one face, in the direction that the winding of
 * the face runs along it.
 */
export function omitFromEdgeOverlay(mesh: THREE.Mesh, linePositions: readonly number[]): void {
  mesh.userData[OVERLAY_OMITTED_LINE_POSITIONS] = linePositions
}

/** Raises the geometry of the mesh and, with it, the lines that the overlay leaves out. */
export function raiseWithOverlay(mesh: THREE.Mesh, height: number): void {
  mesh.geometry.translate(0, height, 0)
  const omitted = mesh.userData[OVERLAY_OMITTED_LINE_POSITIONS] as number[] | undefined
  if (omitted === undefined) return
  // The same steps at the same precision, so that the raised lines still equal the raised edges.
  const lines = new THREE.BufferGeometry()
  lines.setAttribute('position', new THREE.Float32BufferAttribute(omitted, COMPONENTS_PER_VERTEX))
  lines.translate(0, height, 0)
  omitFromEdgeOverlay(mesh, [...lines.getAttribute('position').array])
}

/** The positions cut into one group for each line. */
function lineGroups(positions: Float32Array): Float32Array[] {
  const lineCount = positions.length / COMPONENTS_PER_LINE
  return Array.from({ length: lineCount }, (_, index) =>
    positions.subarray(index * COMPONENTS_PER_LINE, (index + 1) * COMPONENTS_PER_LINE),
  )
}

/** Every edge of the mesh less the omitted ones, compared at the precision that a geometry stores. */
function edgeLinesOf(mesh: THREE.Mesh, material: THREE.Material): THREE.LineSegments {
  const lines = edgeLines(mesh.geometry, material)
  const omitted = mesh.userData[OVERLAY_OMITTED_LINE_POSITIONS] as number[] | undefined
  if (omitted === undefined) return lines
  const omittedKeys = new Set(lineGroups(new Float32Array(omitted)).map(String))
  const edges = lineGroups(lines.geometry.getAttribute('position').array as Float32Array)
  const drawn = edges.filter((edge) => !omittedKeys.has(String(edge)))
  lines.geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      drawn.flatMap((edge) => [...edge]),
      COMPONENTS_PER_VERTEX,
    ),
  )
  return lines
}

function overlayLines(mesh: THREE.Mesh, material: THREE.Material): THREE.LineSegments[] {
  const positions = mesh.userData[OVERLAY_LINE_POSITIONS] as number[] | undefined
  if (positions === undefined) return [edgeLinesOf(mesh, material)]
  if (positions.length === 0) return []
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, COMPONENTS_PER_VERTEX),
  )
  const lines = new THREE.LineSegments(geometry, material)
  // The renderer sorts by the center of each geometry. A line in a face must draw after the face
  // to show at an equal depth, and these lines have a center of their own.
  lines.renderOrder = LIMITED_LINES_RENDER_ORDER
  return [lines]
}

/**
 * Adds a dark, depth-tested edge line along every mesh in a built scene, so the
 * surfaces read against each other whatever the lighting and paint are. Each line
 * is a child of its mesh, so it inherits the mesh transform. It carries no entity
 * id, and `pickScene` skips any `THREE.Line`, so the hit-test passes a click through
 * it to the face behind; the accessibility proxies and the selection traversal
 * (which collect meshes by entity id) also ignore it. Depth testing is on, so the
 * geometry in front hides the lines behind it (a hidden-line look). A mesh can limit
 * its lines with `limitEdgeOverlay` or leave some out with `omitFromEdgeOverlay`. One
 * material is shared by every edge line.
 */
export function addEdgeOverlay(root: THREE.Object3D): void {
  const material = new THREE.LineBasicMaterial({ color: EDGE_COLOR })
  const meshes: THREE.Mesh[] = []
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object)
  })
  for (const mesh of meshes) {
    for (const lines of overlayLines(mesh, material)) mesh.add(lines)
  }
}

/**
 * Adds the edge overlay only when the view options turn it on, the single on/off gate
 * the scene build and the floor sub-group builders share so the decision lives in one
 * place rather than scattering conditionals across the builders. Defaults to off.
 */
export function applyEdgeOverlay(root: THREE.Object3D, options: EdgeOverlayOptions = {}): void {
  if (options.edgeOverlay !== true) return
  addEdgeOverlay(root)
}
