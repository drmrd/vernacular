import { describe, expect, it } from 'vitest'
import { BUILTIN_ELEMENT_KINDS } from '../elements/builtin-kinds'
import {
  createSceneGraphDeriver,
  Dispatcher,
  registerAllProjectCommands,
  wallNetworkBuildCount,
} from '../index'
import type { Project } from '../model/types'
import { CommandRegistry } from './command-registry'
import { renameProject } from './handlers/project-commands'
import { addWall } from './handlers/wall-commands'
import {
  GROUND_FLOOR_ID,
  PARTITION_END,
  PARTITION_START,
  twoLoopsWithOneRecord,
} from './testing/room-record-fixtures'

const ONE_BUILD = 1
const NO_BUILDS = 0

function dispatcherFor(project: Project): Dispatcher<Project> {
  const registry = registerAllProjectCommands(new CommandRegistry<Project>(), BUILTIN_ELEMENT_KINDS)
  return new Dispatcher(project, registry)
}

/** A command that replaces the walls array of the ground floor with one that has a partition. */
function drawPartition() {
  return addWall(GROUND_FLOOR_ID, PARTITION_START, PARTITION_END)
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
})
