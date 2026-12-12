import * as THREE from 'three'

import {
  leftNormal,
  type Point,
  type PorchApron,
  type PorchDeck,
  type PorchSceneNode,
  type SurfaceRef,
} from '../../core'
import type { MaterialProvider } from '../materials/material-provider'

import {
  fanPositions,
  reversedVertexOrder,
  uprightQuadPositions,
  type UprightQuad,
} from './geometry-utils'
import { PORCH_PART_ROLES } from './porch-part-roles'
import { singleSurfaceMesh } from './single-surface-mesh'
import { planSurfaceUvs, wallFaceUvs } from './surface-uvs'

const TRIM_ROLE = 'trim'

/** An upright sheet and the plan direction it faces. */
export interface Sheet {
  positions: number[]
  outwardNormal: Point
}

/** The sheets of one mesh and the downward face under them, if any. */
interface TrimParts {
  sheets: Sheet[]
  underside: number[]
}

function levelFan(outline: Point[], height: number): number[] {
  return fanPositions(outline.map((corner) => ({ ...corner, height })))
}

/**
 * The sheet along `from` to `to`, facing the right of that direction. That is outward, because
 * core winds the porch outline counterclockwise.
 */
export function sheetOf(quad: UprightQuad): Sheet {
  return {
    positions: uprightQuadPositions(quad),
    outwardNormal: leftNormal(quad.to, quad.from),
  }
}

function trimMesh(
  { sheets, underside }: TrimParts,
  trim: SurfaceRef,
  materials: MaterialProvider,
): THREE.Mesh {
  return singleSurfaceMesh(
    {
      role: TRIM_ROLE,
      positions: [...sheets.flatMap((sheet) => sheet.positions), ...underside],
      ref: trim,
      uvsFor: (placement) => [
        ...sheets.flatMap((sheet) => wallFaceUvs(sheet.positions, sheet.outwardNormal, placement)),
        ...planSurfaceUvs(underside, 'down', placement),
      ],
    },
    materials,
  )
}

function topMesh(deck: PorchDeck, floor: SurfaceRef, materials: MaterialProvider): THREE.Mesh {
  const positions = levelFan(deck.outline, deck.top)
  return singleSurfaceMesh(
    {
      role: PORCH_PART_ROLES.deck,
      positions,
      ref: floor,
      uvsFor: (placement) => planSurfaceUvs(positions, 'up', placement),
    },
    materials,
  )
}

function sidesMesh(deck: PorchDeck, trim: SurfaceRef, materials: MaterialProvider): THREE.Mesh {
  const { outline, bottom, top } = deck
  const sheets = outline.map((from, index) =>
    sheetOf({ from, to: outline[(index + 1) % outline.length]!, bottom, top }),
  )
  const underside = reversedVertexOrder(levelFan(outline, bottom))
  return trimMesh({ sheets, underside }, trim, materials)
}

function apronMesh(apron: PorchApron, trim: SurfaceRef, materials: MaterialProvider): THREE.Mesh {
  return trimMesh({ sheets: [sheetOf(apron)], underside: [] }, trim, materials)
}

/** The top face and the sides of the deck, then one apron for each open edge, in the floor group's space. */
export function buildPorchDeck(node: PorchSceneNode, materials: MaterialProvider): THREE.Group {
  const group = new THREE.Group()
  const { floor, trim } = node.surfaces
  if (node.deck !== undefined) {
    group.add(topMesh(node.deck, floor, materials), sidesMesh(node.deck, trim, materials))
  }
  for (const apron of node.aprons) group.add(apronMesh(apron, trim, materials))
  return group
}
