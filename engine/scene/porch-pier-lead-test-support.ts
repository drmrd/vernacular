import type { PorchSceneNode } from '../../core'
import type * as THREE from 'three'

import { buildPorchDeck } from './porch-deck-builder'
import { meshesDrawnWith, planFacing, planTrianglesOf } from './porch-node-test-support'
import type { PlanTriangle, PlanVertex } from './porch-node-test-support'
import { buildPorchSupports } from './porch-support-builder'
import { materialNameOf, RecordingProvider } from './recording-provider-test-support'

const UPRIGHT = 0.01
const SAME_DIRECTION = 0.9999
const TOUCHING_MM = 0.5

type Span = [number, number]

const spanOf = (values: number[]): Span => [Math.min(...values), Math.max(...values)]

const overlap = (a: Span, b: Span): boolean =>
  Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > TOUCHING_MM

const isUpright = ({ normal }: PlanTriangle): boolean => Math.abs(normal.y) < UPRIGHT

/** Half of an upright rectangle has the same extent along and up as the whole rectangle. */
const uprightFacesOf = (meshes: THREE.Mesh[]): PlanTriangle[] =>
  meshes.flatMap(planTrianglesOf).filter(isUpright)

/** The upright faces of the piers of a porch. */
export const pierFacesOf = (node: PorchSceneNode): PlanTriangle[] =>
  uprightFacesOf(
    meshesDrawnWith(
      buildPorchSupports(node, new RecordingProvider()),
      materialNameOf('masonry', node.surfaces.piers),
    ),
  )

/** The upright faces under and around the deck: its sides and the aprons. */
export const deckAndApronFacesOf = (node: PorchSceneNode): PlanTriangle[] =>
  uprightFacesOf(
    meshesDrawnWith(
      buildPorchDeck(node, new RecordingProvider()),
      materialNameOf('trim', node.surfaces.trim),
    ),
  )

/**
 * How far the plane of `pier` stands in front of the plane of `sheet`, in millimeters, or null when
 * the two faces look in different directions or do not cover each other seen straight on.
 */
function leadOver(pier: PlanTriangle, sheet: PlanTriangle): number | null {
  if (pier.normal.dot(sheet.normal) < SAME_DIRECTION) return null
  const { x, y } = planFacing(pier.normal)
  const along = (corner: PlanVertex): number => corner.y * x - corner.x * y
  const outward = (corner: PlanVertex): number => corner.x * x + corner.y * y
  const covers = [along, (corner: PlanVertex) => corner.height].every((measure) =>
    overlap(spanOf(pier.corners.map(measure)), spanOf(sheet.corners.map(measure))),
  )
  return covers ? outward(pier.corners[0]) - outward(sheet.corners[0]) : null
}

/** The lead of each pier face over each sheet that it covers or that covers it. */
export const pierLeadsOver = (piers: PlanTriangle[], sheets: PlanTriangle[]): number[] =>
  piers.flatMap((pier) =>
    sheets.map((sheet) => leadOver(pier, sheet)).filter((lead) => lead !== null),
  )
