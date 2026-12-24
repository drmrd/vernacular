import { describe, expect, it } from 'vitest'
import {
  nodesOf,
  planBoundsOf,
  porchKind,
  roomKind,
  ruleBreaksOf,
  type RoomSceneNode,
} from '../../core'
import { HARNESS_FIXTURES } from './harness-fixtures'
import { storyJointProject } from './story-joint-harness-fixtures'

const SCENE = HARNESS_FIXTURES['story-joint']
const CEILING_MM = 2438
const FLOOR_STRUCTURE_MM = 562
const OVERHANG_Y_MM = -1500
const MAIN_FAR_X_MM = 6000
const PARTITION_X_MM = 3000

function roomsOn(floorId: string): RoomSceneNode[] {
  return nodesOf(SCENE, roomKind).filter((room) => room.floorId === floorId)
}

const boundsOf = (room: RoomSceneNode) => planBoundsOf(room.polygon)!

describe('the house of the story joint scenes', () => {
  it('stores nothing that breaks a rule, the porch under the overhang included', () => {
    expect(ruleBreaksOf(storyJointProject())).toEqual([])
  })

  it('stands two upper rooms on a floor structure that reaches down to the 2438 ceiling', () => {
    expect(roomsOn('upper').map((room) => room.slabThickness)).toEqual([
      FLOOR_STRUCTURE_MM,
      FLOOR_STRUCTURE_MM,
    ])
  })

  it('overhangs the front with both upper rooms, which meet on the line between them', () => {
    const upper = roomsOn('upper')
      .map(boundsOf)
      .sort((first, second) => first.min.x - second.min.x)

    expect(upper.map(({ min }) => min.y)).toEqual([OVERHANG_Y_MM, OVERHANG_Y_MM])
    expect(upper.map(({ min, max }) => [min.x, max.x])).toEqual([
      [0, PARTITION_X_MM],
      [PARTITION_X_MM, MAIN_FAR_X_MM],
    ])
  })

  it('covers only part of the ground floor, whose wing reaches past the upper story', () => {
    const groundEast = Math.max(...roomsOn('ground').map((room) => boundsOf(room).max.x))
    const upperEast = Math.max(...roomsOn('upper').map((room) => boundsOf(room).max.x))

    expect(groundEast).toBeGreaterThan(upperEast)
  })

  it('shows the same house in the scene of its painted front west corner', () => {
    expect(HARNESS_FIXTURES['story-joint-painted']).toBe(SCENE)
  })

  it('puts a porch with a ceiling under the west upper room, below the floor structure', () => {
    const [porch] = nodesOf(SCENE, porchKind)
    const porchBounds = planBoundsOf(porch!.ceiling!.outline)!
    const [west] = roomsOn('upper')
      .map(boundsOf)
      .sort((first, second) => first.min.x - second.min.x)

    expect(porch!.ceiling!.height).toBeLessThan(CEILING_MM)
    expect(porchBounds.min.x).toBeGreaterThan(west!.min.x)
    expect(porchBounds.max.x).toBeLessThan(west!.max.x)
    expect(porchBounds.min.y).toBeGreaterThan(west!.min.y)
  })
})
