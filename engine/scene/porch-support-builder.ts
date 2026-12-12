import * as THREE from 'three'

import {
  leftPerp,
  planToWorld,
  shift,
  subtract,
  unit,
  type Point,
  type PorchBeam,
  type PorchColumn,
  type PorchSceneNode,
  type SurfaceRef,
} from '../../core'
import type { MaterialProvider, SurfaceRole } from '../materials/material-provider'

import { COMPONENTS_PER_VERTEX, fanPositions, reversedVertexOrder } from './geometry-utils'
import { sheetOf } from './porch-deck-builder'
import { singleSurfaceMesh } from './single-surface-mesh'
import { planSurfaceUvs, wallFaceUvs } from './surface-uvs'

const COLUMN_ROLE: SurfaceRole = 'trim'
const PIER_ROLE: SurfaceRole = 'masonry'
const BEAM_ROLE: SurfaceRole = 'trim'
const ROUND_SIDES = 24
const FULL_TURN = Math.PI * 2

/** A convex counterclockwise plan outline lifted between two heights, drawn as one surface. */
interface Prism {
  outline: Point[]
  bottom: number
  top: number
}

/** A prism and the role and surface it is drawn with. */
interface DrawnPrism {
  prism: Prism
  role: SurfaceRole
  ref: SurfaceRef
}

/** The corners of a square `width` wide around `center`, turned to `axis`, counterclockwise. */
function squareOutline(center: Point, width: number, axis: Point): Point[] {
  const half = width / 2
  const across = leftPerp(axis)
  return [
    [-half, -half],
    [half, -half],
    [half, half],
    [-half, half],
  ].map(([along, side]) => shift(shift(center, axis, along!), across, side!))
}

function roundOutline(center: Point, width: number): Point[] {
  return Array.from({ length: ROUND_SIDES }, (_, side) => {
    const angle = (FULL_TURN * side) / ROUND_SIDES
    return shift(center, { x: Math.cos(angle), y: Math.sin(angle) }, width / 2)
  })
}

function levelFan(outline: Point[], height: number): number[] {
  return fanPositions(outline.map((corner) => ({ ...corner, height })))
}

/** The positions with `origin` taken off each vertex, so the mesh keeps its precision near zero. */
function relativeTo(positions: number[], origin: THREE.Vector3): number[] {
  const components = [origin.x, origin.y, origin.z]
  return positions.map((value, index) => value - components[index % COMPONENTS_PER_VERTEX]!)
}

/** The middle of the outline's corners, at the prism's bottom, as a point of the floor group. */
function originOf({ outline, bottom }: Prism): THREE.Vector3 {
  const total = outline.reduce((sum, corner) => shift(sum, corner, 1), { x: 0, y: 0 })
  const middle = { x: total.x / outline.length, y: total.y / outline.length }
  const { x, y, z } = planToWorld(middle, bottom)
  return new THREE.Vector3(x, y, z)
}

function prismMesh({ prism, role, ref }: DrawnPrism, materials: MaterialProvider): THREE.Mesh {
  const { outline, bottom, top } = prism
  const origin = originOf(prism)
  const sheets = outline.map((from, index) =>
    sheetOf({ from, to: outline[(index + 1) % outline.length]!, bottom, top }),
  )
  const cap = levelFan(outline, top)
  const underside = reversedVertexOrder(levelFan(outline, bottom))
  const mesh = singleSurfaceMesh(
    {
      role,
      positions: relativeTo(
        [...sheets.flatMap((sheet) => sheet.positions), ...cap, ...underside],
        origin,
      ),
      ref,
      uvsFor: (placement) => [
        ...sheets.flatMap((sheet) => wallFaceUvs(sheet.positions, sheet.outwardNormal, placement)),
        ...planSurfaceUvs(cap, 'up', placement),
        ...planSurfaceUvs(underside, 'down', placement),
      ],
    },
    materials,
  )
  mesh.position.copy(origin)
  return mesh
}

function columnOutline(column: PorchColumn, axis: Point): Point[] {
  return column.shape === 'round'
    ? roundOutline(column.position, column.width)
    : squareOutline(column.position, column.width, axis)
}

function beamOutline({ from, to, width }: PorchBeam): Point[] {
  const side = leftPerp(unit(subtract(to, from)))
  const half = width / 2
  return [
    shift(from, side, -half),
    shift(to, side, -half),
    shift(to, side, half),
    shift(from, side, half),
  ]
}

function risesAbove({ top, bottom }: { top: number; bottom: number }): boolean {
  return top > bottom
}

/** The columns, piers, and beams of a porch, each one mesh, in the floor group's space. */
export function buildPorchSupports(node: PorchSceneNode, materials: MaterialProvider): THREE.Group {
  const group = new THREE.Group()
  const { columns, piers, trim } = node.surfaces
  for (const column of node.columns.filter(risesAbove)) {
    const { bottom, top } = column
    const prism = { outline: columnOutline(column, node.axis), bottom, top }
    group.add(prismMesh({ prism, role: COLUMN_ROLE, ref: columns }, materials))
  }
  for (const pier of node.piers.filter(risesAbove)) {
    const outline = squareOutline(pier.position, pier.width, node.axis)
    group.add(prismMesh({ prism: { ...pier, outline }, role: PIER_ROLE, ref: piers }, materials))
  }
  for (const beam of node.beams.filter(risesAbove)) {
    const prism = { ...beam, outline: beamOutline(beam) }
    group.add(prismMesh({ prism, role: BEAM_ROLE, ref: trim }, materials))
  }
  return group
}
