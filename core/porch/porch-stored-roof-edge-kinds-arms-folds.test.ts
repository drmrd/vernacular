import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { porchArmPlacement, type PorchArmPlacement } from './porch-arm'
import {
  FLOOR_REF,
  bayToTheHousePorch,
  draggedOutline,
  edgeNamed,
  misfitEdgeIds,
  projectWithPorchOnTheHouse,
  rectanglePorch,
} from './porch-stored-roof-edge-kinds-test-support'

function corners(...pairs: [number, number][]): Point[] {
  return pairs.map(([x, y]) => ({ x, y }))
}

function outlineOf(placement: PorchArmPlacement) {
  if (!('outline' in placement)) throw new Error(`Expected an outline, got ${placement.refusal}`)
  return placement.outline
}

describe('an arm that gives an open edge of the porch the place of the house wall', () => {
  it('gives the edge that lies on the wall face the roof kind of an attached edge', () => {
    // The arm, x in [0, 10000] and y in [-1500, 0], covers the back of the porch, so its back edge
    // moves with its id to the side of the arm that lies on the wall face y = 0.
    const arm = corners([0, -1500], [10000, -1500], [10000, 0], [0, 0])

    const outline = outlineOf(
      porchArmPlacement(projectWithPorchOnTheHouse(rectanglePorch(-1000, false)), FLOOR_REF, arm),
    )

    expect(outline.filter((edge) => edge.kind === 'attached')).not.toHaveLength(0)
    expect(misfitEdgeIds(outline)).toEqual([])
  })
})

describe('an arm that re-marks an edge that the house wall no longer holds', () => {
  it('gives the edge that is stored attached, 500 from the wall, the roof kind of an open edge', () => {
    // The arm is x in [7000, 9000] and y in [-5500, -1500]. The back edge stays at y = -500.
    const arm = corners([7000, -5500], [9000, -5500], [9000, -1500], [7000, -1500])

    const outline = outlineOf(
      porchArmPlacement(projectWithPorchOnTheHouse(rectanglePorch(-500, true)), FLOOR_REF, arm),
    )

    expect(edgeNamed(outline, 'north').kind).toBe('open')
    expect(misfitEdgeIds(outline)).toEqual([])
  })
})

describe('a drag that folds a bay of the porch away', () => {
  const porch = bayToTheHousePorch()

  it('gives the edge that was on the house the roof kind of an open edge when the bay folds out', () => {
    // The end of the bay moves from the wall face to y = -1000, in line with the back of the bar.
    const outline = draggedOutline(
      porch,
      { kind: 'edge', edgeId: 'bay-end' },
      { x: 4000, y: -1000 },
    )

    expect(outline).toHaveLength(4)
    expect(outline.filter((edge) => edge.kind === 'attached')).toHaveLength(0)
    expect(misfitEdgeIds(outline)).toEqual([])
  })

  it('gives the edge that joins the house the roof kind of an attached edge when the back comes onto it', () => {
    // The back east of the bay moves to the wall face y = 0, in line with the end of the bay.
    const outline = draggedOutline(porch, { kind: 'edge', edgeId: 'back-east' }, { x: 7000, y: 0 })

    expect(outline.filter((edge) => edge.kind === 'attached')).toHaveLength(1)
    expect(misfitEdgeIds(outline)).toEqual([])
  })
})
