import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { roofBody } from './roof-body'
import { cornersMissingFromNeighbors, cornersOffOwnPlane, facesOf } from './roof-face-test-support'
import { roofLines } from './roof-lines'
import { LEFTOVER_SHARED_CORNER_ROOFS } from './roof-shared-corner-samples-test-support'
import { sampleRoof } from './roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const RIDGE_LENGTH_MM = 0.019
const STEEP_PITCH = 5
const LONG_SIDE_MM = 6000

/** A hip roof whose two hip faces meet along a ridge only 0.019 mm long. */
const BARELY_LONGER_HIP = sampleRoof(undefined, {
  pitch: STEEP_PITCH,
  outline: [
    { id: 'south', start: { x: 0, y: 0 }, kind: 'eave' },
    { id: 'east', start: { x: LONG_SIDE_MM + RIDGE_LENGTH_MM, y: 0 }, kind: 'eave' },
    { id: 'north', start: { x: LONG_SIDE_MM + RIDGE_LENGTH_MM, y: LONG_SIDE_MM }, kind: 'eave' },
    { id: 'west', start: { x: 0, y: LONG_SIDE_MM }, kind: 'eave' },
  ],
})

function ridgeLengths(): number[] {
  return roofLines(roofBody(BARELY_LONGER_HIP, FLOOR))
    .filter(({ kind }) => kind === 'ridge')
    .map(({ from, to }) => Math.hypot(to.x - from.x, to.y - from.y))
}

describe('roofFaces where two faces meet along a very short ridge', () => {
  it('keeps the two long faces four-cornered and the two end faces three-cornered', () => {
    const cornerCounts = facesOf(BARELY_LONGER_HIP).map(({ edgeId, corners }) => [
      edgeId,
      corners.length,
    ])

    expect(cornerCounts).toEqual([
      ['south', 4],
      ['east', 3],
      ['north', 4],
      ['west', 3],
    ])
  })

  it('lists the 0.019 mm ridge among the roof lines', () => {
    const lengths = ridgeLengths()

    expect(lengths).toHaveLength(1)
    expect(Math.abs((lengths[0] ?? 0) - RIDGE_LENGTH_MM)).toBeLessThanOrEqual(LENGTH_TOLERANCE_MM)
  })

  it('keeps every corner on the eave plane of its own face', () => {
    expect(cornersOffOwnPlane(BARELY_LONGER_HIP)).toEqual([])
  })
})

describe('roofFaces at near-straight eave corners that once left a corner off a neighbor', () => {
  it.each(LEFTOVER_SHARED_CORNER_ROOFS)(
    'gives a corner on a neighbor face its edge to that neighbor as well, for %s',
    (_label, roof) => {
      expect(cornersMissingFromNeighbors(roof)).toEqual([])
    },
  )
})
