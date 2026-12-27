import { describe, expect, it } from 'vitest'
import { bayFaceMeasures, type BayFace } from '../../bay/bay-face-measures'
import { BAY_MESSAGES } from '../../bay/bay-messages'
import { sampleBay, sampleBoxBay } from '../../bay/bay-test-support'
import type { Bay } from '../../model/bay'
import type { Project, Wall } from '../../model/types'
import { effectiveWallThickness } from '../../scene/construction-profile'
import { SET_BAY_TYPE, setBayType, setBayTypeAtFace } from './bay-commands'
import {
  GROUND_FLOOR_ID,
  bayDispatcher,
  expectMessage,
  projectWithBays,
  refusalOf,
  storedBay,
} from './bay-commands-test-support'

const DIGITS = 3
const THICK_MM = 300
const BOX = sampleBoxBay({ depth: 600, endDepth: 700 })
const CANTED = sampleBay({ sideAngle: 30, endSideAngle: 60, depth: 400, endDepth: 500 })

/** The ground floor of the bay tests, whose one wall has the given changes and holds the bay. */
function projectOnWall(bay: Bay, changes: Partial<Wall>): Project {
  const project = projectWithBays({ ground: [structuredClone(bay)] })
  const [ground] = project.floors
  if (ground !== undefined) ground.walls = ground.walls.map((wall) => ({ ...wall, ...changes }))
  return project
}

function hostThicknessOf(project: Project): number {
  return effectiveWallThickness(project.floors[0]?.walls[0] as Wall)
}

/** Passes when both sides of the stored bay read as deep at the face as those of `before`. */
function expectSameDepths(project: Project, before: Bay, face: BayFace): void {
  const thickness = hostThicknessOf(project)
  const { sideDepths } = bayFaceMeasures(storedBay(project), thickness, face)
  const wanted = bayFaceMeasures(before, thickness, face).sideDepths
  expect(sideDepths.start).toBeCloseTo(wanted.start, DIGITS)
  expect(sideDepths.end).toBeCloseTo(wanted.end, DIGITS)
}

describe('setBayTypeAtFace', () => {
  it('names the face beside the floor, the bay, and the bay type', () => {
    const command = setBayTypeAtFace(GROUND_FLOOR_ID, 'bay-1', { type: 'box-bay', face: 'inner' })

    expect(command.type).toBe(SET_BAY_TYPE)
    expect(command.params).toEqual({
      floorId: GROUND_FLOOR_ID,
      bayId: 'bay-1',
      type: 'box-bay',
      face: 'inner',
    })
    expect(command.description).toBe('Change bay type')
  })
})

describe('a type change of a bay with two depths on thick walls', () => {
  it.each<{ from: string; bay: Bay; type: string; face: BayFace }>([
    { from: 'a box bay', bay: BOX, type: 'canted-bay', face: 'outer' },
    { from: 'a box bay', bay: BOX, type: 'canted-bay', face: 'inner' },
    { from: 'a canted bay', bay: CANTED, type: 'box-bay', face: 'outer' },
    { from: 'a canted bay', bay: CANTED, type: 'box-bay', face: 'inner' },
    { from: 'a canted bay', bay: CANTED, type: 'canted-bay', face: 'outer' },
  ])('keeps what both sides of $from read at the $face face as $type', ({ bay, type, face }) => {
    const project = projectOnWall(bay, { thickness: THICK_MM })

    bayDispatcher(project).dispatch(setBayTypeAtFace(GROUND_FLOOR_ID, 'bay-1', { type, face }))

    expect(storedBay(project).type).toBe(type)
    expectSameDepths(project, bay, face)
  })

  it('keeps what they read at the outer face when the command names no face', () => {
    const project = projectOnWall(BOX, { thickness: THICK_MM })

    bayDispatcher(project).dispatch(setBayType(GROUND_FLOOR_ID, 'bay-1', 'canted-bay'))

    expectSameDepths(project, BOX, 'outer')
  })

  it('reads them by the thickness that the construction of the wall gives it', () => {
    const project = projectOnWall(BOX, { constructionProfile: 'solid-masonry-brick' })

    bayDispatcher(project).dispatch(setBayType(GROUND_FLOOR_ID, 'bay-1', 'canted-bay'))

    expect(hostThicknessOf(project)).not.toBe(project.floors[0]?.walls[0]?.thickness)
    expectSameDepths(project, BOX, 'outer')
  })

  it('keeps the stored depths of a bay whose wall is gone, which no face can be read from', () => {
    const project = projectOnWall(BOX, { id: 'another-wall' })

    bayDispatcher(project).dispatch(setBayType(GROUND_FLOOR_ID, 'bay-1', 'canted-bay'))

    expect(storedBay(project)).toMatchObject({ type: 'canted-bay', depth: 600, endDepth: 700 })
  })

  it('is refused for its front, and not for a depth, when the new sides would cross', () => {
    const deep = sampleBoxBay({ depth: 900, endDepth: 925 })
    const project = projectOnWall(deep, { thickness: THICK_MM })
    const before = structuredClone(project)

    const rejection = refusalOf(
      bayDispatcher(project),
      setBayType(GROUND_FLOOR_ID, 'bay-1', 'canted-bay'),
    )

    expectMessage(rejection, BAY_MESSAGES.frontTooShort)
    expect(project).toEqual(before)
  })
})
