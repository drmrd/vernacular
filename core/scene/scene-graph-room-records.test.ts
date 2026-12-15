import { describe, expect, it } from 'vitest'
import {
  setRoomCeilingHeight,
  setRoomCustomPolygon,
  setRoomName,
  roomTarget,
} from '../commands/handlers/room-commands'
import {
  dispatcherFor,
  GROUND_FLOOR_ID,
  onlyRoomOn,
  PARLOR_RECORD_ID,
  twoLoopsWithoutRecords,
} from '../commands/testing/room-record-fixtures'
import { polygonArea } from '../geometry/polygon'
import type { Point, Project } from '../model/types'
import { nodesOf } from './nodes-of'
import { deriveSceneGraph } from './scene-graph'
import { roomKind } from './room-kind'

const TALL_CEILING = 3600
const OUTLINE_WIDTH = 2000
const OUTLINE_DEPTH = 1500
const CUSTOM_OUTLINE: Point[] = [
  { x: 0, y: 0 },
  { x: OUTLINE_WIDTH, y: 0 },
  { x: OUTLINE_WIDTH, y: OUTLINE_DEPTH },
  { x: 0, y: OUTLINE_DEPTH },
]

function parlorTarget(project: Project) {
  return roomTarget({
    id: onlyRoomOn(project, GROUND_FLOOR_ID).id,
    recordId: PARLOR_RECORD_ID,
  })
}

function parlorNode(project: Project) {
  const node = nodesOf(deriveSceneGraph(project), roomKind).find(
    (candidate) => candidate.recordId === PARLOR_RECORD_ID,
  )
  if (node === undefined) throw new Error('expected a room node bound to the parlor record')
  return node
}

describe('a room scene node that follows its record', () => {
  it('carries the ceiling height a room command wrote', () => {
    const project = twoLoopsWithoutRecords()

    dispatcherFor(project).dispatch(setRoomCeilingHeight(parlorTarget(project), TALL_CEILING))

    expect(parlorNode(project).ceilingHeight).toBe(TALL_CEILING)
  })

  it('carries the custom outline a room command wrote, with its area', () => {
    const project = twoLoopsWithoutRecords()

    dispatcherFor(project).dispatch(setRoomCustomPolygon(parlorTarget(project), CUSTOM_OUTLINE))

    const node = parlorNode(project)
    expect(node.polygon).toEqual(CUSTOM_OUTLINE)
    expect(node.clearPolygon).toEqual(CUSTOM_OUTLINE)
    expect(node.outerPolygon).toEqual(CUSTOM_OUTLINE)
    expect(node.area).toBe(polygonArea(CUSTOM_OUTLINE))
  })

  it('keeps its record ceiling height when the room is later given only a name', () => {
    const project = twoLoopsWithoutRecords()
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(setRoomCeilingHeight(parlorTarget(project), TALL_CEILING))

    dispatcher.dispatch(setRoomName(parlorTarget(project), 'Parlor'))

    const node = parlorNode(project)
    expect(node.name).toBe('Parlor')
    expect(node.ceilingHeight).toBe(TALL_CEILING)
  })
})
