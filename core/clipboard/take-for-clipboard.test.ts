import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject, southBay, upperWalls } from '../bay/bay-house-test-support'
import { BUILTIN_ELEMENT_KINDS } from '../elements/builtin-kinds'
import type { ElementRef } from '../elements/element-ref'
import { elementRefOf } from '../elements/element-ref-test-support'
import { createFurnitureInstance, createOpening, createStair } from '../model/factories'
import type { Project } from '../model/types'
import { takeForClipboard, type ClipboardTake } from './take-for-clipboard'

const door = (id: string, hostWallId: string) =>
  createOpening({ id, type: 'single-swing-door', hostWallId, position: 1500, width: 900 })

const chair = (id: string) =>
  createFurnitureInstance({
    id,
    assetRef: { scope: 'project', contentHash: 'deadbeef' },
    position: { x: 4000, y: 2000 },
    footprint: { width: 800, depth: 800 },
  })

const dimension = (id: string) => ({
  id,
  start: { x: 0, y: 0 },
  end: { x: 8000, y: 0 },
  offset: 200,
})

/**
 * An invented house of two stories. The ground floor has a bay and a door on its south wall, a
 * door on its east wall, a dimension, and two chairs, one of which has the id of the south wall.
 * The upper floor has a door on its south wall and a dimension. A stair joins the two.
 */
function twoStories(): Project {
  const ground = houseFloor([southBay()], {
    openings: [door('south-door', 'south'), door('east-door', 'east')],
    dimensions: [dimension('ground-dimension')],
    furniture: [chair('chair'), chair('south')],
  })
  const upper = houseFloor([], {
    id: 'upper',
    elevation: 3000,
    walls: upperWalls(),
    openings: [door('upper-door', 'upper-south')],
    dimensions: [dimension('upper-dimension')],
  })
  const stair = createStair({
    id: 'stair',
    connection: { fromFloorId: ground.id, toFloorId: upper.id },
  })
  return { ...houseProject(ground, upper), stairs: [stair] }
}

const refs = (...keys: string[]): ElementRef[] => keys.map(elementRefOf)

const take = (...keys: string[]): ClipboardTake =>
  takeForClipboard(twoStories(), BUILTIN_ELEMENT_KINDS, refs(...keys))

function taken(...keys: string[]) {
  const result = take(...keys)
  if (result.status !== 'taken') throw new Error(`Nothing was taken: ${result.status}`)
  const { snapshot, leftOut } = result
  const ids = (items: readonly { id: string }[] = []) => items.map(({ id }) => id)
  return {
    walls: ids(snapshot.walls),
    openings: ids(snapshot.openings),
    dimensions: ids(snapshot.dimensions),
    bays: ids(snapshot.bays),
    leftOut,
  }
}

describe('taking a selection for the clipboard', () => {
  it('takes the walls and dimensions from the story they stand on, with the openings of the walls', () => {
    expect(taken('wall:upper-south', 'dimension:upper-dimension')).toEqual({
      walls: ['upper-south'],
      openings: ['upper-door'],
      dimensions: ['upper-dimension'],
      bays: [],
      leftOut: [],
    })
  })

  it('takes a dimension that is selected without a wall', () => {
    expect(taken('dimension:upper-dimension').dimensions).toEqual(['upper-dimension'])
  })

  it.each([
    ['walls', ['wall:south', 'wall:upper-south']],
    ['a wall and a dimension', ['wall:south', 'dimension:upper-dimension']],
    ['dimensions', ['dimension:ground-dimension', 'dimension:upper-dimension']],
  ])('takes nothing from %s of two stories', (_label, keys) => {
    expect(take(...keys)).toEqual({ status: 'several-stories' })
  })

  it('names the furniture and the stair that it leaves out', () => {
    const result = taken('wall:east', 'furniture:chair', 'stair:stair')

    expect(result.walls).toEqual(['east'])
    expect(result.leftOut).toEqual(refs('furniture:chair', 'stair:stair'))
  })

  it.each([
    ['another wall of the story', 'opening:east-door'],
    ['a wall of another story', 'opening:upper-door'],
  ])('leaves out a selected opening of %s', (_label, opening) => {
    expect(taken('wall:south', opening).leftOut).toEqual(refs(opening))
  })

  it.each([
    ['selected', ['wall:south', 'opening:south-door', 'bay:bay-1']],
    ['not selected', ['wall:south']],
  ])(
    'takes the opening and the bay of a selected wall and counts neither when they are %s',
    (_label, keys) => {
      const result = taken(...keys)

      expect(result.openings).toEqual(['south-door'])
      expect(result.bays).toEqual(['bay-1'])
      expect(result.leftOut).toEqual([])
    },
  )

  it('does not count a selected room, which follows from its walls', () => {
    expect(taken('wall:south', 'room:record:parlor').leftOut).toEqual([])
  })

  it.each([
    ['a room', ['room:record:parlor']],
    ['furniture', ['furniture:chair']],
    ['an opening', ['opening:south-door']],
    ['no element', []],
  ])('takes nothing from a selection of %s alone', (_label, keys) => {
    expect(take(...keys)).toEqual({ status: 'nothing' })
  })

  it('does not take a wall for an element of another kind that has its id', () => {
    expect(take('furniture:south')).toEqual({ status: 'nothing' })

    const result = taken('wall:east', 'furniture:south')

    expect(result.walls).toEqual(['east'])
    expect(result.leftOut).toEqual(refs('furniture:south'))
  })
})
