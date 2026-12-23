import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject, southBay } from '../bay/bay-house-test-support'
import { sampleBoxBay } from '../bay/bay-test-support'
import type { Bay } from '../model/bay'
import type { Project } from '../model/types'
import { floorStoryCover } from './floor-story-cover'
import { sidesAgainstWalls } from './sides-against-walls'
import {
  GROUND_FLOOR_ID,
  at,
  projectOf,
  roofOver,
  twoStoryBlock,
} from './sides-against-walls-test-support'

// ADR-0280: the roof over a bay is a roof that the user draws.
describe('covering a story with a bay', () => {
  function outlinesOver(project: Project) {
    const cover = floorStoryCover(project, 'ground')
    return 'roofs' in cover
      ? cover.roofs.map((roof) => roof.outline.map((edge) => edge.start))
      : cover.refusal
  }

  it.each<[string, Bay]>([
    ['a canted bay', southBay()],
    ['a box bay', sampleBoxBay({ side: 'negative' })],
  ])('roofs the story over its drawn walls and leaves out %s', (_, bay) => {
    const outlines = outlinesOver(houseProject(houseFloor([bay])))

    expect(outlines).toEqual([[at(-75, -75), at(8075, -75), at(8075, 6075), at(-75, 6075)]])
  })
})

describe('the roof that a user draws over a bay', () => {
  it('has its back side against the wall of the bay', () => {
    const bay = southBay({ hostWallId: 'ground-south', position: 1500, width: 2000 })
    const [ground, upper] = twoStoryBlock().floors
    if (ground === undefined || upper === undefined) throw new Error('expected two stories')
    const project = projectOf({ ...ground, bays: [bay] }, upper)
    const roof = roofOver([at(400, 0), at(1000, -600), at(2200, -600), at(2800, 0)])

    expect(sidesAgainstWalls(project, GROUND_FLOOR_ID, roof)).toEqual(['edge-3'])
  })
})
