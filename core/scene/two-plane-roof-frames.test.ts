import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { createFloor } from '../model/factories'
import type { Roof } from '../model/roof'
import {
  gambrelRoof,
  mansardRoof,
  MANSARD_BREAK_RUN_MM,
  MANSARD_LOWER_PITCH,
  MANSARD_PLATE_HEIGHT_MM,
  MANSARD_UPPER_PITCH,
} from '../roof/two-plane-roof-samples-test-support'
import { deriveRoofGeometry } from '../roof/roof-geometry'
import { roofPlanesOf } from './roof-planes'
import { roofSceneNode, type RoofPlaneNode } from './roof-scene-node'
import type { SurfaceFrame, SurfacePoint } from './surface-frame'

const FRAME_DIGITS = 6
const UPPER_TIER = 1
const OVERHANG_MM = 300
const LOWER_SLOPE_LENGTH = Math.hypot(1, MANSARD_LOWER_PITCH)
const UPPER_SLOPE_LENGTH = Math.hypot(1, MANSARD_UPPER_PITCH)
/** The slope length of the lower plane from the plate line up to the break: 1000 * hypot(1, 2). */
const BREAK_V_MM = MANSARD_BREAK_RUN_MM * LOWER_SLOPE_LENGTH
const PLATE = MANSARD_PLATE_HEIGHT_MM

const floor = createFloor('Ground', { id: 'f1', elevation: 0, defaultCeilingHeight: 2438 })

interface Point2 {
  x: number
  y: number
}

interface SideFrames {
  side: string
  inward: Point2
  uAxis: Point2
  /** The foot of the plan origin on the side's plate line, at the plate height. */
  lowerOrigin: SurfacePoint
  /** On the upper plane, one lower slope length (1000 * hypot(1, 2) mm) below the break line. */
  upperOrigin: SurfacePoint
  /** Two points on the side's break line of the mansard (height 5000). */
  mansardBreak: [SurfacePoint, SurfacePoint]
  gambrelBreak?: [SurfacePoint, SurfacePoint]
}

const at = (x: number, y: number, height: number): SurfacePoint => ({ x, y, height })

const SIDE_FRAMES: SideFrames[] = [
  {
    side: 'south',
    inward: { x: 0, y: 1 },
    uAxis: { x: 1, y: 0 },
    lowerOrigin: at(0, 0, PLATE),
    upperOrigin: at(0, -1000, 4000),
    mansardBreak: [at(1000, 1000, 5000), at(9000, 1000, 5000)],
    gambrelBreak: [at(0, 1000, 5000), at(10000, 1000, 5000)],
  },
  {
    side: 'east',
    inward: { x: -1, y: 0 },
    uAxis: { x: 0, y: 1 },
    lowerOrigin: at(10000, 0, PLATE),
    upperOrigin: at(11000, 0, 4000),
    mansardBreak: [at(9000, 1000, 5000), at(9000, 7000, 5000)],
  },
  {
    side: 'north',
    inward: { x: 0, y: -1 },
    uAxis: { x: -1, y: 0 },
    lowerOrigin: at(0, 8000, PLATE),
    upperOrigin: at(0, 9000, 4000),
    mansardBreak: [at(9000, 7000, 5000), at(1000, 7000, 5000)],
    gambrelBreak: [at(10000, 7000, 5000), at(0, 7000, 5000)],
  },
  {
    side: 'west',
    inward: { x: 1, y: 0 },
    uAxis: { x: 0, y: -1 },
    lowerOrigin: at(0, 0, PLATE),
    upperOrigin: at(-1000, 0, 4000),
    mansardBreak: [at(1000, 7000, 5000), at(1000, 1000, 5000)],
  },
]

function planeOf(roof: Roof, edgeId: string, tier?: number): RoofPlaneNode {
  const plane = roofSceneNode(roof, floor).planes.find(
    (candidate) => candidate.edgeId === edgeId && candidate.tier === tier,
  )
  if (plane === undefined) throw new Error(`no plane for edge ${edgeId} and tier ${tier}`)
  return plane
}

function expectPoint(actual: SurfacePoint, expected: SurfacePoint): void {
  expect(actual.x).toBeCloseTo(expected.x, FRAME_DIGITS)
  expect(actual.y).toBeCloseTo(expected.y, FRAME_DIGITS)
  expect(actual.height).toBeCloseTo(expected.height, FRAME_DIGITS)
}

function dotOf(a: SurfacePoint, b: SurfacePoint): number {
  return a.x * b.x + a.y * b.y + a.height * b.height
}

function minus(a: SurfacePoint, b: SurfacePoint): SurfacePoint {
  return { x: a.x - b.x, y: a.y - b.y, height: a.height - b.height }
}

function uOf(point: SurfacePoint, frame: SurfaceFrame): number {
  return dotOf(minus(point, frame.origin), frame.uAxis)
}

function vOf(point: SurfacePoint, frame: SurfaceFrame): number {
  return dotOf(minus(point, frame.origin), frame.vAxis)
}

function distanceFromFramePlane(point: SurfacePoint, frame: SurfaceFrame): number {
  const { uAxis: u, vAxis: v } = frame
  const normal = {
    x: u.y * v.height - u.height * v.y,
    y: u.height * v.x - u.x * v.height,
    height: u.x * v.y - u.y * v.x,
  }
  return Math.abs(dotOf(minus(point, frame.origin), normal))
}

const TWO_PLANE_ROOFS: Array<[string, Roof]> = [
  ['a mansard', mansardRoof()],
  ['a gambrel', gambrelRoof()],
  ['a mansard with an overhang', mansardRoof({ overhang: OVERHANG_MM })],
  ['a gambrel with an overhang', gambrelRoof({ overhang: OVERHANG_MM })],
]

interface TieredRoof {
  name: string
  tierName: string
  roof: Roof
  tier: number | undefined
}

function withTiers([name, roof]: [string, Roof]): TieredRoof[] {
  return [
    { name, tierName: 'lower', roof, tier: undefined },
    { name, tierName: 'upper', roof, tier: UPPER_TIER },
  ]
}

describe('the lower frame of a mansard plane', () => {
  it.each(SIDE_FRAMES)(
    'starts on the plate line of the $side edge and runs up the lower slope',
    ({ side, inward, uAxis, lowerOrigin }) => {
      const { frame } = planeOf(mansardRoof(), side)

      expectPoint(frame.origin, lowerOrigin)
      expectPoint(frame.uAxis, { ...uAxis, height: 0 })
      expectPoint(frame.vAxis, {
        x: inward.x / LOWER_SLOPE_LENGTH,
        y: inward.y / LOWER_SLOPE_LENGTH,
        height: MANSARD_LOWER_PITCH / LOWER_SLOPE_LENGTH,
      })
    },
  )

  it('starts on the plate line at the plate height, not at the eave, when the roof has an overhang', () => {
    for (const { side, lowerOrigin } of SIDE_FRAMES) {
      expectPoint(planeOf(mansardRoof({ overhang: OVERHANG_MM }), side).frame.origin, lowerOrigin)
    }
  })
})

describe('the frames of the planes of two-plane roofs', () => {
  it('refuse a face on a tier that the roof does not have', () => {
    const roof = mansardRoof()
    const geometry = deriveRoofGeometry(roof, floor)
    const faces = geometry.faces.map((face) => ({ ...face, tier: UPPER_TIER + 1 }))

    expect(() => roofPlanesOf(roof, { ...geometry, faces })).toThrow(/has no/)
  })

  it.each(TWO_PLANE_ROOFS.flatMap(withTiers))(
    'have unit axes at right angles in $name, $tierName planes',
    ({ roof, tier }) => {
      for (const plane of roofSceneNode(roof, floor).planes.filter(
        (candidate) => candidate.tier === tier,
      )) {
        const { uAxis, vAxis } = plane.frame
        expect(dotOf(uAxis, uAxis)).toBeCloseTo(1, FRAME_DIGITS)
        expect(dotOf(vAxis, vAxis)).toBeCloseTo(1, FRAME_DIGITS)
        expect(dotOf(uAxis, vAxis)).toBeCloseTo(0, FRAME_DIGITS)
      }
    },
  )

  it.each(TWO_PLANE_ROOFS.flatMap(withTiers))(
    'hold every corner of every piece on the plane of its own frame in $name, $tierName planes',
    ({ roof, tier }) => {
      const planes = roofSceneNode(roof, floor).planes.filter(
        (candidate) => candidate.tier === tier,
      )

      expect(planes.length).toBeGreaterThan(0)
      for (const plane of planes) {
        for (const corner of plane.pieces.flat()) {
          expect(distanceFromFramePlane(corner, plane.frame)).toBeLessThanOrEqual(
            LENGTH_TOLERANCE_MM,
          )
        }
      }
    },
  )
})

describe('the upper frame of a mansard plane', () => {
  it.each(SIDE_FRAMES)(
    'shares the lower u axis on the $side edge and runs up the upper slope',
    ({ side, inward }) => {
      const lower = planeOf(mansardRoof(), side).frame
      const upper = planeOf(mansardRoof(), side, UPPER_TIER).frame

      expectPoint(upper.uAxis, lower.uAxis)
      expectPoint(upper.vAxis, {
        x: inward.x / UPPER_SLOPE_LENGTH,
        y: inward.y / UPPER_SLOPE_LENGTH,
        height: MANSARD_UPPER_PITCH / UPPER_SLOPE_LENGTH,
      })
    },
  )

  it.each(SIDE_FRAMES)(
    'starts on the upper plane one lower slope length below the break line of the $side edge',
    ({ side, upperOrigin }) => {
      expectPoint(planeOf(mansardRoof(), side, UPPER_TIER).frame.origin, upperOrigin)
    },
  )

  it.each(SIDE_FRAMES)(
    'puts the break line of the $side edge at the same u and v as the lower frame does',
    ({ side, mansardBreak }) => {
      const lower = planeOf(mansardRoof(), side).frame
      const upper = planeOf(mansardRoof(), side, UPPER_TIER).frame

      for (const point of mansardBreak) {
        expect(vOf(point, lower)).toBeCloseTo(BREAK_V_MM, FRAME_DIGITS)
        expect(vOf(point, upper)).toBeCloseTo(BREAK_V_MM, FRAME_DIGITS)
        expect(uOf(point, upper)).toBeCloseTo(uOf(point, lower), FRAME_DIGITS)
      }
    },
  )

  it('is the same with an overhang as without, because it is measured from the plate line', () => {
    for (const { side } of SIDE_FRAMES) {
      const plain = planeOf(mansardRoof(), side, UPPER_TIER).frame
      const overhanging = planeOf(mansardRoof({ overhang: OVERHANG_MM }), side, UPPER_TIER).frame

      expectPoint(overhanging.origin, plain.origin)
      expectPoint(overhanging.uAxis, plain.uAxis)
      expectPoint(overhanging.vAxis, plain.vAxis)
    }
  })
})

describe('the frames of the planes of a gambrel', () => {
  it.each(SIDE_FRAMES.filter(({ gambrelBreak }) => gambrelBreak !== undefined))(
    'run on across the break of the $side edge as on the mansard',
    ({ side, inward, upperOrigin, gambrelBreak }) => {
      const lower = planeOf(gambrelRoof(), side).frame
      const upper = planeOf(gambrelRoof(), side, UPPER_TIER).frame

      expectPoint(upper.uAxis, lower.uAxis)
      expectPoint(upper.origin, upperOrigin)
      expectPoint(upper.vAxis, {
        x: inward.x / UPPER_SLOPE_LENGTH,
        y: inward.y / UPPER_SLOPE_LENGTH,
        height: MANSARD_UPPER_PITCH / UPPER_SLOPE_LENGTH,
      })
      for (const point of gambrelBreak ?? []) {
        expect(vOf(point, upper)).toBeCloseTo(vOf(point, lower), FRAME_DIGITS)
        expect(uOf(point, upper)).toBeCloseTo(uOf(point, lower), FRAME_DIGITS)
      }
    },
  )
})
