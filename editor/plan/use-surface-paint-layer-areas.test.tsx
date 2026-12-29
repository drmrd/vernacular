import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { updateFinishRegion } from '../../core'
import { FINISHES } from './cladding-on-the-plan-test-support'
import {
  ACCENT_PANEL,
  FRIEZE,
  MARKS_BY_DIAGONAL,
  MARKS_BY_NORTH_PANEL,
  MARKS_BY_PANEL,
  NORTH_PANEL,
  TRIANGLE,
  WAINSCOT,
  addOutsideArea,
  addRoomArea,
  bandBetween,
  mountPartitionedPlan,
  send,
} from './finish-areas-on-the-plan-test-support'
import {
  MARKS,
  OUTSIDE_MARKS,
  STRIPS,
  WEST_POINT,
  WEST_STRETCHES,
  onStretches,
  onWestRoom,
  wallsOfRoomAt,
} from './room-walls-on-the-plan-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('the mark of an active area of a room on the plan', () => {
  it.each([
    ['a wainscot', WAINSCOT],
    ['a frieze', FRIEZE],
  ])('runs along every face of the room for %s', (_, part) => {
    const plan = mountPartitionedPlan()
    const area = addRoomArea(plan, { part, treatment: FINISHES.stone })

    plan.activateSurface(area.ref)

    expect(plan.markedAt(MARKS)).toEqual(WEST_STRETCHES)
    expect(plan.markedAt(OUTSIDE_MARKS)).toEqual([])
  })

  it.each([
    ['with a finish', FINISHES.stone],
    ['with no finish yet', undefined],
  ])('runs along an accent panel %s, and nowhere else', (_, treatment) => {
    const plan = mountPartitionedPlan()
    const area = addRoomArea(plan, { part: ACCENT_PANEL, ...(treatment && { treatment }) })

    plan.activateSurface(area.ref)

    expect(plan.markedAt({ ...MARKS, ...MARKS_BY_PANEL })).toEqual([
      'westSouth',
      'panelWestEnd',
      'panelEastEnd',
    ])
  })
})

describe('the mark of an active area on part of an edge', () => {
  it('ends with the area on an edge that starts partway along its wall', () => {
    const plan = mountPartitionedPlan()
    const area = addRoomArea(plan, { part: NORTH_PANEL, treatment: FINISHES.stone })

    plan.activateSurface(area.ref)

    expect(plan.markedAt(MARKS_BY_NORTH_PANEL)).toEqual(['onPanel'])
  })

  it('runs under a whole outline, also where it stays below 1200 mm', () => {
    const plan = mountPartitionedPlan()
    const area = addRoomArea(plan, { part: TRIANGLE, treatment: FINISHES.stone })

    plan.activateSurface(area.ref)

    expect(plan.markedAt(MARKS_BY_DIAGONAL)).toEqual(['aboveDiagonal', 'underDiagonal'])
  })
})

describe('the strip of an area whose height changes', () => {
  it('moves with it, and back with the undo, while the paint stays as it was', () => {
    const plan = mountPartitionedPlan()
    plan.paint(wallsOfRoomAt(plan.session.getProject(), WEST_POINT), FINISHES.paint)
    const area = addRoomArea(plan, {
      part: bandBetween(1500, 2000),
      treatment: FINISHES.stucco,
    })
    const { paint } = plan.session.getProject()
    expect(plan.finishesAt(STRIPS)).toEqual(onStretches(onWestRoom('paint')))

    send(plan, updateFinishRegion(area.id, { parts: [bandBetween(0, 2000)] }))

    expect(plan.session.getProject().paint).toEqual(paint)
    expect(plan.finishesAt(STRIPS)).toEqual(onStretches(onWestRoom('stucco')))

    plan.undo()

    expect(plan.finishesAt(STRIPS)).toEqual(onStretches(onWestRoom('paint')))
  })
})

describe('the mark of an active base outside', () => {
  it('runs along every outdoor face of the story', () => {
    const plan = mountPartitionedPlan()
    const base = addOutsideArea(plan, { part: WAINSCOT, treatment: FINISHES.stone })

    plan.activateSurface(base.ref)

    expect(plan.markedAt(OUTSIDE_MARKS)).toEqual(Object.keys(OUTSIDE_MARKS))
    expect(plan.markedAt(MARKS)).toEqual([])
  })
})

describe('the mark of the active walls of a room with an area on them', () => {
  it('runs on past both ends of the area', () => {
    const plan = mountPartitionedPlan()
    addRoomArea(plan, { part: ACCENT_PANEL, treatment: FINISHES.stone })

    plan.activateSurface(wallsOfRoomAt(plan.session.getProject(), WEST_POINT))

    expect(plan.markedAt(MARKS)).toEqual(WEST_STRETCHES)
    expect(plan.markedAt(MARKS_BY_PANEL)).toEqual(Object.keys(MARKS_BY_PANEL))
  })
})
