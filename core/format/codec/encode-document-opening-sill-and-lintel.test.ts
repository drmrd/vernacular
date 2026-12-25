// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Json } from '../../../tests/fixtures/projects/versions/fixture-documents'
import {
  failureKindOf,
  valueOf,
  writtenDocument,
} from '../../../tests/format/schema-revision-test-support'
import {
  CURRENT_SCHEMA_REVISION,
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  decodeDocument,
  encodeDocument,
} from '../../index'
import type { Opening, OpeningLintel, OpeningSill, Project } from '../../index'

const REVISION_WITH_SILLS_AND_LINTELS = 8
const WALL_ID = 'south'
const WALL_LENGTH_MM = 6000
const WINDOW_SPACING_MM = 2000

const SIZED_SILL: OpeningSill = { kind: 'stone', height: 150, projection: 45, extension: 60 }
const SIZED_LINTEL: OpeningLintel = { kind: 'stone', height: 220, projection: 25, extension: 90 }
const FLUSH_END_LINTEL: OpeningLintel = { kind: 'stone', extension: 0 }

type Settings = Pick<Opening, 'sill' | 'lintel'>

/** A house with one wall that holds one window for each of the given settings. */
function projectWithWindows(...settings: Settings[]): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const wall = createWall({ x: 0, y: 0 }, { x: WALL_LENGTH_MM, y: 0 }, { id: WALL_ID })
  const floor = createFloor('Ground', { id: 'floor-1', walls: [wall] })
  floor.openings = settings.map((setting, index) => ({
    ...createOpening({
      id: `window-${index}`,
      type: 'double-hung-window',
      hostWallId: WALL_ID,
      position: WINDOW_SPACING_MM * (index + 1) - WINDOW_SPACING_MM / 2,
    }),
    ...setting,
  }))
  project.floors = [floor]
  return project
}

function openingsOf(document: Json): Json[] {
  return (document.floors as { openings?: Json[] }[])[0]?.openings ?? []
}

function decodedOpeningsOf(project: Project): Opening[] | undefined {
  const decoded = valueOf(decodeDocument(encodeDocument(project, undefined).bytes))
  return decoded.project.floors[0]?.openings
}

describe('the sill and the lintel of an opening in a document', () => {
  it('keeps a stone sill with its sizes and a lintel of none, and names their revision', () => {
    const project = projectWithWindows({ sill: SIZED_SILL, lintel: { kind: 'none' } })

    const decoded = decodedOpeningsOf(project)
    const written = writtenDocument(project)

    expect(decoded).toStrictEqual(project.floors[0]?.openings)
    expect(openingsOf(written)[0]?.sill).toStrictEqual(SIZED_SILL)
    expect(openingsOf(written)[0]?.lintel).toStrictEqual({ kind: 'none' })
    expect(CURRENT_SCHEMA_REVISION).toBeGreaterThanOrEqual(REVISION_WITH_SILLS_AND_LINTELS)
    expect((written.meta as Json).schemaRevision).toBe(CURRENT_SCHEMA_REVISION)
  })

  it('keeps a stone sill with no sizes and writes no size key on it', () => {
    const project = projectWithWindows({ sill: { kind: 'stone' } })

    expect(decodedOpeningsOf(project)).toStrictEqual(project.floors[0]?.openings)
    expect(openingsOf(writtenDocument(project))[0]?.sill).toStrictEqual({ kind: 'stone' })
  })

  it('keeps a sill of none and a stone lintel that runs 0 past each jamb', () => {
    const project = projectWithWindows({ sill: { kind: 'none' }, lintel: FLUSH_END_LINTEL })

    expect(decodedOpeningsOf(project)).toStrictEqual(project.floors[0]?.openings)
  })

  it('writes neither key for an opening that has neither', () => {
    const [opening] = openingsOf(writtenDocument(projectWithWindows({})))

    expect(Object.keys(opening!)).not.toContain('sill')
    expect(Object.keys(opening!)).not.toContain('lintel')
  })
})

const DAMAGES = [
  { name: 'a kind of brick', damage: (part: Json) => (part.kind = 'brick') },
  { name: 'no kind', damage: (part: Json) => delete part.kind },
  { name: 'a height of 0', damage: (part: Json) => (part.height = 0) },
  { name: 'a projection of 0', damage: (part: Json) => (part.projection = 0) },
  { name: 'an extension of -1', damage: (part: Json) => (part.extension = -1) },
  { name: 'a height that is a string', damage: (part: Json) => (part.height = '150') },
  { name: 'an unknown key width', damage: (part: Json) => (part.width = 1) },
]

describe.each(['sill', 'lintel'] as const)('a damaged %s in a document', (key) => {
  it.each(DAMAGES)('loads as written and is refused with $name', ({ damage }) => {
    const project = projectWithWindows({ sill: SIZED_SILL, lintel: SIZED_LINTEL })
    const document = writtenDocument(project)

    expect(failureKindOf(document)).toBeUndefined()
    damage(openingsOf(document)[0]?.[key] as Json)
    expect(failureKindOf(document)).toBe('format-rules')
  })
})
