import { describe, expect, it } from 'vitest'
import { createEmptyProject, createFloor } from './factories'
import { ruleBreaksOf } from './rule-breaks-of'
import type { Floor } from './types'

const STORY_FIT_BREAK = {
  rule: 'floor/story-fit',
  message: 'This ceiling would reach into the floor above. Make the story taller first.',
  elements: [],
}

function floorAt(id: string, elevation: number, defaultCeilingHeight = 2438): Floor {
  return createFloor(id, { id, elevation, defaultCeilingHeight })
}

function breaksOfPlan(floors: Floor[]) {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  project.floors = floors
  return ruleBreaksOf(project)
}

describe('the ceilings of a stored plan that reach into the floor above', () => {
  it.each<[string, Floor[], number]>([
    ['a ceiling 49 mm under it', [floorAt('ground', 0), floorAt('upper', 2487)], 1],
    ['the floors listed top down', [floorAt('upper', 2487), floorAt('ground', 0)], 1],
    ['a basement under the ground floor', [floorAt('basement', -2400), floorAt('ground', 0)], 1],
    [
      'two stories that are both too low',
      [floorAt('ground', 0), floorAt('upper', 2400), floorAt('attic', 4800)],
      2,
    ],
    [
      'two floors at one level under a low floor',
      [floorAt('ground', 0), floorAt('annex', 0), floorAt('upper', 2400)],
      2,
    ],
  ])('are reported, one for each floor, with %s', (_what, floors, count) => {
    expect(breaksOfPlan(floors)).toEqual(Array.from({ length: count }, () => STORY_FIT_BREAK))
  })

  it.each<[string, Floor[]]>([
    ['a ceiling 50 mm under the floor above', [floorAt('ground', 0), floorAt('upper', 2488)]],
    ['two floors at one level', [floorAt('ground', 0), floorAt('annex', 0)]],
    ['a tall ceiling on the top floor', [floorAt('ground', 0), floorAt('upper', 3000, 6000)]],
  ])('are none for %s', (_what, floors) => {
    expect(breaksOfPlan(floors)).toEqual([])
  })
})
