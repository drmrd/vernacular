import { describe, expect, it } from 'vitest'
import { createSceneGraphDeriver, wallNetworkBuildCount } from '../index'
import { createDimension } from '../model/factories'
import type { Point, Project } from '../model/types'
import { renameProject } from './handlers/project-commands'
import { rotateEntities } from './handlers/transform-commands'
import {
  dispatcherFor,
  drawPartition,
  twoLoopsWithOneRecord,
  twoLoopsWithSideLessRecords,
} from './testing/room-record-fixtures'

const ONE_BUILD = 1
const NO_BUILDS = 0
const QUARTER_TURN = Math.PI / 2
const ORIGIN: Point = { x: 0, y: 0 }
const DIMENSION_ID = 'width'
const DIMENSION_END: Point = { x: 4000, y: 0 }

/** Two loop floors with a side-less record on each, and one dimension on the ground floor. */
function twoLoopsWithOneDimension(): Project {
  const project = twoLoopsWithSideLessRecords()
  const [ground, ...above] = project.floors
  const width = createDimension({ start: ORIGIN, end: DIMENSION_END, id: DIMENSION_ID })
  return { ...project, floors: [{ ...ground!, dimensions: [width] }, ...above] }
}

describe('room record binding in the command layer', () => {
  it('rewrites the faces of a room record inside the command that replaced the walls', () => {
    const project = twoLoopsWithOneRecord()
    const partition = drawPartition()

    dispatcherFor(project).dispatch(partition)

    const [record] = project.roomRecords ?? []
    const partitionId = partition.params.wall.id
    expect(record?.boundary.map((face) => face.wallId)).toContain(partitionId)
  })

  it('leaves the room records the same objects when no command replaced a walls array', () => {
    const project = twoLoopsWithOneRecord()
    const recordsBefore = project.roomRecords
    const buildsBefore = wallNetworkBuildCount()

    dispatcherFor(project).dispatch(renameProject('Renamed house'))

    expect(project.roomRecords).toBe(recordsBefore)
    expect(wallNetworkBuildCount() - buildsBefore).toBe(NO_BUILDS)
  })

  it('builds one wall network for the changed floor across the command and the derivation', () => {
    const project = twoLoopsWithOneRecord()
    const derive = createSceneGraphDeriver()
    derive(project)
    const buildsBefore = wallNetworkBuildCount()
    const partition = drawPartition()

    dispatcherFor(project).dispatch(partition)
    const [record] = project.roomRecords ?? []
    derive(project)

    expect(record?.boundary.map((face) => face.wallId)).toContain(partition.params.wall.id)
    expect(wallNetworkBuildCount() - buildsBefore).toBe(ONE_BUILD)
  })

  it('leaves a stale record untouched when no command replaced a walls array', () => {
    const project = twoLoopsWithSideLessRecords()
    const [groundBefore] = project.roomRecords ?? []

    dispatcherFor(project).dispatch(renameProject('Renamed house'))

    expect(project.roomRecords?.[0]).toBe(groundBefore)
  })

  it('rebinds only the records of the floors whose walls changed', () => {
    const project = twoLoopsWithSideLessRecords()
    const [groundBefore, upperBefore] = project.roomRecords ?? []

    dispatcherFor(project).dispatch(drawPartition())

    expect(project.roomRecords?.[0]).not.toBe(groundBefore)
    expect(project.roomRecords?.[1]).toBe(upperBefore)
  })

  it('leaves the walls and the room records the same objects when only a dimension is turned', () => {
    const project = twoLoopsWithOneDimension()
    const recordsBefore = project.roomRecords
    const wallsBefore = project.floors[0]!.walls
    const buildsBefore = wallNetworkBuildCount()

    dispatcherFor(project).dispatch(rotateEntities([DIMENSION_ID], ORIGIN, QUARTER_TURN))

    const [ground] = project.floors
    expect(ground!.dimensions[0]!.end.y).toBeCloseTo(DIMENSION_END.x)
    expect(ground!.walls).toBe(wallsBefore)
    expect(project.roomRecords).toBe(recordsBefore)
    expect(wallNetworkBuildCount() - buildsBefore).toBe(NO_BUILDS)
  })
})
