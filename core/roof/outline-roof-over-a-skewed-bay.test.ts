import { describe, expect, it } from 'vitest'
import { expectRing, houseFloor, houseProject } from '../bay/bay-house-test-support'
import { SKEWED_BOX } from '../bay/bay-two-depths-face-test-support'
import { deriveRoofGeometry, roofFormOf } from '../index'
import type { Point } from '../model/types'
import { deriveSceneGraph } from '../scene/scene-graph'
import { outlineRoof } from './outline-roof'

const FLOOR = { defaultCeilingHeight: 2700 }
const VALUES = { pitch: 0.5, overhang: 300 }

/** The outer corners of the bay: the corners of the one room that stand where the bay does. */
function outerCornersOfTheBay(): Point[] {
  const [room] = deriveSceneGraph(houseProject(houseFloor([SKEWED_BOX.bay]))).rooms
  return (room?.outerPolygon ?? []).filter(({ x }) => x > 3000 && x < 5000)
}

function roofOn(corners: readonly Point[]) {
  const result = outlineRoof(corners, VALUES)
  if (!('roof' in result)) throw new Error(`Expected a roof but got ${result.refusal}`)
  return result.roof
}

describe('a roof drawn over a skewed box bay', () => {
  it('has the outer corners of the slanted front to stand on', () => {
    expectRing(outerCornersOfTheBay(), [
      { x: 3025, y: -75 },
      { x: 3025, y: -673.966 },
      { x: 4975, y: -701.049 },
      { x: 4975, y: -75 },
    ])
  })

  it('is a hip roof on those corners, with a face on each side of the outline', () => {
    const roof = roofOn(outerCornersOfTheBay())

    const { faces } = deriveRoofGeometry(roof, FLOOR)

    expect(roofFormOf(roof.outline)).toBe('hip')
    expect(faces.map((face) => face.corners.length)).toEqual([3, 4, 3, 4])
  })
})
