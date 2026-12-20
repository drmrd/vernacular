import { describe, expect, it } from 'vitest'
import { createFloor } from '../model/factories'
import { surfaceKey } from '../model/paint'
import type { Roof } from '../model/roof'
import { deriveRoofGeometry } from '../roof/roof-geometry'
import { HIP_KINDS, sampleRoof } from '../roof/roof-samples-test-support'
import { gambrelRoof, mansardRoof, SIDES } from '../roof/two-plane-roof-samples-test-support'
import { roofPlanesOf } from './roof-planes'
import { roofSceneNode, type RoofPlaneNode } from './roof-scene-node'

const UPPER_TIER = 1
const AREA_TOLERANCE_DIGITS = 0
const SOUTH_NORTH_LOWER_MM2 = 9_000_000
const SOUTH_NORTH_UPPER_MM2 = 15_000_000
const EAST_WEST_LOWER_MM2 = 7_000_000
const EAST_WEST_UPPER_MM2 = 9_000_000
const OUTLINE_MM2 = 80_000_000

const floor = createFloor('Ground', { id: 'f1', elevation: 0, defaultCeilingHeight: 2438 })

describe('the planes of a roof without a profile', () => {
  const roof = sampleRoof(HIP_KINDS)
  const geometry = deriveRoofGeometry(roof, floor)
  const edgeIds = [...new Set(geometry.faces.map((face) => face.edgeId))]

  it('are one plane per edge, referred to by the edge alone and with no tier', () => {
    for (const planes of [roofPlanesOf(roof, geometry), roofSceneNode(roof, floor).planes]) {
      expect(planes.map(({ edgeId }) => edgeId)).toStrictEqual(edgeIds)
      for (const plane of planes) {
        expect('tier' in plane).toBe(false)
        expect(plane.surface).toStrictEqual({
          kind: 'roof-plane',
          roofId: roof.id,
          edgeId: plane.edgeId,
        })
        expect(plane.fallbackSurface).toStrictEqual({ kind: 'roof-plane', roofId: roof.id })
      }
    }
  })
})

describe('the paint keys of the planes of one roof', () => {
  it.each([
    ['a plain roof', sampleRoof(HIP_KINDS)],
    ['a mansard', mansardRoof()],
    ['a gambrel', gambrelRoof()],
  ])('are all different for %s', (_name, roof: Roof) => {
    const planes = roofSceneNode(roof, floor).planes
    const keys = planes.map((plane) => surfaceKey(plane.surface))

    expect(new Set(keys).size).toBe(planes.length)
  })
})

interface PlaneIdentity {
  edgeId: string | undefined
  tier: number | 'none'
  surface: RoofPlaneNode['surface']
  fallbackSurface: RoofPlaneNode['fallbackSurface']
}

function identityOf(plane: RoofPlaneNode): PlaneIdentity {
  const { edgeId, surface, fallbackSurface } = plane
  return {
    edgeId,
    tier: 'tier' in plane ? (plane.tier as number) : 'none',
    surface,
    fallbackSurface,
  }
}

function expectedIdentity(roof: Roof, edgeId: string, tier?: number): PlaneIdentity {
  return {
    edgeId,
    tier: tier ?? 'none',
    surface:
      tier === undefined
        ? { kind: 'roof-plane', roofId: roof.id, edgeId }
        : { kind: 'roof-plane', roofId: roof.id, edgeId, tier },
    fallbackSurface: { kind: 'roof-plane', roofId: roof.id },
  }
}

function sortedByKey(planes: readonly RoofPlaneNode[]): PlaneIdentity[] {
  return planes
    .map(identityOf)
    .sort((a, b) => surfaceKey(a.surface).localeCompare(surfaceKey(b.surface)))
}

function sortedExpected(identities: PlaneIdentity[]): PlaneIdentity[] {
  return identities.sort((a, b) => surfaceKey(a.surface).localeCompare(surfaceKey(b.surface)))
}

function planOf(planes: readonly RoofPlaneNode[], edgeId: string, tier?: number): RoofPlaneNode {
  const plane = planes.find((candidate) => candidate.edgeId === edgeId && candidate.tier === tier)
  if (plane === undefined) throw new Error(`no plane for edge ${edgeId} and tier ${tier}`)
  return plane
}

describe('the planes of a mansard', () => {
  const roof = mansardRoof()
  const expected = sortedExpected([
    ...SIDES.map((side) => expectedIdentity(roof, side)),
    ...SIDES.map((side) => expectedIdentity(roof, side, UPPER_TIER)),
  ])

  it('are eight: a lower plane and an upper plane, with tier 1, for each side', () => {
    const planes = roofPlanesOf(roof, deriveRoofGeometry(roof, floor))

    expect(sortedByKey(planes)).toStrictEqual(expected)
  })

  it('reach the scene node of the roof with the same tiers and surfaces', () => {
    expect(sortedByKey(roofSceneNode(roof, floor).planes)).toStrictEqual(expected)
  })
})

describe('the planes of a gambrel', () => {
  const roof = gambrelRoof()
  const gableEdgeIds = roof.outline.filter(({ kind }) => kind === 'gable').map(({ id }) => id)
  const eaveEdgeIds = roof.outline.filter(({ kind }) => kind !== 'gable').map(({ id }) => id)

  it('are a lower and an upper plane for each eave side and none for a gable end', () => {
    const geometry = deriveRoofGeometry(roof, floor)
    const planes = roofPlanesOf(roof, geometry)
    const faceCount = new Set(
      geometry.faces.map((face) => `${face.edgeId}:${'tier' in face ? face.tier : 'none'}`),
    ).size

    expect(gableEdgeIds).toStrictEqual(['east', 'west'])
    expect(planes).toHaveLength(faceCount)
    expect(planes).toHaveLength(eaveEdgeIds.length * 2)
    expect(sortedByKey(planes)).toStrictEqual(
      sortedExpected([
        ...eaveEdgeIds.map((edgeId) => expectedIdentity(roof, edgeId)),
        ...eaveEdgeIds.map((edgeId) => expectedIdentity(roof, edgeId, UPPER_TIER)),
      ]),
    )
  })
})

describe('the order of the planes of a two-plane roof', () => {
  function planeKey(plane: { edgeId?: string | undefined; tier?: number | undefined }): string {
    return `${plane.edgeId ?? 'deck'}:${plane.tier ?? 'none'}`
  }

  it.each([
    ['a mansard', mansardRoof()],
    ['a gambrel', gambrelRoof()],
  ])('follows the order in which each plane first appears among the faces of %s', (_name, roof) => {
    const geometry = deriveRoofGeometry(roof, floor)
    const firstAppearances = [...new Set(geometry.faces.map(planeKey))]

    expect(roofPlanesOf(roof, geometry).map(planeKey)).toStrictEqual(firstAppearances)
  })
})

function planAreaOf(pieces: RoofPlaneNode['pieces']): number {
  return pieces.reduce((sum, piece) => {
    const doubled = piece.reduce((acc, point, index) => {
      const next = piece[(index + 1) % piece.length]!
      return acc + point.x * next.y - next.x * point.y
    }, 0)
    return sum + Math.abs(doubled) / 2
  }, 0)
}

describe('the plan area of the planes of a mansard', () => {
  const roof = mansardRoof()
  const planes = roofSceneNode(roof, floor).planes
  const AREAS: Record<string, readonly [number, number]> = {
    south: [SOUTH_NORTH_LOWER_MM2, SOUTH_NORTH_UPPER_MM2],
    north: [SOUTH_NORTH_LOWER_MM2, SOUTH_NORTH_UPPER_MM2],
    east: [EAST_WEST_LOWER_MM2, EAST_WEST_UPPER_MM2],
    west: [EAST_WEST_LOWER_MM2, EAST_WEST_UPPER_MM2],
  }

  it.each(SIDES)('splits the area of the %s side between its lower and upper plane', (side) => {
    const [lower, upper] = AREAS[side]!

    expect(planAreaOf(planOf(planes, side).pieces)).toBeCloseTo(lower, AREA_TOLERANCE_DIGITS)
    expect(planAreaOf(planOf(planes, side, UPPER_TIER).pieces)).toBeCloseTo(
      upper,
      AREA_TOLERANCE_DIGITS,
    )
  })

  it('covers the area inside the outline once, with no gap and no overlap', () => {
    const total = planes.reduce((sum, plane) => sum + planAreaOf(plane.pieces), 0)

    expect(total).toBeCloseTo(OUTLINE_MM2, AREA_TOLERANCE_DIGITS)
  })

  it('keeps for each edge the area its faces had before the planes split by tier', () => {
    const faces = deriveRoofGeometry(roof, floor).faces
    for (const side of SIDES) {
      const before = faces
        .filter((face) => face.edgeId === side)
        .reduce((sum, face) => sum + planAreaOf([face.corners]), 0)
      const after = planes
        .filter((plane) => plane.edgeId === side)
        .reduce((sum, plane) => sum + planAreaOf(plane.pieces), 0)

      expect(after).toBeCloseTo(before, AREA_TOLERANCE_DIGITS)
    }
  })
})
