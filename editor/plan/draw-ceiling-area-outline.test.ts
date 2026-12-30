import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { roomSurfaceRef, type FinishRegionPart, type SurfaceTreatment } from '../../core'
import { roomNodeAt } from '../../core/commands/testing/room-finish-fixtures'
import { cornersOnCeiling } from '../../core/scene/finish-region-ceiling-covers'
import { pointOn } from '../../core/scene/finish-region-ceiling-covers-test-support'
import { FINISHES } from './cladding-on-the-plan-test-support'
import { cornersOf, ring } from './face-strip-test-support'
import {
  addRoomArea,
  mountPartitionedPlan,
  type AreaPlan,
} from './finish-areas-on-the-plan-test-support'
import { WEST_POINT } from './room-walls-on-the-plan-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const BORDER: FinishRegionPart = { kind: 'ceiling-band', run: { kind: 'all' }, depthMm: 450 }

const south = (mm: number) => pointOn({ wallId: 'south', side: 'left' }, { from: 'start', mm }, 600)
const north = (mm: number) => pointOn({ wallId: 'north', side: 'left' }, { from: 'start', mm }, 600)

const OUTLINE_CORNERS = [south(600), south(3000), north(600)]
const OUTLINE: FinishRegionPart = { kind: 'ceiling-outline', corners: OUTLINE_CORNERS }

// The faces of the west room run from 75 to 3925 mm and from 75 to 5925 mm.
const BORDER_CORNERS = ring(
  [75, 75],
  [3925, 75],
  [3925, 5925],
  [75, 5925],
  [525, 525],
  [3475, 525],
  [3475, 5475],
  [525, 5475],
)

/** Where the corners of the outline stand in the west room. */
function placesOfTheOutline(plan: AreaPlan) {
  const { finishRegions, paint } = plan.session.getProject()
  const geometry = plan.session.getSceneGraph().planGeometry![0]!
  const input = { geometry, wallTopMm: 2700, regions: finishRegions, paint }
  return cornersOnCeiling(input, finishRegions![0]!.scope, OUTLINE_CORNERS)
}

const dashedCorners = (plan: AreaPlan) => cornersOf(plan.dashedLines().flat())

/** The dashed segments that run neither east to west nor north to south. */
const slantedSegments = (plan: AreaPlan) =>
  plan.dashedLines().flatMap((line) =>
    line.slice(1).flatMap((to, index) => {
      const from = line[index]!
      const isSlanted = Math.abs(to.x - from.x) > 1 && Math.abs(to.y - from.y) > 1
      return isSlanted ? [[from, to]] : []
    }),
  )

const roomOf = (plan: AreaPlan) => roomNodeAt(plan.session.getProject(), WEST_POINT, 'ground')

function planWithArea(part: FinishRegionPart, treatment?: SurfaceTreatment) {
  const plan = mountPartitionedPlan()
  const area = addRoomArea(plan, { part, ...(treatment && { treatment }) })
  return { plan, area }
}

describe('the outline of an active area of a ceiling on the plan', () => {
  it.each([
    ['with a finish', FINISHES.stone],
    ['with no finish yet', undefined],
  ])('is dashed around a border %s, with no seam between its strips', (_, treatment) => {
    const { plan, area } = planWithArea(BORDER, treatment)

    plan.activateSurface(area.ref)

    expect(dashedCorners(plan)).toEqual(cornersOf(BORDER_CORNERS))
    expect(slantedSegments(plan)).toEqual([])
  })

  it('is dashed through the corners of an outline', () => {
    const { plan, area } = planWithArea(OUTLINE, FINISHES.stone)

    plan.activateSurface(area.ref)

    expect(dashedCorners(plan)).toEqual(cornersOf(placesOfTheOutline(plan)))
  })

  it('goes when another surface becomes active', () => {
    const { plan, area } = planWithArea(BORDER, FINISHES.stone)
    plan.activateSurface(area.ref)
    expect(plan.dashedLines()).not.toEqual([])

    plan.activateSurface(roomSurfaceRef('room-ceiling', roomOf(plan)))

    expect(plan.dashedLines()).toEqual([])
  })
})

describe('the finish of a ceiling on the plan', () => {
  it('is not drawn for the whole ceiling or for an area that is not active', () => {
    const { plan } = planWithArea(BORDER, FINISHES.stone)

    plan.paint(roomSurfaceRef('room-ceiling', roomOf(plan)), FINISHES.paint)

    expect(plan.dashedLines()).toEqual([])
    expect(plan.strips()).toEqual([])
  })
})
