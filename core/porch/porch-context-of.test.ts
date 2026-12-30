import { describe, expect, it } from 'vitest'
import {
  houseFloor,
  houseProject,
  southBay,
  STOREY_MM,
  UPPER_FLOOR_ID,
  upperWalls,
} from '../bay/bay-house-test-support'
import { createChimney } from '../model/factories'
import type { Floor, Project } from '../model/types'
import { houseSolids } from './house-solids'
import { porchContextOf } from './porch-context-of'

const GRADE_MM = -900

function twoStories(): { project: Project; ground: Floor; upper: Floor } {
  const ground = houseFloor()
  const upper = houseFloor([], { id: UPPER_FLOOR_ID, elevation: STOREY_MM, walls: upperWalls() })
  const project = { ...houseProject(ground, upper), site: { gradeElevation: GRADE_MM } }
  return { project, ground, upper }
}

describe('porchContextOf', () => {
  it('gives the floor, the grade of the site, and the solids of the house', () => {
    const { project, ground } = twoStories()

    const context = porchContextOf(project, ground)

    expect(context.floor).toBe(ground)
    expect(context.gradeElevation).toBe(GRADE_MM)
    expect(context.solids).toEqual(houseSolids(project))
  })

  it('takes the grade at zero for a project with no site', () => {
    const floor = houseFloor()

    expect(porchContextOf(houseProject(floor), floor).gradeElevation).toBe(0)
  })

  it('says whether the floor stands over another story', () => {
    const { project, ground, upper } = twoStories()

    expect(porchContextOf(project, ground).overStory).toBe(false)
    expect(porchContextOf(project, upper).overStory).toBe(true)
  })

  it.each<[string, (project: Project, floor: Floor) => void]>([
    [
      'a bay arrives',
      (_, floor) => {
        floor.bays = [southBay()]
      },
    ],
    [
      'a chimney arrives',
      (project, floor) => {
        const position = { x: 2800, y: -380 }
        project.chimneys = [createChimney({ position, baseFloorId: floor.id })]
      },
    ],
    [
      'the grade goes down',
      (project) => {
        project.site = { gradeElevation: -1500 }
      },
    ],
  ])('follows the project that is changed in place when %s', (_, change) => {
    const { project, ground } = twoStories()
    const before = porchContextOf(project, ground).solids

    change(project, ground)

    const after = porchContextOf(project, ground).solids
    expect(after).not.toEqual(before)
    expect(after).toEqual(houseSolids(project))
  })

  it('does not fail for a chimney whose base floor is not in the project', () => {
    const { project, ground } = twoStories()
    const position = { x: 2800, y: -380 }
    project.chimneys = [createChimney({ position, baseFloorId: 'gone' })]

    const { solids } = porchContextOf(project, ground)

    expect(solids?.filter(({ kind }) => kind === 'chimney')).toEqual([])
    expect(solids).toHaveLength(8)
  })
})
