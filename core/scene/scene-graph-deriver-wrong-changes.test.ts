import { describe, expect, it } from 'vitest'
import { NO_CHANGES } from '../commands/change-set'
import type { ChangeSet } from '../commands/change-set'
import type { Floor, Project } from '../model/types'
import { deriveSceneGraph } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'
import { GROUND_FLOOR_ID, UPPER_FLOOR_ID, twoFurnishedFloors } from './two-floor-cache-test-support'

const THICKER_WALL_MM = 400
const MOVED_DOOR_POSITION_MM = 2000
const MOVED_SOFA = { x: 2500, y: 1200 }

function withGround(project: Project, change: (ground: Floor) => Floor): Project {
  const [ground, ...others] = project.floors
  if (ground === undefined) throw new Error('expected a ground floor in the project')
  return { ...project, floors: [change(ground), ...others] }
}

/** Edits that replace the object of an element, so a cache keyed on that object must miss. */
const REPLACING_EDITS: Array<[string, (project: Project) => Project]> = [
  [
    'a wall under a door gets thicker',
    (project) =>
      withGround(project, (ground) => ({
        ...ground,
        walls: ground.walls.map((wall) =>
          wall.id === 'ground-wall-south' ? { ...wall, thickness: THICKER_WALL_MM } : wall,
        ),
      })),
  ],
  [
    'a door moves along its wall',
    (project) =>
      withGround(project, (ground) => ({
        ...ground,
        openings: ground.openings.map((door) => ({ ...door, position: MOVED_DOOR_POSITION_MM })),
      })),
  ],
  [
    'a sofa moves',
    (project) =>
      withGround(project, (ground) => ({
        ...ground,
        furniture: ground.furniture.map((sofa) => ({ ...sofa, position: MOVED_SOFA })),
      })),
  ],
  [
    'a wall of the room goes',
    (project) =>
      withGround(project, (ground) => ({
        ...ground,
        walls: ground.walls.filter((wall) => wall.id !== 'ground-wall-east'),
      })),
  ],
]

const WRONG_CHANGE_SETS: Array<[string, ChangeSet]> = [
  ['an empty change set', NO_CHANGES],
  [
    'a change set that names the other floor',
    { ...NO_CHANGES, floors: { ...NO_CHANGES.floors, changed: [UPPER_FLOOR_ID] } },
  ],
  [
    'a change set that names only another kind of element',
    { ...NO_CHANGES, changed: [{ kind: 'roof', id: 'upper-roof' }] },
  ],
]

describe('a warm scene graph deriver that is told too little about an edit that replaces an element', () => {
  describe.each(REPLACING_EDITS)('when %s', (_edit, edit) => {
    it.each(WRONG_CHANGE_SETS)(
      'derives what a cold derivation derives after %s',
      (_label, changes) => {
        const before = twoFurnishedFloors()
        const { derive, invalidate } = createSceneGraphDeriver()
        derive(before)
        const after = edit(before)

        invalidate(changes)

        expect(derive(after)).toEqual(deriveSceneGraph(after))
      },
    )
  })

  it('has the id of the floor that now holds a wall object after an empty change set', () => {
    const before = twoFurnishedFloors()
    const { derive, invalidate } = createSceneGraphDeriver()
    derive(before)
    const after = withGround(before, (ground) => ({ ...ground, id: GROUND_FLOOR_ID + '-moved' }))

    invalidate(NO_CHANGES)

    expect(derive(after).walls.map((wall) => wall.floorId)).toEqual(
      deriveSceneGraph(after).walls.map((wall) => wall.floorId),
    )
  })
})
