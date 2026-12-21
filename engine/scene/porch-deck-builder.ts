import * as THREE from 'three'

import { type PorchApron, type PorchDeck, type PorchSceneNode, type SurfaceRef } from '../../core'
import type { MaterialProvider, SurfaceRole } from '../materials/material-provider'

import { reversedVertexOrder } from './geometry-utils'
import { PORCH_PART_ROLES } from './porch-part-roles'
import { singleSurfaceMesh } from './single-surface-mesh'
import { planSurfaceUvs, wallFaceUvs } from './surface-uvs'
import { levelFans, outlineSheets, sheetOf, type Sheet } from './upright-sheets'

const TRIM_ROLE: SurfaceRole = 'trim'

/** The sheets of one mesh and the downward face under them, if any. */
interface TrimParts {
  sheets: Sheet[]
  underside: number[]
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
  const positions = levelFans(deck.parts, deck.top)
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
  const { outline, parts, bottom, top } = deck
  const sheets = outlineSheets(outline, bottom, top)
  const underside = reversedVertexOrder(levelFans(parts, bottom))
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
