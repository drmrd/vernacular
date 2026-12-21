/* eslint-disable no-magic-numbers -- the sides of the expected bodies are the coordinates of the sample T */
import type { RoofEdgeKind } from '../model/roof'
import { expectedBodies, type BodySide } from './porch-roof-body-sides-test-support'

/**
 * The T of the samples has its back along the house wall from x = 0 to 3000 (the front-wall edge),
 * then the mouth of the side arm from x = 3000 to 5000, then an open stretch from x = 5000 to the
 * east end. The rectangle across the front is divided at the end of the wall, into a lean-to piece
 * along the wall and a piece with an eave along the open stretch, which overlap across the mouth.
 * The side arm is a rectangle of its own.
 */
export function leanToPiece(): BodySide[] {
  return [
    ['front', 'eave', 0, -2000, 5000, -2000],
    ['side-open', 'eave', 5000, -2000, 5000, 0],
    ['front-wall', 'abutting', 5000, 0, 0, 0],
    ['west-end', 'eave', 0, 0, 0, -2000],
  ]
}

export function openPiece(eastEndX: number, rearKind: RoofEdgeKind = 'eave'): BodySide[] {
  return [
    ['front', 'eave', 3000, -2000, eastEndX, -2000],
    ['east-end', 'eave', eastEndX, -2000, eastEndX, 0],
    ['rear-open', rearKind, eastEndX, 0, 3000, 0],
    ['side-wall', 'abutting', 3000, 0, 3000, -2000],
  ]
}

export function sideArm(): BodySide[] {
  return [
    ['front', 'eave', 3000, -2000, 5000, -2000],
    ['side-open', 'eave', 5000, -2000, 5000, 4000],
    ['side-end', 'eave', 5000, 4000, 3000, 4000],
    ['side-wall', 'abutting', 3000, 4000, 3000, -2000],
  ]
}

export function teeBodies(eastEndX: number, rearKind: RoofEdgeKind = 'eave'): string[][] {
  return expectedBodies(leanToPiece(), openPiece(eastEndX, rearKind), sideArm())
}
