import { describe, expect, it } from 'vitest'
import { createFloor } from '../model/factories'
import { hasLine, hasLineThrough, between, ofKind } from '../roof/joined-roof-lines-test-support'
import { totalArea } from '../roof/joined-roof-samples-test-support'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../porch/porch-samples-test-support'
import { porchSceneNode } from './porch-scene-node'
import type { RoofSceneNode } from './roof-scene-node'

/**
 * The sample porch is 6000 by 2400 with the house to the north, a plate at 2700, a pitch of 0.25,
 * and an overhang of 300. Its eaves stand at 2700 - 300 * 0.25 = 2625, so the roof spreads over
 * x from -300 to 6300 and y from -300 to 2400, and the hips meet the wall at x = 2400 and
 * x = 3600, 2700 mm in from each eave corner, at 2625 + 2700 * 0.25 = 3300.
 */
const EAVE_HEIGHT_MM = 2625
const WALL_HEIGHT_MM = 3300
const SOUTH_PLANE_AREA_MM2 = ((6600 + 1200) / 2) * 2700
const SIDE_PLANE_AREA_MM2 = (2700 * 2700) / 2

const roof: RoofSceneNode = (() => {
  const node = porchSceneNode(samplePorch(), {
    floor: createFloor('Ground', {
      id: 'floor-1',
      elevation: SAMPLE_PORCH_CONTEXT.floor.elevation,
      defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
    }),
    gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation,
  }).roof
  if (node === undefined) throw new Error('the sample porch has a roof')
  return node
})()

const areaOf = (edgeId: string): number =>
  totalArea(
    roof.planes
      .filter((plane) => plane.edgeId === edgeId)
      .flatMap((plane) => plane.pieces.map((piece) => [...piece])),
  )

describe('the roof node of a rectangular porch', () => {
  it('has one plane for each open edge, painted as a porch roof plane', () => {
    expect(roof.planes.map((plane) => plane.edgeId).sort()).toStrictEqual(['east', 'south', 'west'])
    for (const plane of roof.planes) {
      expect(plane.surface).toStrictEqual({
        kind: 'porch-roof',
        porchId: 'porch-sample',
        edgeId: plane.edgeId,
      })
    }
  })

  it('covers the trapezoid in front and a triangle on each side', () => {
    expect(areaOf('south')).toBeCloseTo(SOUTH_PLANE_AREA_MM2, 0)
    expect(areaOf('east')).toBeCloseTo(SIDE_PLANE_AREA_MM2, 0)
    expect(areaOf('west')).toBeCloseTo(SIDE_PLANE_AREA_MM2, 0)
  })

  it('runs a hip from each front eave corner to the wall', () => {
    const hips = ofKind(roof.lines, 'hip')

    expect(hips).toHaveLength(2)
    expect(hasLine(hips, between([-300, -300, EAVE_HEIGHT_MM], [2400, 2400, WALL_HEIGHT_MM]))).toBe(
      true,
    )
    expect(hasLine(hips, between([6300, -300, EAVE_HEIGHT_MM], [3600, 2400, WALL_HEIGHT_MM]))).toBe(
      true,
    )
  })

  it('abuts the house along the wall between the hips, and has no valley or ridge', () => {
    expect(hasLineThrough(roof.lines, 'abutment', { x: 3000, y: 2400 })).toBe(true)
    expect(ofKind(roof.lines, 'valley')).toHaveLength(0)
    expect(ofKind(roof.lines, 'ridge')).toHaveLength(0)
  })

  it('draws a fascia and a soffit along each open edge and none along the wall', () => {
    expect(new Set(roof.fascias.map((fascia) => fascia.edgeId))).toStrictEqual(
      new Set(['east', 'south', 'west']),
    )
    expect(new Set(roof.soffits.map((soffit) => soffit.edgeId))).toStrictEqual(
      new Set(['east', 'south', 'west']),
    )
  })
})
