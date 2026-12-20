import { describe, expect, it } from 'vitest'
import { onlyRegion } from '../geometry/testing/region-fixtures'
import type { Point, Project } from '../model/types'
import { chimneyKind } from './chimney-kind'
import { nodesOf } from './nodes-of'
import {
  GROUND,
  WIDE_ROOM,
  ceilingRegionsOf,
  floorWithWalls,
  projectOf,
  rectangleWalls,
  roomAt,
  stackEndingAt,
} from './room-cut-test-support'
import { deriveSceneGraph } from './scene-graph'
import type { RoomSceneNode, SceneGraph } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const ROOM_CENTER: Point = { x: 3000, y: 2000 }
const ABOVE_CEILING_MM = 914
const HIGHER_ABOVE_CEILING_MM = 1500
const BELOW_CEILING_MM = -914

const FLOOR = floorWithWalls(GROUND, 0, rectangleWalls(GROUND, { x: 0, y: 0 }, WIDE_ROOM))

/** Every call shares the floor object, as an edit of the stack does. */
function houseWithStackEndingAt(heightAboveRoof: number): Project {
  return projectOf([FLOOR], [stackEndingAt('stack', ROOM_CENTER, heightAboveRoof)])
}

function roomOf(graph: SceneGraph): RoomSceneNode {
  return roomAt(graph, GROUND, ROOM_CENTER)
}

function stackTop(graph: SceneGraph): number {
  return nodesOf(graph, chimneyKind)[0]!.top
}

describe('a warm createSceneGraphDeriver when the top of a stack moves', () => {
  it('keeps the cut room object while the stack goes through the ceiling before and after', () => {
    const derive = createSceneGraphDeriver()
    const before = derive(houseWithStackEndingAt(ABOVE_CEILING_MM))

    const after = derive(houseWithStackEndingAt(HIGHER_ABOVE_CEILING_MM))

    expect(stackTop(after)).toBeGreaterThan(stackTop(before))
    expect(roomOf(after)).toBe(roomOf(before))
  })

  it('opens the ceiling again, as a cold derivation does, when the stack comes down below it', () => {
    const derive = createSceneGraphDeriver()
    const before = derive(houseWithStackEndingAt(ABOVE_CEILING_MM))
    const lowered = houseWithStackEndingAt(BELOW_CEILING_MM)

    const after = derive(lowered)

    expect(onlyRegion(ceilingRegionsOf(roomOf(before))).holes).toHaveLength(1)
    expect(onlyRegion(ceilingRegionsOf(roomOf(after))).holes).toHaveLength(0)
    expect(roomOf(after)).toStrictEqual(roomOf(deriveSceneGraph(lowered)))
  })
})
