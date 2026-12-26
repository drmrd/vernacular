import { describe, expect, it } from 'vitest'
import { expandBays } from '../../bay/bay-expansion'
import { drawnBays } from '../../bay/bay-placement'
import { sampleBay } from '../../bay/bay-test-support'
import {
  buildClipboardSnapshot,
  instantiateClipboard,
  type InstantiatedEntities,
} from '../../clipboard/clipboard'
import { elementRefOf } from '../../elements/element-ref-test-support'
import { createEmptyProject, createFloor, createOpening, createWall } from '../../model/factories'
import type { Floor, Opening, Project } from '../../model/types'
import { rejectionOfOutcome } from '../testing/outcome-of'
import { projectDispatcher } from '../testing/sample-results'
import { addBay } from './bay-commands'
import { removeElements } from './element-commands'
import { placeOpening } from './opening-commands'
import { pasteEntities } from './transform-commands'
import { moveWallEndpoint } from './wall-commands'

const FLOOR = 'ground'
const WALL = 'host'
const FULL_LENGTH_MM = 6000
/** Too short for the door or the window at 1500 and the bay beside it. */
const SET_ASIDE_MM = 3800
const BAY = sampleBay({ hostWallId: WALL, position: 3500 })
const PASTE_OFFSET = { x: 0, y: -3000 }

const doorAt = (position: number, id = 'door') =>
  createOpening({ id, type: 'single-swing-door', hostWallId: WALL, position, width: 813 })

const windowAt = (position: number, id = 'window') =>
  createOpening({ id, type: 'double-hung-window', hostWallId: WALL, position, width: 900 })

const endAt = (x: number, wallId = WALL, y = 0) => moveWallEndpoint(FLOOR, wallId, 'end', { x, y })

interface Hosted {
  openings?: Opening[]
  bay?: boolean
  lengthMm?: number
}

/** An invented house with one wall, built 6000 long and then dragged to `lengthMm`. */
function house({ openings = [], bay = true, lengthMm = SET_ASIDE_MM }: Hosted) {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  const wall = createWall({ x: 0, y: 0 }, { x: FULL_LENGTH_MM, y: 0 }, { id: WALL })
  project.floors = [createFloor('Ground', { id: FLOOR, walls: [wall] })]
  const dispatcher = projectDispatcher(project)
  openings.forEach((opening) => dispatcher.dispatch(placeOpening(FLOOR, opening)))
  if (bay) dispatcher.dispatch(addBay(FLOOR, BAY))
  dispatcher.dispatch(endAt(lengthMm))
  return { project, dispatcher }
}

const floorOf = (project: Project): Floor => project.floors[0]!

/** What a copy of the wall holds, ready to be pasted 3000 lower. */
function copyOfTheWall(project: Project) {
  let next = 0
  const snapshot = buildClipboardSnapshot(floorOf(project), [WALL])
  return instantiateClipboard(snapshot, PASTE_OFFSET, () => `copy-${String((next += 1))}`)
}

const paste = (copy: InstantiatedEntities) => pasteEntities(FLOOR, copy)

function hostedOn<T extends { hostWallId: string }>(all: readonly T[] = [], wallId: string): T[] {
  return all.filter(({ hostWallId }) => hostWallId === wallId)
}

describe('copying and pasting a wall whose bay was set aside', () => {
  it.each([
    { name: 'door', opening: doorAt(1500) },
    { name: 'window', opening: windowAt(1500) },
  ])('pastes the wall with the $name and the bay, still set aside', ({ opening }) => {
    const { project, dispatcher } = house({ openings: [opening] })
    expect(expandBays(floorOf(project)).setAsideBayIds).toEqual([BAY.id])
    const copy = copyOfTheWall(project)

    const outcome = dispatcher.dispatch(paste(copy))

    expect(outcome).toMatchObject({ status: 'applied' })
    const floor = floorOf(project)
    const wallId = floor.walls[1]!.id
    const pastedBay = { ...BAY, id: expect.any(String), hostWallId: wallId }
    expect(hostedOn(floor.openings, wallId)).toEqual([
      { ...opening, id: expect.any(String), hostWallId: wallId },
    ])
    expect(hostedOn(floor.bays, wallId)).toEqual([pastedBay])
    expect(expandBays(floor).setAsideBayIds).toEqual([BAY.id, copy.bays![0]!.id])
  })

  it('brings the wall, the door, and the bay back after a cut, one undo step each', () => {
    const { project, dispatcher } = house({ openings: [doorAt(1500)] })
    const beforeCut = structuredClone(project)
    const copy = copyOfTheWall(project)
    dispatcher.dispatch(removeElements([`wall:${WALL}`, 'opening:door'].map(elementRefOf)))
    const afterCut = structuredClone(project)
    expect([floorOf(project).walls, floorOf(project).bays ?? []]).toEqual([[], []])

    const outcome = dispatcher.dispatch(paste(copy))

    expect(outcome).toMatchObject({ status: 'applied' })
    const floor = floorOf(project)
    expect(floor.walls).toEqual(copy.walls)
    expect(floor.openings).toEqual(copy.openings)
    expect(floor.bays).toEqual(copy.bays)
    dispatcher.undo()
    expect(project).toEqual(afterCut)
    dispatcher.undo()
    expect(project).toEqual(beforeCut)
  })

  it('draws the pasted bay once the pasted wall is 6000 long again', () => {
    const { project, dispatcher } = house({ openings: [doorAt(1500)] })
    const copy = copyOfTheWall(project)
    expect(dispatcher.dispatch(paste(copy))).toMatchObject({ status: 'applied' })

    dispatcher.dispatch(endAt(FULL_LENGTH_MM, copy.walls[0]!.id, PASTE_OFFSET.y))

    expect(drawnBays(floorOf(project)).map(({ id }) => id)).toEqual([copy.bays![0]!.id])
  })
})

describe('what a paste checks its openings against', () => {
  it('takes two windows that a short wall draws in one place but stores apart', () => {
    const openings = [windowAt(3000, 'first'), windowAt(4300, 'second')]
    const { project, dispatcher } = house({ openings, bay: false, lengthMm: 2500 })
    const copy = copyOfTheWall(project)

    const outcome = dispatcher.dispatch(paste(copy))

    expect(outcome).toMatchObject({ status: 'applied' })
    const pasted = hostedOn(floorOf(project).openings, copy.walls[0]!.id)
    expect(pasted.map(({ position }) => position)).toEqual([3000, 4300])
  })

  it('refuses two pasted windows that share a stretch where they are stored', () => {
    const { project, dispatcher } = house({ bay: false, lengthMm: 2500 })
    const copy = copyOfTheWall(project)
    const wallId = copy.walls[0]!.id
    const openings = [windowAt(4000, 'first'), windowAt(4300, 'second')].map((opening) => ({
      ...opening,
      hostWallId: wallId,
    }))
    const before = structuredClone(project)
    const steps = dispatcher.history().length

    const rejection = rejectionOfOutcome(dispatcher.dispatch(paste({ ...copy, openings })))

    expect(rejection.rule).toBe('opening/no-overlap')
    expect(project).toEqual(before)
    expect(dispatcher.history()).toHaveLength(steps)
  })

  it.each([
    {
      name: 'a window of the floor, where a short wall draws it',
      hosted: { openings: [windowAt(5000)], bay: false, lengthMm: 3000 },
      position: 2550,
    },
    {
      name: 'a bay of the floor, where a short wall draws it',
      hosted: { lengthMm: 4000 },
      position: 1850,
    },
  ])('refuses an opening pasted over $name', ({ hosted, position }) => {
    const { project, dispatcher } = house(hosted)
    const before = structuredClone(project)
    const added = doorAt(position, 'added')

    const command = paste({ walls: [], openings: [added], dimensions: [], ids: [added.id] })

    expect(rejectionOfOutcome(dispatcher.dispatch(command)).rule).toBe('opening/no-overlap')
    expect(project).toEqual(before)
  })

  it('pastes a wall with a drawn bay beside a door', () => {
    const { project, dispatcher } = house({ openings: [doorAt(1500)], lengthMm: FULL_LENGTH_MM })

    const outcome = dispatcher.dispatch(paste(copyOfTheWall(project)))

    expect(outcome).toMatchObject({ status: 'applied' })
    expect(drawnBays(floorOf(project))).toHaveLength(2)
    expect(expandBays(floorOf(project)).setAsideBayIds).toEqual([])
  })
})
