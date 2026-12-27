import * as THREE from 'three'

import {
  porchBaseFallback,
  porchMaterialFor,
  surfaceDrawnAs,
  type Point,
  type PorchApron,
  type PorchDeck,
  type PorchSceneNode,
  type Project,
  type SurfaceRef,
} from '../../core'
import type { MaterialProvider, SurfaceImagePlacement } from '../materials/material-provider'

import { reversedVertexOrder } from './geometry-utils'
import { PORCH_BASE_ROLES, PORCH_MATERIAL_ROLES } from './porch-material-roles'
import { singleSurfaceMesh, type SurfaceLook } from './single-surface-mesh'
import { planSurfaceUvs } from './surface-uvs'
import { facesOf, levelFans, outlineSheets, sheetOf, type Sheet } from './upright-sheets'

/**
 * The look of the base of the porch: the sides of the deck and the aprons. A node with no deck has
 * no aprons, so the material it resolves to draws nothing.
 */
function baseLookOf(node: PorchSceneNode, paint: Project['paint']): SurfaceLook {
  const { deck, surfaces } = node
  const fallback = porchBaseFallback(node)
  return {
    role: PORCH_BASE_ROLES[porchMaterialFor(deck?.material).id],
    ref: surfaceDrawnAs(
      paint,
      fallback === undefined ? [surfaces.base] : [surfaces.base, fallback],
    ),
    pickRef: surfaces.base,
  }
}

/** The sheets of one mesh and the downward face under them, if any. */
interface BaseParts {
  sheets: Sheet[]
  underside: number[]
}

function baseMesh(
  { sheets, underside }: BaseParts,
  look: SurfaceLook,
  materials: MaterialProvider,
): THREE.Mesh {
  return singleSurfaceMesh({ ...look, ...facesOf({ sheets, top: [], underside }) }, materials)
}

/** The placement turned so that the boards of the pattern run square to the house edge along `axis`. */
function turnedFromHouse(placement: SurfaceImagePlacement, axis: Point): SurfaceImagePlacement {
  const turnDeg = THREE.MathUtils.radToDeg(Math.atan2(axis.x, axis.y))
  return { ...placement, rotationDeg: placement.rotationDeg + turnDeg }
}

function topMesh(
  { deck, axis }: { deck: PorchDeck; axis: Point },
  floor: SurfaceRef,
  materials: MaterialProvider,
): THREE.Mesh {
  const positions = levelFans(deck.parts, deck.top)
  return singleSurfaceMesh(
    {
      role: PORCH_MATERIAL_ROLES[deck.material],
      positions,
      ref: floor,
      uvsFor: (placement) => planSurfaceUvs(positions, 'up', turnedFromHouse(placement, axis)),
    },
    materials,
  )
}

function sidesMesh(deck: PorchDeck, look: SurfaceLook, materials: MaterialProvider): THREE.Mesh {
  const { edge, parts, bottom, top } = deck
  const sheets = outlineSheets(edge, bottom, top)
  const underside = reversedVertexOrder(levelFans(parts, bottom))
  return baseMesh({ sheets, underside }, look, materials)
}

function apronMesh(apron: PorchApron, look: SurfaceLook, materials: MaterialProvider): THREE.Mesh {
  return baseMesh({ sheets: [sheetOf(apron)], underside: [] }, look, materials)
}

/** The top face and the sides of the deck, then one apron for each open edge, in the floor group's space. */
export function buildPorchDeck(
  node: PorchSceneNode,
  materials: MaterialProvider,
  paint?: Project['paint'],
): THREE.Group {
  const group = new THREE.Group()
  const base = baseLookOf(node, paint)
  if (node.deck !== undefined) {
    group.add(
      topMesh({ deck: node.deck, axis: node.axis }, node.surfaces.floor, materials),
      sidesMesh(node.deck, base, materials),
    )
  }
  for (const apron of node.aprons) group.add(apronMesh(apron, base, materials))
  return group
}
