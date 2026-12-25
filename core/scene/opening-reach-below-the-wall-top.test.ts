import { describe, expect, it } from 'vitest'

import { openingAimOutline } from './opening-aim-outline'
import type { OpeningPose } from './opening-pose'
import { openingUnderReach } from './opening-reach'
import {
  REACH_MM,
  doorAtZ2000,
  eyeFacingDoor,
  hungWindowAtZ2000,
  towardDoor,
} from './opening-reach-test-support'
import type { OpeningSceneNode } from './scene-graph'
import type { Vector3 } from './vector3'

const WALL_TOP = 2438

/** A double-hung window 1800 high on a sill of 900: its head is 2700, its rail top 930 up. */
function tallWindowUnder(hostHeight: number): OpeningSceneNode {
  return { ...hungWindowAtZ2000('window'), height: 1800, hostHeight }
}

const lookAt = (node: OpeningSceneNode, eyeY: number) =>
  openingUnderReach({ ...eyeFacingDoor, y: eyeY }, towardDoor, [node], { reachMm: REACH_MM })

describe('the walk aim at a window whose head is above the top of its wall', () => {
  it('finds nothing above the top of the wall', () => {
    expect(lookAt(tallWindowUnder(1500), 2600)).toBeNull()
  })

  it('ends the band of the lower sash at the top of a wall below the meeting rail', () => {
    const hit = lookAt(tallWindowUnder(1500), 1200)

    expect(hit).toMatchObject({ part: 'lower', band: { bottomMm: 0, topMm: 600 } })
  })

  it('outlines the upper sash from the meeting rail to the top of the wall', () => {
    const window = tallWindowUnder(WALL_TOP)

    const hit = lookAt(window, 2000)

    expect(hit).toMatchObject({ part: 'upper', band: { bottomMm: 930, topMm: 1538 } })
    const outline = openingAimOutline(window, hit!.band)
    expect(outline.map((corner) => corner.y)).toEqual([1830, 1830, WALL_TOP, WALL_TOP])
  })

  it('ends the band of a door at the top of its wall', () => {
    const door = { ...doorAtZ2000('door'), hostHeight: 1800 }

    expect(lookAt(door, 1700)?.band).toEqual({ bottomMm: 0, topMm: 1800 })
  })

  it.each([900, 600])('finds nothing of a window on a sill of 900 in a wall of %i', (wallTop) => {
    expect(lookAt(tallWindowUnder(wallTop), 1200)).toBeNull()
  })

  it('finds nothing for a level look along the top of a wall that ends at the sill', () => {
    expect(lookAt(tallWindowUnder(900), 900)).toBeNull()
  })
})

describe('the walk aim at a window that the top of its wall does not cut', () => {
  it('keeps the whole height of a window with its head below the top', () => {
    const window = { ...hungWindowAtZ2000('window'), hostHeight: WALL_TOP }

    expect(lookAt(window, 2000)?.band).toEqual({ bottomMm: 630, topMm: 1200 })
  })

  it.each([
    { eyeY: 2600, part: 'upper', band: { bottomMm: 930, topMm: 1800 } },
    { eyeY: 1200, part: 'lower', band: { bottomMm: 0, topMm: 930 } },
  ])('keeps the $part band of a node that carries no wall height', ({ eyeY, part, band }) => {
    const window = { ...hungWindowAtZ2000('window'), height: 1800 }

    expect(lookAt(window, eyeY)).toMatchObject({ part, band })
  })
})

describe('the walk aim at an open awning window whose head is above the top of its wall', () => {
  // 600 high on a sill of 1500 in a wall of 2000, so 500 of it swings out, level at 2000.
  const awning: OpeningSceneNode = {
    ...hungWindowAtZ2000('awning'),
    type: 'awning-window',
    sillHeight: 1500,
    height: 600,
    hostHeight: 2000,
  }
  const open = new Map<string, OpeningPose>([['awning', { primary: 1 }]])
  const lookUp: Vector3 = { x: 0, y: 1, z: 0 }

  /** What a straight look up finds `outMm` out from the wall on the side the sash swings to. */
  const lookUpAt = (outMm: number) =>
    openingUnderReach({ x: 1000, y: 1700, z: -2000 - outMm }, lookUp, [awning], {
      openness: open,
      reachMm: REACH_MM,
    })

  it('finds the sash as far out as its cut height', () => {
    expect(lookUpAt(450)?.band).toEqual({ bottomMm: 0, topMm: 500 })
  })

  it('finds nothing farther out than its cut height', () => {
    expect(lookUpAt(550)).toBeNull()
  })
})
