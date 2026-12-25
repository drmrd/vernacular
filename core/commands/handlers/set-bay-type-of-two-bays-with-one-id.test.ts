import { describe, expect, it } from 'vitest'
import { both, BRICK, CREAM, facetPaint, SAGE } from '../../bay/bay-facet-paint-test-support'
import { sampleBay, sampleBowBay } from '../../bay/bay-test-support'
import type { Bay } from '../../model/bay'
import { createWall } from '../../model/factories'
import type { Project } from '../../model/types'
import { setBayType } from './bay-commands'
import {
  bayDispatcher,
  GROUND_FLOOR_ID,
  projectWithBays,
  UPPER_FLOOR_ID,
} from './bay-commands-test-support'

const PAINT = facetPaint('bay-1', [both(SAGE), both(CREAM), both(BRICK), both(CREAM), both(SAGE)])

/** Where the second bay with the id `bay-1` stands: on its own wall, `north`. */
const ON_THE_NORTH_WALL = { hostWallId: 'north', position: 2000 }

interface TwoBaysWithOneId {
  first?: Bay
  second: Bay
  secondFloorId?: string
  type?: string
}

/** Changes the type of the first of two bays with one id, and gives the project after it. */
function afterTypeChangeOfTheFirst({
  first = sampleBowBay(),
  second,
  secondFloorId = GROUND_FLOOR_ID,
  type = 'box-bay',
}: TwoBaysWithOneId): Project {
  const project = projectWithBays(
    secondFloorId === GROUND_FLOOR_ID
      ? { ground: [first, second] }
      : { ground: [first], upper: [second] },
  )
  const north = createWall({ x: 8000, y: 6000 }, { x: 0, y: 6000 }, { id: 'north' })
  project.floors = project.floors.map((floor) =>
    floor.id === secondFloorId ? { ...floor, walls: [...floor.walls, north] } : floor,
  )
  project.paint = { ...PAINT }
  bayDispatcher(project).dispatch(setBayType(GROUND_FLOOR_ID, 'bay-1', type))
  return project
}

describe('a type change of one of two bays with one id', () => {
  it('leaves every paint entry where it is while the other bay has the facet', () => {
    const project = afterTypeChangeOfTheFirst({ second: sampleBowBay(ON_THE_NORTH_WALL) })

    expect(project.floors[0]?.bays?.[0]?.type).toBe('box-bay')
    expect(project.paint).toEqual(PAINT)
  })

  it('removes only the paint of the facets that neither bay has any longer', () => {
    const project = afterTypeChangeOfTheFirst({ second: sampleBay(ON_THE_NORTH_WALL) })

    expect(project.floors[0]?.bays?.[0]?.type).toBe('box-bay')
    expect(project.paint).toEqual(facetPaint('bay-1', [both(SAGE), both(CREAM), both(BRICK)]))
  })

  it('leaves the paint where it is when the other bay stands on another floor', () => {
    const project = afterTypeChangeOfTheFirst({
      second: sampleBowBay(ON_THE_NORTH_WALL),
      secondFloorId: UPPER_FLOOR_ID,
    })

    expect(project.floors[0]?.bays?.[0]?.type).toBe('box-bay')
    expect(project.paint).toEqual(PAINT)
  })

  it('leaves the paint where it is when the bay that changes gains facets', () => {
    const project = afterTypeChangeOfTheFirst({
      first: sampleBay(),
      second: sampleBowBay(ON_THE_NORTH_WALL),
      type: 'bow-window',
    })

    expect(project.floors[0]?.bays?.[0]?.type).toBe('bow-window')
    expect(project.paint).toEqual(PAINT)
  })
})
