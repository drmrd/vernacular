import { describe, expect, it } from 'vitest'
import { createOpening } from '../model/factories'
import type { Floor, Project } from '../model/types'
import {
  FACES_OF_ONE_ROOM,
  ONE_ROOM,
  faceRuns,
  upperRoomAt,
  upperStory,
} from './outer-wall-faces-test-support'
import { createSceneGraphDeriver } from './scene-graph-deriver'
import { WIDE, houseWith, lower } from './sides-over-ceiling-test-support'

const INSIDE = { x: 1500, y: 1500 }
const [NORTH_FACE, ...OTHER_FACES] = FACES_OF_ONE_ROOM

const ground = lower(WIDE)
const upper = upperStory(ONE_ROOM)
const [north, ...others] = upper.walls

/** The upper room before and after the edit, from one deriver that saw both projects. */
function upperRoomAcross(before: Project, after: Project) {
  const derive = createSceneGraphDeriver()
  const previous = upperRoomAt(derive(before), INSIDE)
  return { previous, next: upperRoomAt(derive(after), INSIDE) }
}

function withNorthSide(...walls: Floor['walls']): Project {
  return houseWith(ground, { ...upper, walls: [...walls, ...others] })
}

describe('the wall faces on a room node of a warm scene graph deriver', () => {
  it.each([
    [
      'is redrawn the other way',
      [{ ...north!, start: north!.end, end: north!.start }],
      ['upper-0 left: -100,-100 to 3100,-100'],
    ],
    [
      'is redrawn as a new wall',
      [{ ...north!, id: 'upper-redrawn' }],
      ['upper-redrawn right: -100,-100 to 3100,-100'],
    ],
    [
      'is redrawn as two walls in line',
      [
        { ...north!, end: { x: 1000, y: 0 } },
        { ...north!, id: 'upper-rest', start: { x: 1000, y: 0 } },
      ],
      ['upper-0 right: -100,-100 to 1000,-100', 'upper-rest right: 1000,-100 to 3100,-100'],
    ],
  ])('change when a wall behind the same outline %s', (_edit, walls, expected) => {
    const { previous, next } = upperRoomAcross(withNorthSide(north!), withNorthSide(...walls))

    expect(faceRuns(previous)).toEqual([NORTH_FACE, ...OTHER_FACES])
    expect(faceRuns(next)).toEqual([...expected, ...OTHER_FACES].sort())
    expect(next).not.toBe(previous)
  })

  it('come when a floor is added below, and go when it is removed', () => {
    const alone = houseWith(upper)
    const derive = createSceneGraphDeriver()

    const before = upperRoomAt(derive(alone), INSIDE)
    const over = upperRoomAt(derive(houseWith(ground, upper)), INSIDE)
    const after = upperRoomAt(derive(alone), INSIDE)

    expect(before).not.toHaveProperty('outerWallFaces')
    expect(faceRuns(over)).toEqual(FACES_OF_ONE_ROOM)
    expect(after).not.toHaveProperty('outerWallFaces')
  })

  const door = createOpening({
    type: 'single-swing-door',
    hostWallId: 'upper-0',
    position: 1500,
    width: 800,
  })

  it.each<[string, Floor, Floor]>([
    ['a door goes into a wall behind it', ground, { ...upper, openings: [door] }],
    ['the floor below is renamed', { ...ground, name: 'Parlor floor' }, upper],
  ])('stay on the same room node when %s', (_edit, below, edited) => {
    const { previous, next } = upperRoomAcross(houseWith(ground, upper), houseWith(below, edited))

    expect(faceRuns(next)).toEqual(FACES_OF_ONE_ROOM)
    expect(next).toBe(previous)
  })
})
