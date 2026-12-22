import { act } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { resolveGradeElevation, setSiteGradeElevation, type Point } from '../../../core'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import { eastOf, flightCenter, mountArmedPorch } from './porch-steps-ghost-test-support'
import { frontPorchWithItsWestSideFull } from './porch-steps-test-support'
import { EAST_OUT } from './porch-tool-test-support'

const ARMED_SENTENCE = 'Click an open side of the porch to add steps'
const OPEN_SIDE_COUNT = 3
const JUST_OUTSIDE_MM = 20
const ALONG_THE_SIDE_MM = 500
const NEAR_THE_FAR_SIDE: Point = { x: 4500, y: EAST_OUT.y - JUST_OUTSIDE_MM }
const BEYOND_EVERY_SIDE: Point = { x: 4000, y: -5000 }
const BESIDE_THE_WEST_SIDE: Point = { x: 1000 - JUST_OUTSIDE_MM, y: -1300 }
const GROUND_LOWERED_BY_MM = 300
const WHOLE_FLIGHT_WIDTH_MM = 1200

describe('the ghost flight while "Add steps" is armed', () => {
  it('shows no ghost before the pointer moves, and keeps the marks', async () => {
    const { ghostTreads, markedSides } = await mountArmedPorch()

    expect(ghostTreads()).toEqual([])
    expect(markedSides()).toHaveLength(OPEN_SIDE_COUNT)
  })

  it('snaps to the open side that the pointer is just outside of, with its treads and span', async () => {
    const { moveTo, candidateAt, drawnAt, expectGhostToShow, ghostFloats } = await mountArmedPorch()
    const point = eastOf(JUST_OUTSIDE_MM)
    expect(candidateAt(point)?.kind).toBe('snapped')

    moveTo(point)

    expectGhostToShow(drawnAt(point))
    expect(ghostFloats()).toBe(false)
  })

  it('moves with the pointer along a side and onto another side', async () => {
    const { moveTo, drawnAt, expectGhostToShow, ghostTreads } = await mountArmedPorch()
    const first = eastOf(JUST_OUTSIDE_MM)
    const along = { ...first, y: first.y + ALONG_THE_SIDE_MM }

    moveTo(first)
    const firstTreads = ghostTreads()
    moveTo(along)
    const alongTreads = ghostTreads()
    moveTo(NEAR_THE_FAR_SIDE)

    expect(alongTreads).not.toEqual(firstTreads)
    expectGhostToShow(drawnAt(NEAR_THE_FAR_SIDE))
    expect(ghostTreads()).not.toEqual(alongTreads)
  })

  it('goes flush beside a flight already on the side, not over it', async () => {
    const { moveTo, current, candidateAt, drawnAt, expectGhostToShow } = await mountArmedPorch()
    const [existing] = current().steps
    const center = flightCenter(current(), existing!)
    const over = { x: center.x, y: center.y - JUST_OUTSIDE_MM }
    expect(candidateAt(over)?.kind).toBe('snapped')

    moveTo(over)

    expectGhostToShow(drawnAt(over))
    const [from, to] = drawnAt(over).span
    const ghostCenter = (from.x + to.x) / 2
    expect(Math.abs(ghostCenter - center.x)).toBeGreaterThanOrEqual(WHOLE_FLIGHT_WIDTH_MM - 1)
  })

  it('floats with its foot at the pointer beyond the reach of every side, and snaps back in reach', async () => {
    const { moveTo, candidateAt, drawnAt, expectGhostToShow, ghostFloats } = await mountArmedPorch()
    expect(candidateAt(BEYOND_EVERY_SIDE)?.kind).toBe('floating')

    moveTo(BEYOND_EVERY_SIDE)

    expectGhostToShow(drawnAt(BEYOND_EVERY_SIDE))
    expect(ghostFloats()).toBe(true)
    moveTo(eastOf(JUST_OUTSIDE_MM))
    expect(ghostFloats()).toBe(false)
  })

  it('floats over a side whose flights leave no room', async () => {
    const { moveTo, candidateAt, drawnAt, expectGhostToShow, ghostFloats } = await mountArmedPorch(
      frontPorchWithItsWestSideFull(),
    )
    expect(candidateAt(BESIDE_THE_WEST_SIDE)?.kind).toBe('floating')

    moveTo(BESIDE_THE_WEST_SIDE)

    expectGhostToShow(drawnAt(BESIDE_THE_WEST_SIDE))
    expect(ghostFloats()).toBe(true)
  })

  it('goes when the pointer leaves the plan', async () => {
    const { moveTo, leavePlan, ghostTreads, ghostLines } = await mountArmedPorch()
    moveTo(eastOf(JUST_OUTSIDE_MM))
    expect(ghostTreads().length).toBeGreaterThan(0)

    leavePlan()

    expect(ghostTreads()).toEqual([])
    expect(ghostLines()).toEqual([])
  })

  it('shows more treads at the next pointer move after the ground is lowered while armed', async () => {
    const { moveTo, session, drawnAt, expectGhostToShow, ghostTreads } = await mountArmedPorch()
    const point = eastOf(JUST_OUTSIDE_MM)
    moveTo(point)
    const treadsBefore = ghostTreads().length
    const grade = resolveGradeElevation(session.getProject().site)

    act(() => session.dispatch(setSiteGradeElevation(grade - GROUND_LOWERED_BY_MM)))
    moveTo(point)

    expectGhostToShow(drawnAt(point))
    expect(ghostTreads().length).toBeGreaterThan(treadsBefore)
  })

  it('dispatches nothing as the pointer moves, and keeps saying how to place steps', async () => {
    const { moveTo, dispatched } = await mountArmedPorch()

    moveTo(eastOf(JUST_OUTSIDE_MM))
    moveTo(NEAR_THE_FAR_SIDE)
    moveTo(BEYOND_EVERY_SIDE)

    expect(dispatched()).toEqual([])
    expect(liveRegionText()).toBe(ARMED_SENTENCE)
  })
})
