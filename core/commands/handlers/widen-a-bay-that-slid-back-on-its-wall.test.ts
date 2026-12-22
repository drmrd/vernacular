import { describe, expect, it } from 'vitest'
import { BAY_MESSAGES } from '../../bay/bay-messages'
import { sampleBay, sampleBoxBay } from '../../bay/bay-test-support'
import type { Bay } from '../../model/bay'
import { createWall } from '../../model/factories'
import type { Opening, Project } from '../../model/types'
import { setBay } from './bay-commands'
import {
  GROUND_FLOOR_ID,
  HOST_WALL_ID,
  bayDispatcher,
  doorOnHostWall,
  expectMessage,
  groundBays,
  projectWithBays,
  refusalOf,
} from './bay-commands-test-support'

const WALL_THICKNESS_MM = 114
const WALL_LENGTH_MM = 8000

/** The place of a bay of this width that is drawn against the east end of the wall. */
function slidBackPosition(width: number): number {
  return WALL_LENGTH_MM - WALL_THICKNESS_MM - width / 2
}

// The host wall is 8000 long and 114 thick. A canted bay 2400 wide that is stored at 20000
// is drawn at 6686, from 5486 to 7886, against the end of the wall.
function projectOf(bays: Bay[], openings: Opening[] = [], wallLength = WALL_LENGTH_MM): Project {
  const project = projectWithBays({ ground: bays, openings })
  const [ground, ...upper] = project.floors
  if (ground === undefined) throw new Error('The project has a ground floor')
  const wall = createWall({ x: 0, y: 0 }, { x: wallLength, y: 0 }, { id: HOST_WALL_ID })
  return { ...project, floors: [{ ...ground, walls: [wall] }, ...upper] }
}

const WIDEN = (width: number) => setBay(GROUND_FLOOR_ID, 'bay-1', { width })
const SLID_BACK = sampleBay({ position: 20000 })

function bayAfterWidening(project: Project, width: number): Bay | undefined {
  bayDispatcher(project).dispatch(WIDEN(width))
  return groundBays(project)?.find((bay) => bay.id === 'bay-1')
}

function expectRefused(project: Project, width: number, cause: string): void {
  const before = structuredClone(project)

  expectMessage(refusalOf(bayDispatcher(project), WIDEN(width)), cause)
  expect(project).toEqual(before)
}

describe('widening a bay that was stored past the end of its wall', () => {
  it('goes through, because the bay is drawn on the wall and the wall has room for it', () => {
    expect(bayAfterWidening(projectOf([SLID_BACK]), 2600)?.width).toBe(2600)
  })

  it('stores the place where the wider bay is drawn, since the stored place is off the wall', () => {
    expect(bayAfterWidening(projectOf([SLID_BACK]), 2600)?.position).toBe(slidBackPosition(2600))
  })

  it('goes through for a wall that was shortened under the bay, and stores where it is drawn', () => {
    const shortened = sampleBay({ position: 4000 })

    const widened = bayAfterWidening(projectOf([shortened], [], 5000), 2600)

    expect(widened?.position).toBe(5000 - WALL_THICKNESS_MM - 1300)
  })

  it('is refused when the wider bay would not lie on the wall even where it is drawn', () => {
    expectRefused(projectOf([SLID_BACK]), 7800, BAY_MESSAGES.notOnTheWall)
  })

  it('is refused when the wider bay would cross a bay beside it where that bay is drawn', () => {
    // The box bay stands from 3500 to 4500. A bay 4000 wide is drawn from 3886 to 7886.
    const beside = sampleBoxBay({ id: 'bay-beside', position: 4000, width: 1000 })

    expectRefused(projectOf([SLID_BACK, beside]), 4000, BAY_MESSAGES.acrossAnotherBay)
  })

  it('is refused when the wider bay would cross a door', () => {
    // The door stands from 4550 to 5450. A bay 2600 wide is drawn from 5286 to 7886.
    const door = doorOnHostWall(5000, 900)

    expectRefused(projectOf([SLID_BACK], [door]), 2600, BAY_MESSAGES.acrossAnOpening)
  })
})

describe('widening a bay that is stored where it lies on its wall', () => {
  it('keeps the place that is stored', () => {
    expect(bayAfterWidening(projectOf([sampleBay()]), 2600)?.position).toBe(4000)
  })
})
