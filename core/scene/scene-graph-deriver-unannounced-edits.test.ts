import { describe, expect, it } from 'vitest'
import type { Floor, Project } from '../model/types'
import { deriveSceneGraph } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'
import { GROUND_FLOOR_ID, twoFurnishedFloors } from './two-floor-cache-test-support'

const THICKER_WALL_MM = 400
const MOVED_DOOR_POSITION_MM = 2000
const MOVED_SOFA = { x: 2500, y: 1200 }
const NEW_CEILING_HEIGHT_MM = 3500
const NEW_ELEVATION_MM = 150

function withGround(project: Project, change: (ground: Floor) => Floor): Project {
  const [ground, ...others] = project.floors
  if (ground === undefined) throw new Error('expected a ground floor in the project')
  return { ...project, floors: [change(ground), ...others] }
}

/** Edits that a cache must see by what it compares, since the deriver is told of none of them. */
const EDITS: Array<[string, (project: Project) => Project]> = [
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
  [
    'the ceiling height of the floor changes',
    (project) =>
      withGround(project, (ground) => ({ ...ground, defaultCeilingHeight: NEW_CEILING_HEIGHT_MM })),
  ],
  [
    'the elevation of the floor changes',
    (project) => withGround(project, (ground) => ({ ...ground, elevation: NEW_ELEVATION_MM })),
  ],
  [
    'the floor is renamed',
    (project) => withGround(project, (ground) => ({ ...ground, name: 'Parlor floor' })),
  ],
]

describe('a warm scene graph deriver that is told of no edit', () => {
  it.each(EDITS)('derives what a cold derivation derives after %s', (_edit, edit) => {
    const before = twoFurnishedFloors()
    const derive = createSceneGraphDeriver()
    derive(before)
    const after = edit(before)

    expect(derive(after)).toEqual(deriveSceneGraph(after))
  })

  it('has the id of the floor that now holds a wall object', () => {
    const before = twoFurnishedFloors()
    const derive = createSceneGraphDeriver()
    derive(before)
    const after = withGround(before, (ground) => ({ ...ground, id: GROUND_FLOOR_ID + '-moved' }))

    expect(derive(after).walls.map((wall) => wall.floorId)).toEqual(
      deriveSceneGraph(after).walls.map((wall) => wall.floorId),
    )
  })
})
