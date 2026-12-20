import { describe, expect, it } from 'vitest'
import { sampleBay } from '../../bay/bay-test-support'
import { addBay, moveBay, setBay } from './bay-commands'
import {
  GROUND_FLOOR_ID,
  bayDispatcher,
  doorOnHostWall,
  groundBays,
  projectWithBays,
} from './bay-commands-test-support'

// The door is 900 wide and stored at 9000 on a wall of 8000, so it is drawn from 7100 to 8000.
const DOOR = doorOnHostWall(9000, 900)
const BAY_AT = (position: number, width = 2400) => sampleBay({ id: 'bay-1', position, width })

describe('a bay that stays clear of the place where a door is drawn, past the end of its wall', () => {
  it.each([
    { label: 'clear of it, at 4600 to 7000', position: 5800 },
    { label: 'touching it, at 4700 to 7100', position: 5900 },
  ])('is added $label', ({ position }) => {
    const project = projectWithBays({ openings: [DOOR] })

    bayDispatcher(project).dispatch(addBay(GROUND_FLOOR_ID, BAY_AT(position)))

    expect(groundBays(project)).toEqual([BAY_AT(position)])
  })

  it('is widened to touch the door drawn from 7100: 4500 to 7100', () => {
    const project = projectWithBays({ ground: [BAY_AT(5800)], openings: [DOOR] })

    bayDispatcher(project).dispatch(setBay(GROUND_FLOOR_ID, 'bay-1', { width: 2600 }))

    expect(groundBays(project)?.[0]?.width).toBe(2600)
  })

  it('is moved to stand clear of the door, 4600 to 7000', () => {
    const project = projectWithBays({ ground: [BAY_AT(4000)], openings: [DOOR] })

    bayDispatcher(project).dispatch(moveBay(GROUND_FLOOR_ID, 'bay-1', 5800))

    expect(groundBays(project)?.[0]?.position).toBe(5800)
  })
})
