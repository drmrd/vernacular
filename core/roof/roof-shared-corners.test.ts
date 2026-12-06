import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Roof } from '../model/roof'
import { roofBody } from './roof-body'
import { cornersMissingFromNeighbors, cornersOffOwnPlane, facesOf } from './roof-face-test-support'
import { roofLines } from './roof-lines'
import { LEFTOVER_SHARED_CORNER_ROOFS } from './roof-shared-corner-samples-test-support'
import { expectWellShapedFace, sampleRoof } from './roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const RIDGE_LENGTH_MM = 0.019
const STEEP_PITCH = 5
const LONG_SIDE_MM = 6000

/** A multi-bend roof with two nearly equal planes, which give nearly parallel creases. */
const MULTI_BEND_NEARLY_EQUAL_PLANES: Roof = {
  id: 'roof-random',
  outline: [
    { id: 'edge-0', start: { x: 17030.753782684566, y: 6.990010653372802e-71 }, kind: 'eave' },
    { id: 'edge-1', start: { x: 15014.280067853004, y: 8038.53024193457 }, kind: 'eave' },
    {
      id: 'edge-1-second',
      start: { x: 15014.2714846849, y: -6.821205407716602e-12 },
      kind: 'eave',
    },
    { id: 'edge-2', start: { x: 15014.280067852995, y: -8038.5302419345835 }, kind: 'eave' },
    {
      id: 'edge-2-second',
      start: { x: 16023.018897502548, y: -4019.3910412269042 },
      kind: 'eave',
    },
  ],
  pitch: 0.1635938231166869,
  overhang: 1485,
  rakeOverhang: 401,
  plateHeight: 2004,
}

/** A twelve-edge roof of bent eaves between gables, with nearly equal planes. */
const BENT_EAVE_ROOF_WITH_GABLES: Roof = {
  id: 'roof-random',
  outline: [
    { id: 'edge-0', start: { x: 12203.539720721146, y: -1.0370557721793785e-183 }, kind: 'eave' },
    { id: 'edge-1', start: { x: 10941.502450185291, y: 5404.6189364105985 }, kind: 'abutting' },
    { id: 'edge-2', start: { x: 2438.404759259408, y: 11957.448053211012 }, kind: 'gable' },
    { id: 'edge-3', start: { x: -3435.923792556651, y: 11709.85949561146 }, kind: 'eave' },
    {
      id: 'edge-3-second-10',
      start: { x: -4643.612601909305, y: 11026.739456956426 },
      kind: 'eave',
    },
    { id: 'edge-3-second', start: { x: -5851.298874980159, y: 10343.614934424904 }, kind: 'eave' },
    {
      id: 'edge-3-second-second',
      start: { x: -7058.957729359969, y: 9660.441939847204 },
      kind: 'eave',
    },
    { id: 'edge-4', start: { x: -8266.576688098512, y: 8977.198425734221 }, kind: 'gable' },
    { id: 'edge-5', start: { x: -11395.22251914195, y: 4367.526239698963 }, kind: 'abutting' },
    { id: 'edge-6', start: { x: 7023.613326407012, y: -9979.741357186396 }, kind: 'eave' },
    { id: 'edge-6-second', start: { x: 8870.321214679278, y: -7908.429947611274 }, kind: 'eave' },
    { id: 'edge-7', start: { x: 10717.02018697879, y: -5837.110588905084 }, kind: 'abutting' },
  ],
  pitch: 0.29628648889609766,
  overhang: 0,
  rakeOverhang: 1374,
  plateHeight: 2001,
}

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

describe('roofFaces at near-straight eave corners that touch a neighbor face', () => {
  it.each(LEFTOVER_SHARED_CORNER_ROOFS)(
    'gives a corner on a neighbor face its edge to that neighbor as well, for %s',
    (_label, roof) => {
      expect(cornersMissingFromNeighbors(roof)).toEqual([])
    },
  )
})

describe('roofFaces on a multi-bend roof with two nearly equal planes', () => {
  it('gives every face a well-shaped outline with no zero-width needle', () => {
    for (const { corners } of facesOf(MULTI_BEND_NEARLY_EQUAL_PLANES)) {
      expectWellShapedFace(corners)
    }
  })

  it('keeps every corner on the eave plane of its own face', () => {
    expect(cornersOffOwnPlane(MULTI_BEND_NEARLY_EQUAL_PLANES)).toEqual([])
  })

  it('gives a corner on a neighbor face its edge to that neighbor as well', () => {
    expect(cornersMissingFromNeighbors(MULTI_BEND_NEARLY_EQUAL_PLANES)).toEqual([])
  })
})

describe('roofFaces on a twelve-edge roof of bent eaves between gables', () => {
  it('gives every face a well-shaped outline with no zero-width needle', () => {
    for (const { corners } of facesOf(BENT_EAVE_ROOF_WITH_GABLES)) {
      expectWellShapedFace(corners)
    }
  })

  it('keeps every corner on the eave plane of its own face', () => {
    expect(cornersOffOwnPlane(BENT_EAVE_ROOF_WITH_GABLES)).toEqual([])
  })

  it('gives a corner on a neighbor face its edge to that neighbor as well', () => {
    expect(cornersMissingFromNeighbors(BENT_EAVE_ROOF_WITH_GABLES)).toEqual([])
  })
})
