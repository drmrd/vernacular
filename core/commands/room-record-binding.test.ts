import { describe, expect, it } from 'vitest'
import { createSceneGraphDeriver, wallNetworkBuildCount } from '../index'
import { renameProject } from './handlers/project-commands'
import {
  dispatcherFor,
  drawPartition,
  twoLoopsWithOneRecord,
  twoLoopsWithSideLessRecords,
} from './testing/room-record-fixtures'

const ONE_BUILD = 1
const NO_BUILDS = 0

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
    const { derive } = createSceneGraphDeriver()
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
})
