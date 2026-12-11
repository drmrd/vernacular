import { describe, expect, it } from 'vitest'
import { snapToDerivedGrid } from '../geometry/tolerance'
import { createFloor } from '../model/factories'
import { deriveRoofGeometry } from '../roof/roof-geometry'
import { GABLE_KINDS, sampleRoof } from '../roof/roof-samples-test-support'
import { roofSceneNode } from './roof-scene-node'

const CEILING_HEIGHT_MM = 2700
const GABLE_TOP_MM = 4200

const floor = createFloor('Ground', {
  id: 'f1',
  elevation: 0,
  defaultCeilingHeight: CEILING_HEIGHT_MM,
})
const roof = sampleRoof(GABLE_KINDS)
const geometry = deriveRoofGeometry(roof, floor)
const node = roofSceneNode(roof, floor)

function snappedPoint({ x, y }: { x: number; y: number }) {
  return { x: snapToDerivedGrid(x), y: snapToDerivedGrid(y) }
}

describe('the trim of a roof node', () => {
  it('carries the soffits of the derived geometry, snapped to the derived grid', () => {
    const expected = geometry.soffits.map((soffit) => ({
      ...soffit,
      height: snapToDerivedGrid(soffit.height),
      corners: soffit.corners.map(snappedPoint),
    }))

    expect(expected.length).toBeGreaterThan(0)
    expect(node.soffits).toEqual(expected)
  })

  it('carries the fascias of the derived geometry, snapped to the derived grid', () => {
    const expected = geometry.fascias.map((fascia) => ({
      ...fascia,
      from: snappedPoint(fascia.from),
      to: snappedPoint(fascia.to),
      bottom: snapToDerivedGrid(fascia.bottom),
      top: snapToDerivedGrid(fascia.top),
    }))

    expect(expected.length).toBeGreaterThan(0)
    expect(node.fascias).toEqual(expected)
  })

  it('carries the lines of the derived geometry', () => {
    expect(geometry.lines.length).toBeGreaterThan(0)
    expect(node.lines).toEqual(geometry.lines)
  })

  it('names the trim surface by the roof id', () => {
    expect(node.trimSurface).toEqual({ kind: 'roof-trim', roofId: roof.id })
  })

  it('reaches the ridge of the gable roof at the top', () => {
    expect(node.top).toBe(GABLE_TOP_MM)
  })
})
