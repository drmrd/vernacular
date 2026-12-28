import { describe, expect, it } from 'vitest'
import { createEmptyProject, createFloor, createWall } from '../../model/factories'
import type { Project, Wall } from '../../model/types'
import { rejectionOfOutcome } from '../testing/outcome-of'
import { projectDispatcher } from '../testing/sample-results'
import { setWallThickness } from './wall-commands'

const FLOOR = 'ground'
const WALL = 'south'
const STORED_MM = 114
const TYPED_MM = 300
const KNOWN_PROFILE = 'solid-masonry-brick'
const UNKNOWN_PROFILE = 'not-a-real-profile'

/** An invented plan of one wall, with the construction profile when one is given. */
function planWith(constructionProfile?: string): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const wall: Wall = createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }, { id: WALL })
  if (constructionProfile !== undefined) wall.constructionProfile = constructionProfile
  project.floors = [createFloor('Ground', { id: FLOOR, walls: [wall] })]
  return project
}

/** Dispatches the command to the project and checks that it was refused and left nothing behind. */
function refusalOf(project: Project, wallId: string, thickness: number) {
  const before = structuredClone(project)
  const dispatcher = projectDispatcher(project)

  const outcome = dispatcher.dispatch(setWallThickness(FLOOR, wallId, thickness))

  const rejection = rejectionOfOutcome(outcome)
  expect(project).toEqual(before)
  expect(dispatcher.history()).toEqual([])
  return rejection
}

describe('setting the thickness of a wall with a construction profile', () => {
  it('is refused and says that the profile sets the thickness', () => {
    const rejection = refusalOf(planWith(KNOWN_PROFILE), WALL, TYPED_MM)

    expect(rejection.rule).toBe('wall/thickness-from-profile')
    expect(rejection.message).toBe('The construction profile of the wall sets its thickness')
  })

  it('to nothing is refused as a length that is not positive, as for every wall', () => {
    const rejection = refusalOf(planWith(KNOWN_PROFILE), WALL, 0)

    expect(rejection.rule).toBe('length/positive')
  })
})

describe('setting the thickness of a wall whose stored thickness is drawn', () => {
  it.each([
    ['with a construction profile that is not known', UNKNOWN_PROFILE],
    ['with no construction profile', undefined],
  ])('stores it for a wall %s', (_which, profile) => {
    const project = planWith(profile)

    const outcome = projectDispatcher(project).dispatch(setWallThickness(FLOOR, WALL, TYPED_MM))

    expect(outcome.status).toBe('applied')
    expect(project.floors[0]?.walls[0]?.thickness).toBe(TYPED_MM)
  })
})

describe('setting the thickness of a wall that is not on the floor', () => {
  it('changes nothing and is not refused', () => {
    const project = planWith(KNOWN_PROFILE)

    const outcome = projectDispatcher(project).dispatch(
      setWallThickness(FLOOR, 'no-such-wall', TYPED_MM),
    )

    expect(outcome.status).not.toBe('rejected')
    expect(project.floors[0]?.walls.map((wall) => wall.thickness)).toEqual([STORED_MM])
  })
})
