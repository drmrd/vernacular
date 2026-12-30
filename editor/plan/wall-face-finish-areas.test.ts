import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FINISHES } from './cladding-on-the-plan-test-support'
import {
  ACCENT_PANEL,
  FRIEZE,
  STRIPS_BY_DIAGONAL,
  STRIPS_BY_NORTH_PANEL,
  STRIPS_BY_PANEL,
  NORTH_PANEL,
  TRIANGLE,
  WAINSCOT,
  addOutsideArea,
  addRoomArea,
  bandBetween,
  mountPartitionedPlan,
} from './finish-areas-on-the-plan-test-support'
import {
  OUTSIDE,
  STRIPS,
  WEST_POINT,
  onStretches,
  onWestRoom,
  wallsOfRoomAt,
} from './room-walls-on-the-plan-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

/** The plan of the partitioned house, with the walls of the west room in the paint finish. */
function mountWithWestRoomFinished() {
  const plan = mountPartitionedPlan()
  plan.paint(wallsOfRoomAt(plan.session.getProject(), WEST_POINT), FINISHES.paint)
  return plan
}

const westRoomIn = (finish: string) => onStretches(onWestRoom(finish))

const outsideIn = (finish: string) =>
  Object.fromEntries(Object.keys(OUTSIDE).map((place) => [place, [finish]]))

describe('the strip on the plan of a wall with an accent panel', () => {
  it('shows the panel over its width, with the finish of the room on both sides', () => {
    const plan = mountWithWestRoomFinished()

    addRoomArea(plan, { part: ACCENT_PANEL, treatment: FINISHES.stone })

    expect(plan.finishesAt(STRIPS_BY_PANEL)).toEqual({
      beforePanel: ['paint'],
      panelWestEnd: ['stone'],
      panelEastEnd: ['stone'],
      pastPanel: ['paint'],
    })
    expect(plan.finishesAt(STRIPS)).toEqual(
      onStretches({ ...onWestRoom('paint'), westSouth: 'stone' }),
    )
  })
})

describe('the strip on the plan of an area on part of an edge', () => {
  it('is cut at its end on an edge that starts partway along its wall', () => {
    const plan = mountWithWestRoomFinished()

    addRoomArea(plan, { part: NORTH_PANEL, treatment: FINISHES.stone })

    expect(plan.finishesAt(STRIPS_BY_NORTH_PANEL)).toEqual({
      onPanel: ['stone'],
      offPanel: ['paint'],
    })
  })

  it('is cut where the slanted edge of an outline passes 1200 mm above the floor', () => {
    const plan = mountWithWestRoomFinished()

    addRoomArea(plan, { part: TRIANGLE, treatment: FINISHES.stone })

    expect(plan.finishesAt(STRIPS_BY_DIAGONAL)).toEqual({
      aboveDiagonal: ['paint'],
      underDiagonal: ['stone'],
    })
  })
})

describe('the height at which the plan shows the finish of a wall', () => {
  it('passes over a wainscot and a frieze, and takes a band from the floor to 1500 mm', () => {
    const plan = mountWithWestRoomFinished()

    addRoomArea(plan, { part: WAINSCOT, treatment: FINISHES.stone })
    addRoomArea(plan, { part: FRIEZE, treatment: FINISHES.clapboard })

    expect(plan.finishesAt(STRIPS)).toEqual(westRoomIn('paint'))

    addRoomArea(plan, { part: bandBetween(0, 1500), treatment: FINISHES.stucco })

    expect(plan.finishesAt(STRIPS)).toEqual(westRoomIn('stucco'))
  })

  it('is 1200 mm above the floor', () => {
    const plan = mountWithWestRoomFinished()

    addRoomArea(plan, { part: bandBetween(0, 1150), treatment: FINISHES.stone })
    addRoomArea(plan, { part: bandBetween(1250, 2000), treatment: FINISHES.clapboard })

    expect(plan.finishesAt(STRIPS)).toEqual(westRoomIn('paint'))

    addRoomArea(plan, { part: bandBetween(1150, 1250), treatment: FINISHES.stucco })

    expect(plan.finishesAt(STRIPS)).toEqual(westRoomIn('stucco'))
  })
})

describe('the strips of the outdoor faces of a story with a base', () => {
  it('pass over a base of 900 mm, and take a base of 1500 mm', () => {
    const plan = mountPartitionedPlan()
    plan.paint({ kind: 'story-exterior', floorId: 'ground' }, FINISHES.stucco)

    addOutsideArea(plan, { part: WAINSCOT, treatment: FINISHES.stone })

    expect(plan.finishesAt(OUTSIDE)).toEqual(outsideIn('stucco'))

    addOutsideArea(plan, { part: bandBetween(0, 1500), treatment: FINISHES.clapboard })

    expect(plan.finishesAt(OUTSIDE)).toEqual(outsideIn('clapboard'))
    expect(plan.finishesAt(STRIPS)).toEqual(onStretches({}))
  })
})
