// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { houseProject } from '../bay/bay-house-test-support'
import {
  CURRENT_SCHEMA_REVISION,
  CURRENT_SCHEMA_VERSION,
  clipboardSourceOf,
  createWall,
  deserializeClipboard,
  preparePaste,
  serializeClipboard,
} from '../index'
import type { ClipboardSnapshot, ClipboardSource, Project, Wall } from '../index'

const NEWER_REVISION = CURRENT_SCHEMA_REVISION + 1
const NEWEST_REVISION = CURRENT_SCHEMA_REVISION + 2
const SURVEY_KEY = 'com.example.survey'
const SURVEY = { [SURVEY_KEY]: { addedLater: 'kept' } }

function projectAt(schemaRevision?: number): Project {
  const project = houseProject()
  const revision = schemaRevision === undefined ? {} : { schemaRevision }
  return { ...project, meta: { ...project.meta, ...revision } }
}

function sourceAt(schemaRevision: number): ClipboardSource {
  return { schemaVersion: CURRENT_SCHEMA_VERSION, schemaRevision }
}

const PLAIN_WALL: Wall = {
  ...createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }, { id: 'south', thickness: 150 }),
  extensions: SURVEY,
}

const WALL_WITH_UNKNOWN_FIELD = { ...PLAIN_WALL, addedLater: 'yes' }

function snapshotOf(wall: Wall, source?: ClipboardSource): ClipboardSnapshot {
  return { walls: [wall], openings: [], dimensions: [], ...(source ? { source } : {}) }
}

function preparedFor(snapshot: ClipboardSnapshot, target: Project) {
  const prepared = preparePaste(snapshot, target)
  if (!prepared.ok) {
    throw new Error(`Expected the paste to be prepared, not refused as ${prepared.reason}`)
  }
  return { walls: prepared.snapshot.walls, droppedFields: prepared.droppedFields }
}

describe('the source that a copy records', () => {
  it.each([
    { name: 'no stored revision', stored: undefined, written: CURRENT_SCHEMA_REVISION },
    { name: 'a lower revision', stored: 0, written: CURRENT_SCHEMA_REVISION },
    { name: 'a higher revision', stored: NEWER_REVISION, written: NEWER_REVISION },
  ])('names the revision a save would write for a project with $name', ({ stored, written }) => {
    expect(clipboardSourceOf(projectAt(stored))).toEqual(sourceAt(written))
  })
})

describe('preparing a paste of fields this build does not know', () => {
  it.each([
    { name: 'the same newer revision', source: NEWER_REVISION, target: NEWER_REVISION },
    { name: 'a newer revision into a newer one', source: NEWER_REVISION, target: NEWEST_REVISION },
  ])('keeps them from $name', ({ source, target }) => {
    const snapshot = snapshotOf(WALL_WITH_UNKNOWN_FIELD, sourceAt(source))

    expect(preparedFor(snapshot, projectAt(target))).toEqual({
      walls: [WALL_WITH_UNKNOWN_FIELD],
      droppedFields: 0,
    })
  })

  it.each([
    { name: 'no source, into a newer project', source: undefined, target: NEWER_REVISION },
    { name: 'a newer source, into no stored revision', source: NEWER_REVISION, target: undefined },
    {
      name: "this build's source, into no stored revision",
      source: CURRENT_SCHEMA_REVISION,
      target: undefined,
    },
    {
      name: "this build's source, into this build's revision",
      source: CURRENT_SCHEMA_REVISION,
      target: CURRENT_SCHEMA_REVISION,
    },
    {
      name: "this build's source, into a newer project",
      source: CURRENT_SCHEMA_REVISION,
      target: NEWER_REVISION,
    },
    {
      name: 'an older source, into a newer project',
      source: CURRENT_SCHEMA_REVISION - 1,
      target: NEWER_REVISION,
    },
    { name: 'a source above the newer target', source: NEWEST_REVISION, target: NEWER_REVISION },
  ])('leaves them out, and keeps the extensions, for $name', ({ source, target }) => {
    const from = source === undefined ? undefined : sourceAt(source)

    const prepared = preparedFor(snapshotOf(WALL_WITH_UNKNOWN_FIELD, from), projectAt(target))

    expect(prepared).toEqual({ walls: [PLAIN_WALL], droppedFields: 1 })
  })

  it('keeps a source that went through the clipboard text, and the fields it vouches for', () => {
    const source = sourceAt(NEWER_REVISION)
    const text = serializeClipboard(snapshotOf(WALL_WITH_UNKNOWN_FIELD, source))

    const read = deserializeClipboard(text)!

    expect(read.source).toEqual(source)
    expect(preparedFor(read, projectAt(NEWER_REVISION))).toEqual({
      walls: [WALL_WITH_UNKNOWN_FIELD],
      droppedFields: 0,
    })
  })

  it.each([
    {
      name: 'a version that is text',
      source: { schemaVersion: '1', schemaRevision: NEWER_REVISION },
    },
    {
      name: 'a revision that is a fraction',
      source: { schemaVersion: CURRENT_SCHEMA_VERSION, schemaRevision: NEWER_REVISION + 0.5 },
    },
    { name: 'no revision', source: { schemaVersion: CURRENT_SCHEMA_VERSION } },
    { name: 'null', source: null },
  ])('counts a source with $name as absent', ({ source }) => {
    const text = serializeClipboard(
      snapshotOf(WALL_WITH_UNKNOWN_FIELD, source as unknown as ClipboardSource),
    )

    const prepared = preparedFor(deserializeClipboard(text)!, projectAt(NEWER_REVISION))

    expect(prepared).toEqual({ walls: [PLAIN_WALL], droppedFields: 1 })
  })
})

describe('refusing to prepare a paste', () => {
  it.each([CURRENT_SCHEMA_VERSION - 1, CURRENT_SCHEMA_VERSION + 1])(
    'refuses a copy from schema version %i',
    (schemaVersion) => {
      const source = { schemaVersion, schemaRevision: CURRENT_SCHEMA_REVISION }

      expect(preparePaste(snapshotOf(PLAIN_WALL, source), projectAt())).toEqual({
        ok: false,
        reason: 'other-version',
      })
    },
  )

  it.each([
    { name: 'into an ordinary project', revision: CURRENT_SCHEMA_REVISION },
    { name: 'between newer projects', revision: NEWER_REVISION },
  ])('refuses a wall without an end $name', ({ revision }) => {
    const wall: Partial<Wall> = { ...PLAIN_WALL }
    delete wall.end

    const prepared = preparePaste(snapshotOf(wall as Wall, sourceAt(revision)), projectAt(revision))

    expect(prepared).toEqual({ ok: false, reason: 'not-valid' })
  })
})
