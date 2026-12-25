import { describe, expect, it } from 'vitest'
import { createEmptyProject, createFloor, createOpening, createWall } from '../../model/factories'
import type { Opening, Project } from '../../model/types'
import { deriveOpeningGeometry } from '../../topology/openings'
import { rejectionOfOutcome } from '../testing/outcome-of'
import { projectDispatcher } from '../testing/sample-results'
import { removeElements } from './element-commands'
import { moveOpening, placeOpening, resizeOpening, resizeOpeningEdge } from './opening-commands'
import { moveWallEndpoint } from './wall-commands'

const FLOOR = 'ground'
const WALL = 'host'
const FULL_LENGTH_MM = 6000
const SHORTENED_MM = 3000
const PILED_UP_MM = 2500

const windowAt = (id: string, position: number) =>
  createOpening({ id, type: 'double-hung-window', hostWallId: WALL, position, width: 900 })

const doorAt = (position: number) =>
  createOpening({ id: 'door', type: 'single-swing-door', hostWallId: WALL, position, width: 813 })

// Stored at 5000, and so drawn from 2100 to 3000 once the wall is 3000 long.
const WINDOW = windowAt('window', 5000)

/** An invented house with one wall, 6000 long until its end is dragged. */
function house(openings: Opening[]): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  const wall = createWall({ x: 0, y: 0 }, { x: FULL_LENGTH_MM, y: 0 }, { id: WALL })
  project.floors = [{ ...createFloor('Ground', { id: FLOOR, walls: [wall] }), openings }]
  return project
}

const endAt = (x: number) => moveWallEndpoint(FLOOR, WALL, 'end', { x, y: 0 })

/** The house after its wall end has been dragged in to `lengthMm`. */
function shortened(openings: Opening[], lengthMm = SHORTENED_MM) {
  const project = house(openings)
  const dispatcher = projectDispatcher(project)
  dispatcher.dispatch(endAt(lengthMm))
  return { project, dispatcher }
}

const openingsOf = (project: Project) => project.floors[0]!.openings

function expectRefusedFor(
  { project, dispatcher }: ReturnType<typeof shortened>,
  command: Parameters<ReturnType<typeof projectDispatcher>['dispatch']>[0],
  blockingId = 'window',
): void {
  const before = structuredClone(project)
  const steps = dispatcher.history().length

  const rejection = rejectionOfOutcome(dispatcher.dispatch(command))

  expect(rejection.rule).toBe('opening/no-overlap')
  expect(rejection.detail).toEqual({ openingIds: [blockingId], bayIds: [] })
  expect(project).toEqual(before)
  expect(dispatcher.history()).toHaveLength(steps)
}

describe('an opening where a shortened wall draws another one', () => {
  it('cannot be placed', () => {
    expectRefusedFor(shortened([WINDOW]), placeOpening(FLOOR, doorAt(2550)))
  })

  it('cannot be moved there', () => {
    expectRefusedFor(shortened([WINDOW, doorAt(1000)]), moveOpening(FLOOR, 'door', 2400))
  })

  it('can be moved until its jamb is just short of the drawn one', () => {
    const { dispatcher } = shortened([WINDOW, doorAt(1000)])

    expect(dispatcher.dispatch(moveOpening(FLOOR, 'door', 1690)).status).toBe('applied')
  })

  it.each([
    [
      'by its width',
      resizeOpening(FLOOR, 'door', {
        width: 1400,
        height: doorAt(0).height,
        sillHeight: doorAt(0).sillHeight,
      }),
    ],
    // The start jamb stays at 1093.5, so the end jamb goes to 2200.
    ['by its end jamb', resizeOpeningEdge(FLOOR, 'door', 1106.5, 1646.75)],
  ])('cannot be widened into it %s', (_how, command) => {
    expectRefusedFor(shortened([WINDOW, doorAt(1500)]), command)
  })
})

describe('the place that a lengthened wall gives back', () => {
  it('draws the window where it was and takes a door where the short wall drew it', () => {
    const { project, dispatcher } = shortened([WINDOW])
    dispatcher.dispatch(endAt(FULL_LENGTH_MM))

    const outcome = dispatcher.dispatch(placeOpening(FLOOR, doorAt(2550)))

    expect(outcome.status).toBe('applied')
    const [window] = openingsOf(project)
    expect(deriveOpeningGeometry(window!, project.floors[0]!.walls[0]!).center.x).toBe(5000)
  })
})

/** Two windows that a wall of 2500 draws on one spot, from 1600 to 2500. */
const piledUp = () =>
  shortened([windowAt('west-window', 3000), windowAt('east-window', 4300)], PILED_UP_MM)

describe.each(['west-window', 'east-window'])('the %s of two piled up on a short wall', (id) => {
  it('can be moved to a clear stretch', () => {
    const { dispatcher } = piledUp()

    expect(dispatcher.dispatch(moveOpening(FLOOR, id, 500)).status).toBe('applied')
  })

  it('can be deleted', () => {
    const { project, dispatcher } = piledUp()

    dispatcher.dispatch(removeElements([{ kind: 'opening', id }]))

    expect(openingsOf(project)).toHaveLength(1)
    expect(openingsOf(project)[0]!.id).not.toBe(id)
  })

  it('takes a new height', () => {
    const { dispatcher } = piledUp()
    const { width, sillHeight } = windowAt(id, 0)

    const outcome = dispatcher.dispatch(
      resizeOpening(FLOOR, id, { width, height: 1000, sillHeight }),
    )

    expect(outcome.status).toBe('applied')
  })
})

/** The same two windows, and the one of them that a change to 'id' has to stay clear of. */
const WEST_AND_EAST = [
  { id: 'west-window', other: 'east-window' },
  { id: 'east-window', other: 'west-window' },
]

const resizedTo = (id: string, width: number) => {
  const { height, sillHeight } = windowAt(id, 0)
  return resizeOpening(FLOOR, id, { width, height, sillHeight })
}

describe.each(WEST_AND_EAST)('narrowing the $id piled up with another', ({ id, other }) => {
  it.each([
    ['by its width', resizedTo(id, 500), 500],
    ['by its start jamb', resizeOpeningEdge(FLOOR, id, 500, 2250), 500],
    ['by its end jamb', resizeOpeningEdge(FLOOR, id, 500, 1850), 500],
    // Rounding puts this shift of the center a hair past the room that the narrowing gives.
    [
      'by its start jamb to an uneven place',
      resizeOpeningEdge(FLOOR, id, 2500 - 1610.1, (2500 + 1610.1) / 2),
      889.9,
    ],
  ])('is applied %s, within the stretch where it was drawn', (_how, command, width) => {
    const { project, dispatcher } = piledUp()

    expect(dispatcher.dispatch(command).status).toBe('applied')
    expect(openingsOf(project).find((opening) => opening.id === id)!.width).toBeCloseTo(width)
  })

  it.each([
    ['it is widened', resizeOpeningEdge(FLOOR, id, 1000, 2000)],
    ['it is moved and still overlaps', moveOpening(FLOOR, id, 1800)],
    ['it is moved to where it is already drawn', moveOpening(FLOOR, id, 2050)],
    ['it is narrowed outside where it was drawn', resizeOpeningEdge(FLOOR, id, 500, 1400)],
  ])('is still refused when %s', (_how, command) => {
    expectRefusedFor(piledUp(), command, other)
  })
})

/** Two windows of 1500 that a wall of 1200 draws over the whole of its length. */
const widerThanTheWall = () =>
  shortened(
    [
      { ...windowAt('west-window', 3000), width: 1500 },
      { ...windowAt('east-window', 4300), width: 1500 },
    ],
    1200,
  )

describe.each(WEST_AND_EAST)('the $id that is wider than its wall', ({ id }) => {
  it('can be made narrower while it is still wider than its wall', () => {
    const { project, dispatcher } = widerThanTheWall()

    expect(dispatcher.dispatch(resizedTo(id, 1300)).status).toBe('applied')
    expect(openingsOf(project).find((opening) => opening.id === id)!.width).toBe(1300)
  })
})
