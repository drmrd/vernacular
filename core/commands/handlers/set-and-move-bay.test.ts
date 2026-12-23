import { describe, expect, it } from 'vitest'
import { BAY_MESSAGES } from '../../bay/bay-messages'
import { SAMPLE_GLAZING, sampleBay, sampleBoxBay } from '../../bay/bay-test-support'
import type { Bay } from '../../model/bay'
import { clampOpeningMove } from '../../model/opening-overlap'
import type { Opening } from '../../model/types'
import type { ProjectCommand } from '../project-command-map'
import { MOVE_BAY, SET_BAY, addBay, moveBay, setBay } from './bay-commands'
import {
  GROUND_FLOOR_ID,
  bayDispatcher,
  doorOnHostWall,
  expectMessage,
  groundBays,
  projectWithBays,
  refusalOf,
} from './bay-commands-test-support'

const NEIGHBOR = sampleBoxBay({ id: 'bay-neighbor', position: 1200, width: 1200 })
const INCH_MM = 25.4
const WIDE_GLAZING = { ...SAMPLE_GLAZING, height: 1800, sillHeight: 400 }

function storedBay(project: ReturnType<typeof projectWithBays>, id = 'bay-1'): Bay {
  const bay = groundBays(project)?.find((candidate) => candidate.id === id)
  if (!bay) throw new Error(`The project has no bay ${id}`)
  return bay
}

describe('setBay', () => {
  it('carries its type, its description, and the floor, the bay, and the changes it was given', () => {
    const command = setBay(GROUND_FLOOR_ID, 'bay-1', { depth: 500 })

    expect(command.type).toBe(SET_BAY)
    expect(command.params).toEqual({
      floorId: GROUND_FLOOR_ID,
      bayId: 'bay-1',
      changes: { depth: 500 },
    })
    expect(command.description).toBe('Change bay')
  })

  it('changes the named values of the bay and leaves the rest of it as it was', () => {
    const bay = sampleBay()
    const project = projectWithBays({ ground: [bay] })

    bayDispatcher(project).dispatch(setBay(GROUND_FLOOR_ID, 'bay-1', { depth: 500, sideAngle: 30 }))

    expect(storedBay(project)).toEqual({ ...bay, depth: 500, sideAngle: 30 })
  })

  it('replaces the default window and leaves the windows of the facets as they were', () => {
    const bay = sampleBay()
    const project = projectWithBays({ ground: [bay] })

    bayDispatcher(project).dispatch(setBay(GROUND_FLOOR_ID, 'bay-1', { glazing: WIDE_GLAZING }))

    expect(storedBay(project).glazing).toEqual(WIDE_GLAZING)
    expect(storedBay(project).facets).toEqual(bay.facets)
  })

  it('moves a bay to the other side of its wall', () => {
    const project = projectWithBays({ ground: [sampleBay()] })

    bayDispatcher(project).dispatch(setBay(GROUND_FLOOR_ID, 'bay-1', { side: 'negative' }))

    expect(storedBay(project).side).toBe('negative')
  })

  it('removes an optional value that the changes set to null', () => {
    const project = projectWithBays({
      ground: [sampleBay({ support: 'bracket', headHeight: 2100 })],
    })

    bayDispatcher(project).dispatch(
      setBay(GROUND_FLOOR_ID, 'bay-1', { support: null, headHeight: null }),
    )

    expect('support' in storedBay(project)).toBe(false)
    expect('headHeight' in storedBay(project)).toBe(false)
  })

  it('leaves the other bays and the other floor as they were', () => {
    const project = projectWithBays({ ground: [sampleBay(), NEIGHBOR] })
    const neighborBefore = storedBay(project, 'bay-neighbor')
    const upperBefore = project.floors[1]

    bayDispatcher(project).dispatch(setBay(GROUND_FLOOR_ID, 'bay-1', { depth: 500 }))

    expect(storedBay(project, 'bay-neighbor')).toBe(neighborBefore)
    expect(project.floors[1]).toBe(upperBefore)
  })

  it('goes through beside an opening that was dragged flush against the bay', () => {
    const bay = sampleBay({ position: 150 * INCH_MM, width: 73 * INCH_MM })
    const door = doorOnHostWall(1500, 24 * INCH_MM)
    const flush = { ...door, position: clampOpeningMove(door, bay.position, [], [bay]) }
    const project = projectWithBays({ ground: [bay], openings: [flush] })

    bayDispatcher(project).dispatch(setBay(GROUND_FLOOR_ID, 'bay-1', { depth: 550 }))

    expect(storedBay(project).depth).toBe(550)
  })

  it('takes the change back with one undo and restores it with one redo', () => {
    const project = projectWithBays({ ground: [sampleBay()] })
    const before = structuredClone(project)
    const dispatcher = bayDispatcher(project)
    dispatcher.dispatch(setBay(GROUND_FLOOR_ID, 'bay-1', { depth: 500, width: 2000 }))

    dispatcher.undo()
    expect(project).toEqual(before)

    dispatcher.redo()
    expect(storedBay(project)).toMatchObject({ depth: 500, width: 2000 })
  })
})

const REFUSED_CHANGES: {
  label: string
  floorId?: string
  bayId?: string
  changes: Parameters<typeof setBay>[2]
  openings?: Opening[]
  others?: Bay[]
  cause: RegExp | string
}[] = [
  {
    label: 'a floor id that does not exist',
    floorId: 'floor-missing',
    changes: { depth: 500 },
    cause: /Floor floor-missing does not exist/,
  },
  {
    label: 'a bay id that is not on the floor',
    bayId: 'bay-missing',
    changes: { depth: 500 },
    cause: /Bay bay-missing does not exist on floor floor-ground/,
  },
  {
    label: 'a width that is too small',
    changes: { width: 300 },
    cause: BAY_MESSAGES.widthTooSmall,
  },
  {
    label: 'a side angle out of range',
    changes: { sideAngle: 10 },
    cause: BAY_MESSAGES.sideAngleOutOfRange,
  },
  {
    label: 'a width that reaches an opening',
    changes: { width: 4000 },
    openings: [doorOnHostWall(6000, 900)],
    cause: BAY_MESSAGES.acrossAnOpening,
  },
  {
    label: 'a width that reaches another bay',
    changes: { width: 4400 },
    others: [sampleBoxBay({ id: 'bay-far', position: 6500, width: 1000 })],
    cause: BAY_MESSAGES.acrossAnotherBay,
  },
]

describe('setBay refusals', () => {
  it.each(REFUSED_CHANGES)(
    'refuses $label and leaves the project as it was',
    ({
      floorId = GROUND_FLOOR_ID,
      bayId = 'bay-1',
      changes,
      openings = [],
      others = [],
      cause,
    }) => {
      const project = projectWithBays({ ground: [sampleBay(), ...others], openings })
      const before = structuredClone(project)

      const rejection = refusalOf(bayDispatcher(project), setBay(floorId, bayId, changes))

      expectMessage(rejection, cause)
      expect(project).toEqual(before)
    },
  )
})

describe('moveBay', () => {
  it('carries its type, its description, and the floor, the bay, and the position it was given', () => {
    const command = moveBay(GROUND_FLOOR_ID, 'bay-1', 3000)

    expect(command.type).toBe(MOVE_BAY)
    expect(command.params).toEqual({ floorId: GROUND_FLOOR_ID, bayId: 'bay-1', position: 3000 })
    expect(command.description).toBe('Move bay')
  })

  it('slides the bay along its wall and leaves the rest of it as it was', () => {
    const bay = sampleBay()
    const project = projectWithBays({ ground: [bay] })

    bayDispatcher(project).dispatch(moveBay(GROUND_FLOOR_ID, 'bay-1', 3000))

    expect(storedBay(project)).toEqual({ ...bay, position: 3000 })
  })

  it('stops directly beside an opening, because a bay may touch one', () => {
    const project = projectWithBays({
      ground: [sampleBay()],
      openings: [doorOnHostWall(6000, 800)],
    })

    bayDispatcher(project).dispatch(moveBay(GROUND_FLOOR_ID, 'bay-1', 4400))

    expect(storedBay(project).position).toBe(4400)
  })

  it.each([
    { label: 'into an opening', position: 5000, cause: BAY_MESSAGES.acrossAnOpening },
    { label: 'off the end of its wall', position: 7900, cause: BAY_MESSAGES.notOnTheWall },
    { label: 'into another bay', position: 1500, cause: BAY_MESSAGES.acrossAnotherBay },
  ])('refuses a move $label and leaves the project as it was', ({ position, cause }) => {
    const project = projectWithBays({
      ground: [sampleBay(), sampleBoxBay({ id: 'bay-neighbor', position: 500, width: 1200 })],
      openings: [doorOnHostWall(6000, 900)],
    })
    const before = structuredClone(project)

    const rejection = refusalOf(bayDispatcher(project), moveBay(GROUND_FLOOR_ID, 'bay-1', position))

    expectMessage(rejection, cause)
    expect(project).toEqual(before)
  })

  it('refuses a bay that is not on the floor', () => {
    const project = projectWithBays({ ground: [sampleBay()] })

    const rejection = refusalOf(
      bayDispatcher(project),
      moveBay(GROUND_FLOOR_ID, 'bay-missing', 3000),
    )

    expect(rejection.rule).toBe('bay/not-on-floor')
    expectMessage(rejection, /Bay bay-missing does not exist on floor floor-ground/)
  })
})

describe('moving a bay in one drag', () => {
  const previous = () => moveBay(GROUND_FLOOR_ID, 'bay-1', 3000)

  it('merges with a preceding move of the same bay, keeping the later position', () => {
    const merged = moveBay(GROUND_FLOOR_ID, 'bay-1', 3500).coalesceWith?.(previous())

    expect(merged?.type).toBe(MOVE_BAY)
    expect(merged?.params).toEqual({ floorId: GROUND_FLOOR_ID, bayId: 'bay-1', position: 3500 })
  })

  it('does not merge with a move of another bay or a bay of another floor', () => {
    expect(moveBay(GROUND_FLOOR_ID, 'bay-2', 3500).coalesceWith?.(previous())).toBeNull()
    expect(moveBay('floor-upper', 'bay-1', 3500).coalesceWith?.(previous())).toBeNull()
  })

  it('does not merge with a command of another type', () => {
    const others: ProjectCommand[] = [
      setBay(GROUND_FLOOR_ID, 'bay-1', { depth: 500 }),
      addBay(GROUND_FLOOR_ID, sampleBay()),
    ]

    for (const other of others) {
      expect(moveBay(GROUND_FLOOR_ID, 'bay-1', 3500).coalesceWith?.(other), other.type).toBeNull()
    }
  })

  it('undoes three moves in a row in one step to the first position', () => {
    const project = projectWithBays({ ground: [sampleBay()] })
    const dispatcher = bayDispatcher(project)

    for (const position of [4100, 4200, 4300]) {
      dispatcher.dispatch(moveBay(GROUND_FLOOR_ID, 'bay-1', position))
    }
    expect(storedBay(project).position).toBe(4300)
    dispatcher.undo()

    expect(storedBay(project).position).toBe(4000)
    expect(dispatcher.canUndo()).toBe(false)
  })
})
