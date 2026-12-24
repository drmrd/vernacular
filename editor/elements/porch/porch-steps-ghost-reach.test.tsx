import { describe, expect, it } from 'vitest'
import { planNotice } from '../roof/roof-tool-test-support'
import { eastOf, mountArmedPorch } from './porch-steps-ghost-test-support'
import { activeToolName } from './porch-steps-test-support'
import { EAST_OUT, FRONT_FACE_MM } from './porch-tool-test-support'

const OPEN_EDGE = 'Place steps on an open edge of the selected porch'
const ADD_STEPS_COMMAND = 'floor/add-porch-steps'
const JUST_INSIDE_MM = 1
const JUST_BEYOND_MM = 1
const ZOOMED_IN_SCALE = 0.16
const MUCH_ZOOMED_IN_SCALE = 1
const NEAR_THE_ATTACHED_SIDE_MM = 20
const FROM_THE_EAST_SIDE_MM = 50

describe('how far from an open side the ghost flight snaps', () => {
  it('snaps outside the side as far out as the snap radius plus the run of the flight, and a press adds it', async () => {
    const { moveTo, tapAt, reachMm, ghostFloats, ghostTreads, dispatched } = await mountArmedPorch()
    const point = eastOf(reachMm() - JUST_INSIDE_MM)

    moveTo(point)
    expect(ghostTreads().length).toBeGreaterThan(0)
    expect(ghostFloats()).toBe(false)
    tapAt(point)

    expect(dispatched().map((command) => command.type)).toEqual([ADD_STEPS_COMMAND])
    expect(activeToolName()).toBe('Select')
  })

  it('floats just beyond that, and a press refuses', async () => {
    const { moveTo, tapAt, reachMm, ghostFloats, dispatched } = await mountArmedPorch()
    const point = eastOf(reachMm() + JUST_BEYOND_MM)

    moveTo(point)
    expect(ghostFloats()).toBe(true)
    tapAt(point)

    expect(planNotice()).toBe(OPEN_EDGE)
    expect(dispatched()).toEqual([])
    expect(activeToolName()).toBe('Add steps')
  })

  it('holds the same reach inside the deck', async () => {
    const { moveTo, reachMm, ghostFloats, ghostTreads } = await mountArmedPorch()

    moveTo(eastOf(-(reachMm() - JUST_INSIDE_MM)))
    expect(ghostTreads().length).toBeGreaterThan(0)
    expect(ghostFloats()).toBe(false)
    moveTo(eastOf(-(reachMm() + JUST_BEYOND_MM)))

    expect(ghostFloats()).toBe(true)
  })

  it('shortens the snap radius part of the reach when the plan is zoomed in, and not the run part', async () => {
    const { moveTo, zoomTo, reachMm, snapRadiusMm, ghostFloats } = await mountArmedPorch()
    const farthest = eastOf(reachMm() - JUST_INSIDE_MM)
    const run = reachMm() - snapRadiusMm()

    zoomTo(ZOOMED_IN_SCALE)
    moveTo(farthest)
    expect(ghostFloats()).toBe(true)
    moveTo(eastOf(snapRadiusMm() + run - JUST_INSIDE_MM))
    expect(ghostFloats()).toBe(false)
    zoomTo(MUCH_ZOOMED_IN_SCALE)
    moveTo(eastOf(run))

    expect(ghostFloats()).toBe(false)
  })

  it('floats at a point nearer the attached side than any open side, and a press refuses', async () => {
    const { moveTo, tapAt, candidateAt, ghostFloats, dispatched } = await mountArmedPorch()
    const point = {
      x: EAST_OUT.x - FROM_THE_EAST_SIDE_MM,
      y: FRONT_FACE_MM - NEAR_THE_ATTACHED_SIDE_MM,
    }
    expect(candidateAt(point)?.kind).toBe('floating')

    moveTo(point)
    expect(ghostFloats()).toBe(true)
    tapAt(point)

    expect(planNotice()).toBe(OPEN_EDGE)
    expect(dispatched()).toEqual([])
  })
})
