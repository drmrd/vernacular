import { describe, expect, it } from 'vitest'
import {
  GROUND_FLOOR_ID,
  onlyRoomOn,
  twoLoopsWithoutRecords,
  twoLoopsWithOneRecord,
} from '../commands/testing/room-record-fixtures'
import { elementRefOf } from '../elements/element-ref-test-support'
import type { Project } from '../model/types'
import { roomAfterChange } from './room-after-change'
import { deriveSceneGraph } from './scene-graph'

function groundRoomRef(project: Project) {
  return elementRefOf(onlyRoomOn(project, GROUND_FLOOR_ID).id)
}

describe('roomAfterChange', () => {
  it('names the room by its record once a record is created for the room', () => {
    const before = twoLoopsWithoutRecords()
    const after = twoLoopsWithOneRecord()

    const followed = roomAfterChange(
      deriveSceneGraph(before),
      deriveSceneGraph(after),
      groundRoomRef(before),
    )

    expect(followed).toEqual(groundRoomRef(after))
    expect(followed).not.toEqual(groundRoomRef(before))
  })

  it('names the room by its faces once its record is removed', () => {
    const before = twoLoopsWithOneRecord()
    const after = twoLoopsWithoutRecords()

    const followed = roomAfterChange(
      deriveSceneGraph(before),
      deriveSceneGraph(after),
      groundRoomRef(before),
    )

    expect(followed).toEqual(groundRoomRef(after))
    expect(followed).not.toEqual(groundRoomRef(before))
  })

  it('names the same room when nothing about it changed', () => {
    const project = twoLoopsWithOneRecord()
    const graph = deriveSceneGraph(project)

    expect(roomAfterChange(graph, graph, groundRoomRef(project))).toEqual(groundRoomRef(project))
  })

  it('names no room when the faces of the room are gone from the next graph', () => {
    const before = twoLoopsWithoutRecords()
    const after = {
      ...before,
      floors: before.floors.filter((floor) => floor.id !== GROUND_FLOOR_ID),
    }

    expect(
      roomAfterChange(deriveSceneGraph(before), deriveSceneGraph(after), groundRoomRef(before)),
    ).toBeUndefined()
  })

  it('names no room when the reference names no room of the previous graph', () => {
    const project = twoLoopsWithoutRecords()
    const graph = deriveSceneGraph(project)

    expect(roomAfterChange(graph, graph, elementRefOf('room:faces:nowhere'))).toBeUndefined()
  })
})
