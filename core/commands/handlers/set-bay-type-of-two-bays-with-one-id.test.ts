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

/**
 * The project after a file that holds two bays with one id has the type of the first, a bow window
 * of five facets on the ground floor, changed to a box bay.
 */
function afterTypeChangeOfTheFirst(second: Bay, secondFloorId = GROUND_FLOOR_ID): Project {
  const first = sampleBowBay()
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
  bayDispatcher(project).dispatch(setBayType(GROUND_FLOOR_ID, 'bay-1', 'box-bay'))
  return project
}

describe('a type change of one of two bays with one id', () => {
  it('leaves every paint entry where it is while the other bay has the facet', () => {
    const project = afterTypeChangeOfTheFirst(sampleBowBay(ON_THE_NORTH_WALL))

    expect(project.floors[0]?.bays?.[0]?.type).toBe('box-bay')
    expect(project.paint).toEqual(PAINT)
  })

  it('removes only the paint of the facets that neither bay has any longer', () => {
    const project = afterTypeChangeOfTheFirst(sampleBay(ON_THE_NORTH_WALL))

    expect(project.floors[0]?.bays?.[0]?.type).toBe('box-bay')
    expect(project.paint).toEqual(facetPaint('bay-1', [both(SAGE), both(CREAM), both(BRICK)]))
  })

  it('leaves the paint where it is when the other bay stands on another floor', () => {
    const project = afterTypeChangeOfTheFirst(sampleBowBay(ON_THE_NORTH_WALL), UPPER_FLOOR_ID)

    expect(project.floors[0]?.bays?.[0]?.type).toBe('box-bay')
    expect(project.paint).toEqual(PAINT)
  })
})
