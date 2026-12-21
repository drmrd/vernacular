import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Floor, Project, RoomOverride, RoomSceneNode } from '../../core'
import type { RoomRecord } from '../../core/model/types'
import {
  addWall,
  BUILTIN_ELEMENT_KINDS,
  CommandRegistry,
  deriveSceneGraph,
  decodeDocument,
  deriveFloorPlanGeometry,
  Dispatcher,
  registerAllProjectCommands,
  resolvePeriod,
  resolveStyle,
  type ProjectCommandMap,
} from '../../core'

const projectsDir = resolve('tests/fixtures/projects')
const corpusDir = resolve(projectsDir, 'corpus')

interface FixtureDocument {
  roomOverrides?: Record<string, RoomOverride>
}

interface DiscoveredFixture {
  /** Path relative to the projects fixture root, used as the it.each label. */
  label: string
  /** Absolute path to the fixture on disk. */
  path: string
}

function vernacularFixturesIn(directory: string, prefix: string): DiscoveredFixture[] {
  let entries: string[]
  try {
    entries = readdirSync(directory)
  } catch {
    return []
  }
  return entries
    .filter((name) => name.endsWith('.vernacular.json'))
    .sort()
    .map((name) => ({ label: prefix + name, path: resolve(directory, name) }))
}

function discoverProjectFixtures(): DiscoveredFixture[] {
  return [...vernacularFixturesIn(projectsDir, ''), ...vernacularFixturesIn(corpusDir, 'corpus/')]
}

function loadFixture(fixturePath: string): FixtureDocument {
  return JSON.parse(readFileSync(fixturePath, 'utf8')) as FixtureDocument
}

function loadProject(fixturePath: string): Project {
  const result = decodeDocument(new Uint8Array(readFileSync(fixturePath)))
  if (!result.ok)
    throw new Error(`${fixturePath} does not decode: ${JSON.stringify(result.failure)}`)
  return result.value.project
}

function roomNodeOfRecord(project: Project, recordId: string): RoomSceneNode | undefined {
  return deriveSceneGraph(project).rooms.find((room) => room.recordId === recordId)
}

/** A distance that puts the edit's wall clear of every room of the floor. */
const CLEARANCE_MM = 10000
const FREE_WALL_LENGTH_MM = 1000

/** Draws one free wall beyond the east end of each floor: a wall edit that joins no room. */
function editEveryFloorOnce(project: Project): Project {
  const registry = registerAllProjectCommands(
    new CommandRegistry<Project, ProjectCommandMap>(),
    BUILTIN_ELEMENT_KINDS,
  )
  const dispatcher = new Dispatcher(project, registry)
  for (const floor of [...project.floors]) {
    const east = Math.max(0, ...floor.walls.flatMap((wall) => [wall.start.x, wall.end.x]))
    const start = { x: east + CLEARANCE_MM, y: 0 }
    const end = { x: start.x, y: FREE_WALL_LENGTH_MM }
    dispatcher.dispatch(addWall(floor.id, start, end))
  }
  return project
}

function wallKeyOfRecordRoom(project: Project, record: RoomRecord): string | undefined {
  const floor = project.floors.find((candidate: Floor) => candidate.id === record.floorId)
  if (floor === undefined) return undefined
  const geometry = deriveFloorPlanGeometry(floor, { records: project.roomRecords })
  return geometry.rooms.find((room) => room.recordId === record.id)?.wallIds.join('|')
}

function expectRecordKeepsOverride(record: RoomRecord | undefined, override: RoomOverride): void {
  expect(record?.purpose).toBe(override.purpose)
  expect(record?.subPurpose).toBe(override.subPurpose)
  expect(record?.customPolygon).toEqual(override.customPolygon)
}

function expectRoomShowsOverride(project: Project, room: RoomSceneNode, override: RoomOverride) {
  expect(room.name).toBe(override.name)
  if (override.ceilingHeight !== undefined) expect(room.ceilingHeight).toBe(override.ceilingHeight)
  if (override.customPolygon !== undefined) expect(room.polygon).toEqual(override.customPolygon)
  if (override.periodOverride !== undefined) {
    expect(resolvePeriod(project, room.floorId, room.id)).toBe(override.periodOverride)
  }
  if (override.styleOverride !== undefined) {
    expect(resolveStyle(project, room.floorId, room.id)).toEqual(override.styleOverride)
  }
}

function expectRoomKeepsOverride(project: Project, key: string, override: RoomOverride): void {
  const room = roomNodeOfRecord(project, key)
  expect(room, `no room is bound to the record "${key}"`).toBeDefined()
  expectRecordKeepsOverride(
    project.roomRecords?.find((record) => record.id === key),
    override,
  )
  if (room !== undefined) expectRoomShowsOverride(project, room, override)
}

const fixtures = discoverProjectFixtures()
const recordFixtures = fixtures.filter((fixture) => {
  const overrides = loadFixture(fixture.path).roomOverrides
  return overrides !== undefined && Object.keys(overrides).length > 0
})

describe('stored room data binds to derived rooms', () => {
  it('discovers at least one fixture that declares room data', () => {
    expect(recordFixtures.length).toBeGreaterThan(0)
  })

  it.each(recordFixtures)(
    'every room override in $label becomes a room record bound to a derived room',
    ({ label, path }) => {
      const overrideKeys = Object.keys(loadFixture(path).roomOverrides ?? {})
      const project = loadProject(path)

      for (const key of overrideKeys) {
        expect(
          roomNodeOfRecord(project, key),
          `fixture ${label} declares room override "${key}" that binds to no room after the migration`,
        ).toBeDefined()
      }
    },
  )

  it.each(recordFixtures)(
    'every room of $label keeps its name, purpose, period, style, ceiling height and outline after one edit',
    ({ path }) => {
      const overrides = loadFixture(path).roomOverrides ?? {}
      const project = editEveryFloorOnce(loadProject(path))

      for (const [key, override] of Object.entries(overrides)) {
        expectRoomKeepsOverride(project, key, override)
      }
    },
  )

  it.each(recordFixtures)(
    'every record of $label sits on the room of its old key and is anchored after a wall edit on each floor',
    ({ path }) => {
      const project = loadProject(path)
      const records = project.roomRecords ?? []
      expect(records.length).toBeGreaterThan(0)
      for (const record of records) expect(wallKeyOfRecordRoom(project, record)).toBe(record.id)

      editEveryFloorOnce(project)

      for (const record of project.roomRecords ?? []) {
        expect(wallKeyOfRecordRoom(project, record)).toBe(record.id)
        if (record.floorId !== undefined) expect(record.anchor).toBeDefined()
      }
    },
  )
})
