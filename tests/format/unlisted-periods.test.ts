import { describe, expect, it } from 'vitest'
import {
  BUILTIN_ELEMENT_KINDS,
  CommandRegistry,
  Dispatcher,
  UNSET_PERIOD,
  createEmptyProject,
  createFloor,
  encodeDocument,
  registerAllProjectCommands,
  renameProject,
  setProjectPeriod,
  type ProjectCommandMap,
} from '../../core'
import type { Project, ProjectCommand } from '../../core'
import { readProject } from '../../storage/documents/document-store-test-kit'
import { InMemoryDirectory } from '../../storage/fs/in-memory-directory'
import { DocumentStore, FolderFiles } from '../../storage'

const FLOOR_ID = 'floor-1'
const PROJECT_ID = 'house'
const NEW_NAME = 'Renamed house'
const UNLISTED = { project: 'modern', floor: 'stone-age', room: 'gilded' }

interface StoredDocument {
  meta: { name: string; period: string }
  floors: { periodOverride?: string }[]
  roomRecords?: { periodOverride?: string }[]
}

function houseWithUnlistedPeriods(): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: UNLISTED.project,
    appVersion: '0.0.0',
  })
  project.floors = [{ ...createFloor('Ground', { id: FLOOR_ID }), periodOverride: UNLISTED.floor }]
  project.roomRecords = [
    { id: 'room-1', floorId: FLOOR_ID, boundary: [], periodOverride: UNLISTED.room },
  ]
  return project
}

function houseWithNoPeriod(): Project {
  return createEmptyProject({
    name: 'House',
    units: 'metric',
    period: UNSET_PERIOD,
    appVersion: '0.0.0',
  })
}

/** Stores the document of `project`, opens it, runs `command`, saves, and reads the saved JSON. */
async function openEditAndSave(project: Project, command: ProjectCommand): Promise<StoredDocument> {
  const directory = new InMemoryDirectory()
  await directory.writeFile('vernacular.json', encodeDocument(project, undefined).bytes)
  const store = new DocumentStore(new FolderFiles(PROJECT_ID, directory, { durable: true }))
  const opened = await readProject(store, PROJECT_ID)
  const dispatcher = new Dispatcher(
    opened,
    registerAllProjectCommands(
      new CommandRegistry<Project, ProjectCommandMap>(),
      BUILTIN_ELEMENT_KINDS,
    ),
  )
  dispatcher.dispatch(command)
  await store.save(PROJECT_ID, opened)
  const saved = await directory.readFile('vernacular.json')
  return JSON.parse(new TextDecoder().decode(saved)) as StoredDocument
}

function periodsOf(document: StoredDocument) {
  return {
    project: document.meta.period,
    floor: document.floors[0]?.periodOverride,
    room: document.roomRecords?.[0]?.periodOverride,
  }
}

describe('a period the registry does not list, across a document store save', () => {
  it('stays on the project, the floor, and the room when the file is edited', async () => {
    const saved = await openEditAndSave(houseWithUnlistedPeriods(), renameProject(NEW_NAME))

    expect(saved.meta.name).toBe(NEW_NAME)
    expect(periodsOf(saved)).toEqual(UNLISTED)
  })

  it('stays on the floor and the room when the user picks a project period', async () => {
    const saved = await openEditAndSave(houseWithUnlistedPeriods(), setProjectPeriod('victorian'))

    expect(periodsOf(saved)).toEqual({ ...UNLISTED, project: 'victorian' })
  })

  it('leaves a project with no period stored as unknown', async () => {
    const saved = await openEditAndSave(houseWithNoPeriod(), renameProject(NEW_NAME))

    expect(saved.meta.name).toBe(NEW_NAME)
    expect(saved.meta.period).toBe('unknown')
  })
})
