import { describe, expect, it } from 'vitest'
import { snapToDerivedGrid } from '../geometry/tolerance'
import { deriveRoofGeometry } from '../roof/roof-geometry'
import type { RoofFace } from '../roof/roof-faces'
import { HIP_KINDS, sampleRoof } from '../roof/roof-samples-test-support'
import { roofPlanesOf } from './roof-planes'

const FLOOR = { defaultCeilingHeight: 2700 }
const SLIVER_OFFSET_MM = 0.0004
const SLIVER_LENGTH_MM = 10000
const PLATE_HEIGHT_MM = 2700

const roof = sampleRoof(HIP_KINDS)
const geometry = deriveRoofGeometry(roof, FLOOR)

function sliverFace(edgeId: string): RoofFace {
  return {
    roofId: roof.id,
    edgeId,
    corners: [
      { x: 0, y: 0, height: PLATE_HEIGHT_MM },
      { x: SLIVER_LENGTH_MM, y: 0, height: PLATE_HEIGHT_MM },
      { x: SLIVER_LENGTH_MM / 2, y: SLIVER_OFFSET_MM, height: PLATE_HEIGHT_MM },
    ],
  }
}

function snappedCorners(face: RoofFace) {
  return face.corners.map(({ x, y, height }) => ({
    x: snapToDerivedGrid(x),
    y: snapToDerivedGrid(y),
    height: snapToDerivedGrid(height),
  }))
}

describe('roofPlanesOf', () => {
  it('holds the corners of each face of an edge, snapped to the derived grid, as that plane pieces', () => {
    const planes = roofPlanesOf(roof, geometry)

    for (const plane of planes) {
      const faces = geometry.faces.filter((face) => face.edgeId === plane.edgeId)
      expect(plane.pieces).toEqual(faces.map(snappedCorners))
    }
  })

  it('drops a sliver face and keeps the other pieces of the same plane', () => {
    const south = geometry.faces.filter((face) => face.edgeId === 'south')
    const withSliver = { ...geometry, faces: [sliverFace('south'), ...geometry.faces] }

    const plane = roofPlanesOf(roof, withSliver).find(({ edgeId }) => edgeId === 'south')

    expect(plane?.pieces).toEqual(south.map(snappedCorners))
  })

  it('drops a plane that is left with no piece', () => {
    const east = geometry.faces.filter((face) => face.edgeId === 'east')
    const onlySliverSouth = { ...geometry, faces: [sliverFace('south'), ...east] }

    const planes = roofPlanesOf(roof, onlySliverSouth)

    expect(planes.map(({ edgeId }) => edgeId)).toEqual(['east'])
  })

  it('refuses a face whose edge the roof does not have, naming that edge', () => {
    const ghostFace = { ...geometry.faces[0]!, edgeId: 'ghost-edge' }

    expect(() => roofPlanesOf(roof, { ...geometry, faces: [ghostFace] })).toThrow(
      /has no edge ghost-edge/,
    )
  })
})
