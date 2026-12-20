import { describe, expect, it } from 'vitest'
import { SAMPLE_WINDOW, sampleBay, sampleBoxBay } from '../../bay/bay-test-support'
import { createWall } from '../../model/factories'
import type { Project } from '../../model/types'
import type { ProjectCommand } from '../project-command-map'
import { moveBay, setBay, setBayFacetWindows, setBayType } from './bay-commands'
import {
  GROUND_FLOOR_ID,
  bayDispatcher,
  groundBays,
  projectWithBays,
} from './bay-commands-test-support'

const FIRST = sampleBay()
const SECOND = sampleBoxBay({ hostWallId: 'north', position: 2000 })

/** A file that another program wrote can hold two bays with one id, here on two walls. */
function projectWithOneIdTwice(): Project {
  const project = projectWithBays({ ground: [FIRST, SECOND] })
  const north = createWall({ x: 8000, y: 6000 }, { x: 0, y: 6000 }, { id: 'north' })
  project.floors = project.floors.map((floor) =>
    floor.id === GROUND_FLOOR_ID ? { ...floor, walls: [...floor.walls, north] } : floor,
  )
  return project
}

const CASEMENT = { ...SAMPLE_WINDOW, type: 'casement-window' }

const CHANGES: [string, ProjectCommand][] = [
  ['a change of its depth', setBay(GROUND_FLOOR_ID, 'bay-1', { depth: 500 })],
  ['a move', moveBay(GROUND_FLOOR_ID, 'bay-1', 3000)],
  ['a change of its type', setBayType(GROUND_FLOOR_ID, 'bay-1', 'box-bay')],
  [
    'a change of its windows',
    setBayFacetWindows(GROUND_FLOOR_ID, 'bay-1', [{ facet: 1, window: CASEMENT }]),
  ],
]

describe('a floor with two bays of one id', () => {
  it.each(CHANGES)('changes the first in %s and leaves the second as it was', (_, command) => {
    const project = projectWithOneIdTwice()

    bayDispatcher(project).dispatch(command)

    const [first, second, ...more] = groundBays(project) ?? []
    expect(first).not.toEqual(FIRST)
    expect(first?.hostWallId).toBe(FIRST.hostWallId)
    expect(second).toEqual(SECOND)
    expect(more).toEqual([])
  })
})
